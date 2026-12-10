import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { formatINR } from '../src/contracts/shared/money';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 06 on the real local stack (production build on :3101 against the local API). Every
 * test picks a product that meets its precondition from the API (D32), never "the first one", and
 * fails with a clear message only when no product qualifies. Nothing here writes catalog data;
 * the cart test removes its own line.
 */
interface Combination {
  variantId: string;
  valueIds: string[];
  isInStock: boolean;
}

interface Detail {
  slug: string;
  name: string;
  stockStatus: string;
  allowCustomization: boolean;
  isMadeToOrder: boolean;
  variants: Array<{ id: string; stockStatus: string; isDefault: boolean }>;
  options: {
    attributes: Array<{ values: Array<{ valueId: string; label: string }> }>;
    combinations: Combination[];
    defaultVariantId: string | null;
  };
}

interface Listed {
  slug: string;
  stockStatus: string;
  allowCustomization: boolean;
  isMadeToOrder: boolean;
}

const get = async <T>(page: Page, path: string): Promise<T> => {
  const response = await page.request.get(`/api/v1${path}`);
  expect(response.ok(), path).toBe(true);
  return ((await response.json()) as { data: T }).data;
};

async function products(page: Page): Promise<Listed[]> {
  return (await get<{ items: Listed[] }>(page, '/catalog/products?limit=100')).items;
}

async function productWhere(
  page: Page,
  precondition: string,
  meets: (item: Listed) => boolean,
): Promise<Listed> {
  const all = await products(page);
  const found = all.find(meets);
  if (!found) {
    throw new Error(
      `No live product ${precondition}; checked ${all.length}: ${all.map((item) => item.slug).join(', ')}.`,
    );
  }
  return found;
}

const unitPrice = async (page: Page, slug: string, variantId: string) =>
  (
    await get<{ lines: Array<{ unitPricePaise: number }> }>(
      page,
      `/catalog/products/${slug}/price?variantId=${variantId}&qty=1`,
    )
  ).lines[0]?.unitPricePaise ?? -1;

/** A product with two in-stock variants the pricing engine prices differently. */
async function variablePriced(page: Page) {
  for (const item of await products(page)) {
    if (item.stockStatus === 'OUT_OF_STOCK') continue;
    const detail = await get<Detail>(page, `/catalog/products/${item.slug}`);
    const inStock = detail.options.combinations.filter((combination) => combination.isInStock);
    const first = inStock.find(
      (combination) => combination.variantId === detail.options.defaultVariantId,
    );
    if (!first || inStock.length < 2) continue;
    const firstPrice = await unitPrice(page, item.slug, first.variantId);
    for (const other of inStock) {
      if (other === first) continue;
      const otherPrice = await unitPrice(page, item.slug, other.variantId);
      if (otherPrice !== firstPrice) return { detail, first, firstPrice, other, otherPrice };
    }
  }
  throw new Error('No live product has two in-stock variants with different prices.');
}

const priceText = (page: Page) => page.locator('.cw-pdp-panel [aria-busy] > p').first();
const addButton = (page: Page) =>
  page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' });

test.describe('product page (real stack)', () => {
  test('a live product renders 200; an unknown product is the 404', async ({ page, guard }) => {
    const item = await productWhere(page, 'at all', () => true);
    const response = await page.goto(`/products/${item.slug}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    guard.allow(/status of 404/);
    expect((await page.goto('/products/no-such-product-e2e'))?.status()).toBe(404);
  });

  test('choosing a variant shows the pricing engine’s price for it, and the JSON-LD agrees', async ({
    page,
  }) => {
    const { detail, firstPrice, other, otherPrice } = await variablePriced(page);
    await page.goto(`/products/${detail.slug}`);
    await expect(priceText(page)).toContainText(formatINR(firstPrice));
    const offer = await page.$$eval(
      'script[type="application/ld+json"]',
      (scripts) =>
        scripts
          .map((script) => JSON.parse(script.textContent ?? '{}'))
          .find((entry) => entry['@type'] === 'Product')?.offers,
    );
    expect(offer.price).toBe(
      `${Math.floor(firstPrice / 100)}.${String(firstPrice % 100).padStart(2, '0')}`,
    );
    // Choose the other variant through its option values, attribute by attribute.
    const labels = detail.options.attributes.map(
      (attribute) =>
        attribute.values.find((value) => other.valueIds.includes(value.valueId))?.label,
    );
    for (const label of labels) {
      if (!label) continue;
      const radio = page.getByRole('radio', { name: new RegExp(`^${label}\\b`) });
      if ((await radio.getAttribute('aria-checked')) !== 'true') await radio.click();
    }
    await expect(page).toHaveURL(new RegExp(`variant=${other.variantId}`));
    await expect(priceText(page)).toContainText(formatINR(otherPrice));
  });

  test('out of stock, made to order and customisable are each said once', async ({ page }) => {
    const out = await productWhere(
      page,
      'out of stock',
      (item) => item.stockStatus === 'OUT_OF_STOCK',
    );
    await page.goto(`/products/${out.slug}`);
    await expect(page.locator('[data-availability]')).toHaveText('Out of stock');
    await expect(addButton(page)).toHaveAttribute('aria-disabled', 'true');

    const made = await productWhere(
      page,
      'made to order',
      (item) => item.stockStatus === 'MADE_TO_ORDER',
    );
    await page.goto(`/products/${made.slug}`);
    // 14C (L14, `2594d0d`): the notice claims no workshop; that is the assurance block's, from
    // the product's `manufacturedInHouse`.
    await expect(page.getByText('Made to your order', { exact: true })).toHaveCount(1);

    const custom = await productWhere(page, 'customisable', (item) => item.allowCustomization);
    await page.goto(`/products/${custom.slug}`);
    await expect(page.getByRole('region', { name: 'Customise this' })).toBeVisible();
  });

  test('add to cart opens the mini cart with the API’s line, then removes it', async ({ page }) => {
    const item = await productWhere(
      page,
      'in stock (to add)',
      (entry) => entry.stockStatus === 'IN_STOCK' || entry.stockStatus === 'LOW_STOCK',
    );
    await page.goto(`/products/${item.slug}`);
    await addButton(page).click();
    const drawer = page.getByRole('dialog', { name: /Your cart/ });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('listitem')).toHaveCount(1);
    expect(
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
        .then((r) => r.violations.map((v) => v.id)),
    ).toEqual([]);
    await drawer.getByRole('button', { name: /^Remove/ }).click();
    await expect(drawer.getByText('Your cart is empty.')).toBeVisible();
  });

  test('axe is clean on a product page', async ({ page }) => {
    const item = await productWhere(page, 'at all', () => true);
    await page.goto(`/products/${item.slug}`);
    const violations = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(violations.violations.map((v) => v.id)).toEqual([]);
  });

  test('back from a product restores the listing: pages and scroll', async ({ page }) => {
    await page.goto('/products');
    const showMore = page.locator('a[data-show-more]');
    test.skip((await showMore.count()) === 0, 'the local catalog has a single page of products');
    await showMore.click();
    await expect(page).toHaveURL(/page=2/);
    const grid = page.locator('[data-product-card]:visible');
    const count = await grid.count();
    const card = grid.nth(count - 2);
    await card.scrollIntoViewIfNeeded();
    const listing = page.url();
    const y = await page.evaluate(() => window.scrollY);
    await card.locator('a').first().click();
    await expect(page).toHaveURL(/\/products\/[^/?]+$/);
    await page.goBack();
    await expect(page).toHaveURL(listing);
    await expect(grid).toHaveCount(count);
    await expect
      .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y))
      .toBeLessThan(80);
  });
});
