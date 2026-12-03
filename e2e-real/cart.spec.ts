import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import { formatINR } from '../src/contracts/shared/money';
import type { CartDto, WishlistDto } from '../src/contracts/shared/types/cart';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 09 B12 on the real local stack (production build on :3101 against the local API): a guest
 * cart created through the product page and undone by the test, and the wishlist it fills, shared
 * and revoked. The product is picked by precondition (D32); every expectation reads its truth from
 * the API first (this guest's own `GET /cart`, through the storefront's `/api/v1`).
 */
interface Listed {
  id: string;
  slug: string;
  stockStatus: string;
}

/** In stock (not low): room for a quantity of two, checked again on the line itself. */
async function inStockProduct(page: Page): Promise<Listed> {
  const response = await page.request.get('/api/v1/catalog/products?limit=100');
  expect(response.ok()).toBe(true);
  const items = ((await response.json()) as { data: { items: Listed[] } }).data.items;
  const found = items.find((item) => item.stockStatus === 'IN_STOCK');
  if (!found) throw new Error(`No live product in stock; checked ${items.length}.`);
  return found;
}

/** This guest's cart as the API has it now (a read never creates one, fact 3). */
async function apiCart(page: Page): Promise<CartDto> {
  const response = await page.request.get('/api/v1/cart');
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { data: CartDto }).data;
}

/** Undoes what this guest made: its cart emptied, its lists unshared and emptied. */
async function undo(page: Page) {
  const cookies = await page.context().cookies();
  if (!cookies.some((cookie) => cookie.name === 'cw_cart')) return;
  expect((await page.request.delete('/api/v1/cart')).ok(), 'empty the cart').toBe(true);
  const response = await page.request.get('/api/v1/wishlists');
  expect(response.ok()).toBe(true);
  for (const list of ((await response.json()) as { data: WishlistDto[] }).data) {
    if (list.isPublic) await page.request.delete(`/api/v1/wishlists/${list.id}/share`);
    for (const item of list.items) {
      const removed = await page.request.delete(`/api/v1/wishlists/${list.id}/items/${item.id}`);
      expect(removed.ok(), 'empty the wishlist').toBe(true);
    }
  }
}

const notice = (page: Page) => page.locator('[data-cart-notice]');
const money = (page: Page, row: string) => page.locator(`[data-summary-row="${row}"] dd`);
const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map((violation) => violation.id);

