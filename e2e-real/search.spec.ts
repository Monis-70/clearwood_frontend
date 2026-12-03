import type { Page } from '@playwright/test';

import { axe } from '../e2e/support/cms';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 08 on the real local stack (production build on :3101 against the local API). Queries
 * are picked from the API by precondition (D32): a word from a live product's name that finds that
 * product, and a word the API finds nothing for. Preconditions are read from
 * `/catalog/products?q=` and `/search/suggest`, which never write a search-log row; each page
 * visit below is one real search (the backend logs it, as it would for a shopper).
 */
const SITE = 'http://localhost:3101';

interface Card {
  slug: string;
  name: string;
}

const get = async <T>(page: Page, path: string): Promise<T> => {
  const response = await page.request.get(`/api/v1${path}`);
  expect(response.ok(), path).toBe(true);
  return ((await response.json()) as { data: T }).data;
};

/** A product and a word of its name that the API's search finds it by (and suggests for). */
async function searchable(page: Page): Promise<{ word: string; product: Card }> {
  const { items } = await get<{ items: Card[] }>(page, '/catalog/products?limit=24');
  for (const product of items) {
    for (const word of product.name.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
      if (word.length < 4) continue;
      const found = await get<{ items: Card[] }>(
        page,
        `/catalog/products?q=${encodeURIComponent(word)}&limit=100`,
      );
      const suggested = await get<unknown[]>(page, `/search/suggest?q=${encodeURIComponent(word)}`);
      if (found.items.some((item) => item.slug === product.slug) && suggested.length > 0) {
        return { word, product };
      }
    }
  }
  throw new Error('No live product that the search API finds by a word of its name.');
}

test.describe('search (real stack)', () => {
  test('a word from a live product finds it, server-rendered, noindex, canonical /search', async ({
    page,
  }) => {
    const { word, product } = await searchable(page);
    const response = await page.goto(`/search?q=${encodeURIComponent(word)}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Results for “${word}”`);
    await expect(
      page.locator(`[data-product-card] a[href="/products/${product.slug}"]`).first(),
    ).toBeAttached();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/search`);
    expect(await axe(page)).toEqual([]);
  });

  test('a word the API finds nothing for is said plainly, with ways on', async ({ page }) => {
    const word = `zqx${Date.now().toString(36)}`;
    const found = await get<{ totalCount: number }>(
      page,
      `/catalog/products?q=${encodeURIComponent(word)}`,
    );
    expect(found.totalCount, 'precondition: the API finds nothing').toBe(0);
    await page.goto(`/search?q=${word}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`No results for “${word}”`);
    await expect(page.locator('[data-product-card]')).toHaveCount(0);
    await expect(page.locator('#main nav a').first()).toBeVisible();
    expect(await axe(page)).toEqual([]);
  });

  test('a one-letter query gets the API’s own minimum, never an error', async ({ page }) => {
    const response = await page.goto('/search?q=a');
    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-search-note]')).toHaveText(
      /^Type at least \d+ characters to search\.$/,
    );
  });

  test('the header suggests from the API and opens what it suggests', async ({ page }) => {
    const { word } = await searchable(page);
    await page.goto('/');
    await page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first().click();
    const field = page.getByRole('combobox', { name: 'Search furniture' });
    await expect(field).toBeFocused();
    await field.pressSequentially(word);
    const first = page.getByRole('option').first();
    await expect(first).toBeVisible();
    expect(await axe(page, '[data-search-dialog]')).toEqual([]);
    await field.press('ArrowDown');
    await expect(first).toHaveAttribute('aria-selected', 'true');
    await field.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();
    await expect(page).not.toHaveURL(`${SITE}/`);
  });
});
