import { cards } from './fake-api/fixtures';
import { expect, test } from './support/guard';

/** Prompt 05 A7: catalog routing decided in the proxy, SEO output, and the no-JavaScript paths. */
test.describe('catalog routing (fake API)', () => {
  test('a category renders on the server at /{slug} with an absolute canonical', async ({
    page,
  }) => {
    const response = await page.goto('/fixture-seating');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture Seating');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'http://localhost:3201/fixture-seating',
    );
    await expect(page.locator('[data-product-card]')).toHaveCount(cards.length);
  });

  test('301s: nested path, product slug at the root, renamed slug (filters kept), /c/*', async ({
    request,
  }) => {
    for (const [path, location] of [
      ['/fixture-seating/fixture-tables', '/fixture-tables'],
      [`/${cards[0]?.slug}`, `/products/${cards[0]?.slug}`],
      ['/old-fixture-seating?inStockOnly=true', '/fixture-seating?inStockOnly=true'],
      ['/c/fixture-tables', '/fixture-tables'],
    ] as const) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(301);
      const target = new URL(response.headers().location ?? '', 'http://x');
      expect(`${target.pathname}${target.search}`).toBe(location);
    }
  });

  test('unknown categories, nested paths and collections are the server-rendered 404', async ({
    page,
    guard,
  }) => {
    guard.allow(/status of 404/);
    for (const path of ['/no-such-thing', '/a/b/no-such-thing', '/collections/no-such']) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
  });

  test('filtered, sorted or paged URLs are noindex with the base canonical', async ({ page }) => {
    await page.goto('/fixture-seating?inStockOnly=true&sort=PRICE_ASC');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'http://localhost:3201/fixture-seating',
    );
  });

  test('the no-JavaScript price form lands on the canonical paise URL (307)', async ({
    request,
  }) => {
    const response = await request.get('/products?priceMinRupees=500&priceMaxRupees=100', {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(new URL(response.headers().location ?? '', 'http://x').search).toBe(
      '?priceMax=50000&priceMin=10000',
    );
  });

  test('/products and the collections render', async ({ page }) => {
    await page.goto('/products');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('All products');
    await page.goto('/collections');
    await expect(page.getByRole('link', { name: /Fixture edit/ })).toBeVisible();
    await page.goto('/collections/fixture-edit');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture edit');
  });
});

test.describe('catalog without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('filters are a real GET form and the toolbar works through page loads', async ({ page }) => {
    await page.goto('/fixture-seating');
    const form = page.locator('form#listing-form');
    await expect(form).toHaveAttribute('method', 'get');
    await expect(form).toHaveAttribute('action', '/fixture-seating');
    await page.getByRole('checkbox', { name: /In stock/ }).check();
    await page.getByRole('button', { name: /Show \d+ products/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/fixture-seating\?.*inStockOnly=true/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });
});