test.describe('the cart and the wishlist (real stack)', () => {
  test('a guest cart from the product page: quantity, coupon, pincode, save for later; the wishlist shared and revoked', async ({
    page,
    browser,
  }) => {
    const item = await inStockProduct(page);
    try {
      await page.goto(`/products/${item.slug}`);
      await page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' }).click();
      const drawer = page.getByRole('dialog', { name: /Your cart/ });
      await expect(drawer).toBeVisible();
      await drawer.getByRole('link', { name: 'View cart' }).click();
      await expect(page).toHaveURL(/\/cart$/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');

      const added = await apiCart(page);
      expect(added.lines).toHaveLength(1);
      const { name, availableQty } = added.lines[0] ?? { name: '', availableQty: 0 };
      expect(availableQty, 'precondition: room for two').toBeGreaterThanOrEqual(2);
      const line = page
        .locator('[data-cart-line]')
        .filter({ has: page.getByRole('link', { name, exact: true }) });
      await expect(line).toHaveCount(1);
      await expect(money(page, 'subtotal')).toHaveText(formatINR(added.breakdown.subtotalPaise));
      await expect(money(page, 'total')).toHaveText(formatINR(added.breakdown.grandTotalPaise));
      await expect(page.locator('a[data-counter="cart"] [data-count]')).toHaveText('1');
      expect(await axe(page)).toEqual([]);

      // The quantity, in place; the summary is the API's new breakdown.
      await page.getByRole('button', { name: `Increase quantity of ${name}` }).click();
      await expect(notice(page)).toHaveText('Quantity updated.');
      await expect(line.locator('output')).toContainText('2');
      const two = await apiCart(page);
      expect(two.lines[0]?.qty).toBe(2);
      await expect(money(page, 'subtotal')).toHaveText(formatINR(two.breakdown.subtotalPaise));
      await expect(money(page, 'total')).toHaveText(formatINR(two.breakdown.grandTotalPaise));
      await expect(page.locator('a[data-counter="cart"] [data-count]')).toHaveText('2');

      // A code that does not exist: refused in our words, nothing discounted.
      const coupon = page.getByLabel('Coupon code');
      await coupon.fill(`E2E${randomUUID().slice(0, 8).toUpperCase()}`);
      await coupon.press('Enter');
      const refused = 'We couldn’t find that coupon code. Please check the spelling.';
      await expect(notice(page)).toHaveText(refused);
      await expect(page.locator('#coupon-problem')).toHaveText(refused);
      await expect(page.locator('[data-summary-row="discount"]')).toHaveCount(0);

      // The pincode: the line says what the API answered.
      await page.getByLabel('Delivery pincode').fill('560001');
      await page.getByRole('button', { name: 'Check' }).click();
      await expect(notice(page)).toHaveText('Delivery checked for your pincode.');
      const delivery = (await apiCart(page)).delivery;
      expect(delivery?.pincode).toBe('560001');
      await expect(page.locator('[data-delivery]')).toContainText(
        delivery?.isServiceable
          ? `Delivers to ${[delivery.city, delivery.state].filter(Boolean).join(', ') || '560001'}`
          : 'We don’t deliver to 560001 yet.',
      );

      // Save for later (unpriced, fact 14) and back.
      await page.getByRole('button', { name: `Save for later: ${name}` }).click();
      await expect(notice(page)).toHaveText('Saved for later.');
      const saved = page.getByRole('region', { name: 'Saved for later' });
      await expect(saved).toContainText(name);
      await expect(saved).not.toContainText('₹');
      expect((await apiCart(page)).savedForLater).toHaveLength(1);
      await saved.getByRole('button', { name: `Move to cart: ${name}` }).click();
      await expect(notice(page)).toHaveText('Moved back to your cart.');
      await expect(line).toHaveCount(1);

      // Into the wishlist; shared, seen by someone else, revoked.
      await page.getByRole('button', { name: `Move to wishlist: ${name}` }).click();
      await expect(notice(page)).toHaveText('Moved to your wishlist.');
      await expect(page.locator('[data-cart-empty]')).toContainText('Your cart is empty.');
      expect((await apiCart(page)).lines).toHaveLength(0);

      await page.goto('/wishlist');
      await expect(page.locator('[data-wishlist-item]')).toHaveCount(1);
      await expect(page.locator('[data-wishlist-item]')).toContainText(name);
      await page.getByRole('button', { name: 'Share this list' }).click();
      await expect(page.locator('[data-wishlist-notice]')).toHaveText(
        'Anyone with the link can now see this list.',
      );
      const href = (await page.locator('[data-share-link] a').getAttribute('href')) ?? '';
      expect(href).toMatch(/^http:\/\/localhost:3101\/wishlist\/shared\/[A-Za-z0-9_-]{16,64}$/);
      expect(await axe(page)).toEqual([]);

      const visitor = await browser.newContext();
      try {
        const shared = await visitor.newPage();
        expect((await shared.goto(href))?.status()).toBe(200);
        await expect(shared.locator('[data-product-card]')).toHaveCount(1);
        await expect(shared.locator('[data-product-card]')).toContainText(name);
        await expect(shared.locator('meta[name="robots"]')).toHaveAttribute(
          'content',
          'noindex, nofollow',
        );
        await page.getByRole('button', { name: 'Stop sharing' }).click();
        await expect(page.locator('[data-wishlist-notice]')).toHaveText(
          'This list is private again. The old link no longer works.',
        );
        expect((await shared.goto(href))?.status()).toBe(404);
      } finally {
        await visitor.close();
      }

      await page.getByRole('button', { name: `Remove ${name}` }).click();
      await expect(page.locator('[data-wishlist-notice]')).toHaveText(
        'Removed from your wishlist.',
      );
      await expect(page.locator('[data-wishlist-empty]')).toBeVisible();
    } finally {
      await undo(page);
    }
  });

  test('a stale second tab is refused: the line it tried to remove survives (BC-24)', async ({
    page,
    context,
    guard,
  }) => {
    guard.allow(/status of 409/);
    const item = await inStockProduct(page);
    try {
      const added = await page.request.post('/api/v1/cart/items', {
        headers: { 'idempotency-key': randomUUID() },
        data: { slug: item.slug, qty: 1 },
      });
      expect(added.status()).toBe(201);
      const first = await apiCart(page);
      const { name, availableQty } = first.lines[0] ?? { name: '', availableQty: 0 };
      expect(availableQty, 'precondition: room for two').toBeGreaterThanOrEqual(2);
      await page.goto('/cart');
      const other = await context.newPage();
      await other.goto('/cart');
      await other.getByRole('button', { name: `Increase quantity of ${name}` }).click();
      await expect(other.locator('[data-cart-notice]')).toHaveText('Quantity updated.');
      const moved = await apiCart(page);
      expect(moved.version, 'the change moved the version').toBeGreaterThan(first.version);

      // `page` still shows the old version: the API refuses its remove (409) and nothing changes.
      await page.getByRole('button', { name: `Remove ${name}` }).click();
      await expect(notice(page)).toHaveText(
        `Your cart changed in another tab. ${name}: quantity 2.`,
      );
      const after = await apiCart(page);
      expect(after.lines.map((line) => line.qty)).toEqual([2]);
      expect(after.version).toBe(moved.version);
    } finally {
      await undo(page);
    }
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('the cart’s forms post, call the API and come back with the result (PRG)', async ({
      page,
    }) => {
      const item = await inStockProduct(page);
      try {
        const added = await page.request.post('/api/v1/cart/items', {
          headers: { 'idempotency-key': randomUUID() },
          data: { slug: item.slug, qty: 1 },
        });
        expect(added.status()).toBe(201);
        const { name } = (await apiCart(page)).lines[0] ?? { name: '' };
        await page.goto('/cart');
        await page.getByRole('button', { name: `Increase quantity of ${name}` }).click();
        await expect(page).toHaveURL(/\/cart\?done=quantity$/);
        await expect(notice(page)).toHaveText('Quantity updated.');
        expect((await apiCart(page)).lines[0]?.qty).toBe(2);
        await page.getByRole('button', { name: `Remove ${name}` }).click();
        await expect(page).toHaveURL(/\/cart\?done=removed$/);
        await expect(page.locator('[data-cart-empty]')).toContainText('Your cart is empty.');
        expect((await apiCart(page)).lines).toHaveLength(0);
      } finally {
        await undo(page);
      }
    });
  });
});
