import { gzipSync } from 'node:zlib';

import { devices, type APIRequestContext, type Page } from '@playwright/test';

import { LISTING_PAGE_SIZE } from './fake-api/fixtures';
import { FIXTURE_BRAND, SLOW_SUGGEST_MS } from './fake-api/search';
import { axe } from './support/cms';
import { expect, test } from './support/guard';

/** Prompt 08 (search) on the fake API: every §1 row of docs/prompts/08-search.md. */

const FAKE_API = 'http://127.0.0.1:7998';

/** How many times the fake API was asked `path` for this exact query (D47: one search, one row). */
async function callsFor(request: APIRequestContext, path: string, q: string): Promise<number> {
  const response = await request.get(`${FAKE_API}/__calls`);
  const { calls } = (await response.json()) as { calls: string[] };
  return calls.filter((call) => {
    const [method, target = ''] = call.split(' ');
    const url = new URL(target, FAKE_API);
    return method === 'GET' && url.pathname === path && url.searchParams.get('q') === q;
  }).length;
}

/** The header's search link once its lazy wiring is in (until then it simply opens /search). */
async function openSearch(page: Page) {
  const link = page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first();
  await expect(link).toBeVisible();
  await link.click();
  const field = page.getByRole('combobox', { name: 'Search furniture' });
  await expect(field).toBeFocused();
  return field;
}

const listbox = (page: Page) => page.getByRole('listbox');

test.describe('search without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the header link, the GET form, the results and "Show more" all work', async ({ page }) => {
    await page.goto('/');
    await page.locator('a[data-search-trigger]').first().click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Search');
    await page.getByRole('searchbox', { name: 'Search furniture' }).fill('fixture');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    await expect(page).toHaveURL(/\/search\?q=fixture$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “fixture”');
    await expect(page.locator('[data-product-card]')).toHaveCount(LISTING_PAGE_SIZE);
    await page.locator('a[data-show-more]').click();
    await expect(page).toHaveURL(/\/search\?q=fixture&page=2$/);
    await expect(page.locator('[data-product-card]')).toHaveCount(LISTING_PAGE_SIZE * 2);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'http://localhost:3201/search',
    );
  });
});

test.describe('search results', () => {
  test('the API’s extra terms and the matched categories, collections and brands', async ({
    page,
  }) => {
    await page.goto('/search?q=sofa');
    await expect(page.locator('[data-also-showing]')).toHaveText('Also showing results for couch');
    await page.goto('/search?q=fixture');
    const chips = page.getByRole('navigation', {
      name: 'Matching categories, collections and brands',
    });
    for (const [name, href] of [
      ['Fixture Seating', '/fixture-seating'],
      ['Fixture Tables', '/fixture-tables'],
      ['Fixture edit', '/collections/fixture-edit'],
      ['Fixture Works', `/products?brandIds=${FIXTURE_BRAND.id}`],
    ] as const) {
      await expect(chips.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    await expect(page.locator('[data-also-showing]')).toHaveCount(0);
  });

  test('refining keeps the query: Relevance first, a filter, then "Clear all"', async ({
    page,
  }) => {
    await page.goto('/search?q=fixture');
    await page.waitForLoadState('networkidle');
    const sort = page.getByRole('combobox', { name: /Sort/ });
    await expect(sort.locator('option').first()).toHaveText('Relevance');
    await page
      .getByRole('checkbox', { name: /In stock/ })
      .first()
      .check();
    await expect(page).toHaveURL(/\/search\?q=fixture&inStockOnly=true$/);
    await page.getByRole('link', { name: 'Clear all' }).first().click();
    await expect(page).toHaveURL(/\/search\?q=fixture$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “fixture”');
  });

  test('one search is one GET /search: "Show more", prefetch and suggestions never call it', async ({
    page,
    request,
  }) => {
    const q = 'fixture piece';
    const before = await callsFor(request, '/api/v1/search', q);
    const listings = await callsFor(request, '/api/v1/catalog/products', q);
    await page.goto('/search?q=fixture+piece');
    await page.waitForLoadState('networkidle');
    expect(await callsFor(request, '/api/v1/search', q)).toBe(before + 1);

    // Hovering links to other states of the search prefetches nothing that renders it.
    for (const link of await page.locator('[data-listing] a[href^="/search"]').all()) {
      await link.hover();
    }
    await page.locator('a[data-show-more]').click();
    await expect(page.locator('[data-product-card]')).toHaveCount(LISTING_PAGE_SIZE * 2);
    await expect(page.locator('[data-also-showing], [data-search-extras]')).toHaveCount(1);
    expect(await callsFor(request, '/api/v1/catalog/products', q)).toBeGreaterThan(listings);

    const field = await openSearch(page);
    await field.pressSequentially('fixture pi', { delay: 20 });
    await expect(listbox(page)).toBeVisible();
    expect(await callsFor(request, '/api/v1/search', q)).toBe(before + 1);
  });

  test('zero results: said plainly, a hint, the categories and the ways to ask', async ({
    page,
  }) => {
    await page.goto('/search?q=zzzz');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No results for “zzzz”');
    await expect(
      page.getByText('Check the spelling, or try a shorter or more general word.'),
    ).toBeVisible();
    await expect(page.locator('[data-product-card]')).toHaveCount(0);
    await expect(
      page.locator('#main').getByRole('link', { name: 'Fixture Seating' }),
    ).toHaveAttribute('href', '/fixture-seating');
    await expect(
      page.locator('#main').getByRole('button', { name: 'Fixture Enquiry' }),
    ).toBeVisible();
    await expect(page.locator('#main').getByRole('link', { name: 'WhatsApp' })).toBeVisible();
    await expect(page.locator('#main').getByRole('link', { name: /^Call / })).toBeVisible();
  });

  test('an empty query is a starting page; a short one says how many characters', async ({
    page,
  }) => {
    await page.goto('/search');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Search');
    await expect(page.locator('#main').getByRole('link', { name: 'Fixture Tables' })).toBeVisible();
    await page.goto('/search?q=a');
    await expect(page.locator('[data-search-note]')).toHaveText(
      'Type at least 2 characters to search.',
    );
    await expect(page.getByRole('searchbox', { name: 'Search furniture' }).first()).toHaveValue(
      'a',
    );
  });

  test('axe is clean on results and on zero results', async ({ page }) => {
    for (const path of ['/search?q=fixture', '/search?q=zzzz', '/search']) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
  });

  test('its JavaScript stays within / + 8 KB and its HTML within 60 KB', async ({ request }) => {
    const sizes = new Map<string, number>();
    const measure = async (path: string, userAgent: string) => {
      const response = await request.get(path, { headers: { 'user-agent': userAgent } });
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      let js = 0;
      for (const match of html.matchAll(
        /<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g,
      )) {
        if (/\bnoModule\b/i.test(match[0])) continue;
        const src = match[1] ?? '';
        let size = sizes.get(src);
        if (size === undefined) {
          size = gzipSync(await (await request.get(src)).body(), { level: 9 }).length / 1024;
          sizes.set(src, size);
        }
        js += size;
      }
      return { js, html: gzipSync(html).length / 1024 };
    };
    for (const device of ['Desktop Edge', 'Pixel 7'] as const) {
      const ua = devices[device].userAgent;
      const home = await measure('/', ua);
      const results = await measure('/search?q=fixture', ua);
      const summary = `${device}: /search ${results.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${results.html.toFixed(1)} KB HTML`;
      expect(results.js, summary).toBeLessThanOrEqual(home.js + 8);
      expect(results.html, summary).toBeLessThanOrEqual(60);
    }
  });
});

test.describe('the header search (desktop panel)', () => {
  test('an APG combobox: grouped suggestions, arrows wrap, Escape closes the list then the panel', async ({
    page,
  }) => {
    await page.goto('/');
    const field = await openSearch(page);
    await expect(field).toHaveAttribute('aria-expanded', 'false');
    await field.pressSequentially('fix');
    await expect(listbox(page)).toBeVisible();
    await expect(field).toHaveAttribute('aria-expanded', 'true');
    const groups = listbox(page).getByRole('group');
    await expect(groups).toHaveCount(3);
    await expect(groups.nth(0)).toHaveAccessibleName('Popular searches');
    await expect(groups.nth(1)).toHaveAccessibleName('Products');
    await expect(groups.nth(2)).toHaveAccessibleName('Categories');
    await expect(page.getByRole('status').filter({ hasText: 'suggestions' })).toHaveText(
      '8 suggestions',
    );

    const options = page.getByRole('option');
    await field.press('ArrowDown');
    await expect(field).toHaveAttribute(
      'aria-activedescendant',
      (await options.nth(0).getAttribute('id')) ?? '',
    );
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
    await field.press('ArrowUp');
    await expect(options.last()).toHaveAttribute('aria-selected', 'true');

    await field.press('Escape');
    await expect(listbox(page)).toBeHidden();
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await field.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();
    await expect(page.locator('a[data-search-trigger]').first()).toBeFocused();
  });

  test('product suggestions show the API’s thumbnail in a fixed box, text only without one (BC-21)', async ({
    page,
  }) => {
    await page.goto('/');
    const field = await openSearch(page);
    await field.pressSequentially('fix');
    const products = listbox(page).getByRole('group', { name: 'Products' }).getByRole('option');
    await expect(products).toHaveCount(4);
    const pictured = products.filter({ has: page.locator('img') });
    await expect(pictured).toHaveCount(2);
    await expect(products.filter({ hasNot: page.locator('img') })).toHaveCount(2);
    const image = pictured.first().locator('img');
    await expect(image).toHaveAttribute('alt', '');
    await expect(image).toHaveAttribute(
      'src',
      /^http:\/\/127\.0\.0\.1:7998\/media\/.+-thumb\.png$/,
    );
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    const box = await pictured.first().locator('[data-suggestion-thumb]').boundingBox();
    expect([box?.width, box?.height]).toEqual([40, 40]);
    // The label names the option; the picture adds nothing to it.
    await expect(pictured.first()).toHaveAccessibleName('Fixture lounge chair');
    await expect(
      listbox(page).getByRole('group', { name: 'Categories' }).locator('img'),
    ).toHaveCount(0);
  });

  test('Enter on a suggestion opens it; Enter on the text searches it', async ({ page }) => {
    await page.goto('/');
    let field = await openSearch(page);
    await field.pressSequentially('fixture so');
    await expect(page.getByRole('option', { name: 'fixture sofa', exact: true })).toBeVisible();
    await field.press('ArrowDown');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=fixture\+sofa$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Results for “fixture sofa”');

    field = await openSearch(page);
    await field.fill('fixture stool');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=fixture\+stool$/);
    // Back returns to the page before the search, not to an open panel.
    await page.goBack();
    await expect(page).toHaveURL(/\/search\?q=fixture\+sofa$/);
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();
  });

  test('typing waits for a pause, a slow answer never wins, a failed one shows nothing', async ({
    page,
    calls,
    guard,
  }) => {
    // The failing suggestion is the point of the test: the browser logs its 500.
    guard.allow(/status of 500/, /\/api\/v1\/search\/suggest/);
    await page.goto('/');
    const field = await openSearch(page);
    await field.pressSequentially('fixture books', { delay: 30 });
    await expect(
      page.getByRole('option', { name: 'Fixture bookshelf', exact: true }),
    ).toBeVisible();
    // One request after the pause, none per keystroke (counted for this test only, A2).
    const suggest = (q: string) => calls.count('GET', '/api/v1/search/suggest', { q });
    for (const q of ['fixture b', 'fixture bo', 'fixture boo', 'fixture book']) {
      expect(await suggest(q), q).toBe(0);
    }
    expect(await suggest('fixture books')).toBe(1);

    await field.fill('slow');
    await page.waitForTimeout(400);
    await field.fill('fixture be');
    await expect(page.getByRole('option', { name: 'Fixture bed', exact: true })).toBeVisible();
    await page.waitForTimeout(SLOW_SUGGEST_MS);
    await expect(page.getByRole('option', { name: 'Fixture bed', exact: true })).toBeVisible();

    await field.fill('fail');
    await page.waitForTimeout(600);
    await expect(listbox(page)).toBeHidden();
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=fail$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No results for “fail”');
  });

  test('recent searches: the last ones, shown in an empty field, cleared by the shopper', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => window.localStorage.clear());
    let field = await openSearch(page);
    await field.fill('fixture stool');
    await field.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=fixture\+stool$/);
    field = await openSearch(page);
    await expect(listbox(page)).toHaveAccessibleName('Recent searches');
    await expect(page.getByRole('option', { name: 'fixture stool', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Clear recent searches' }).click();
    await expect(listbox(page)).toBeHidden();
    expect(await page.evaluate(() => window.localStorage.getItem('cw:recent-searches'))).toBeNull();
  });

  test('axe is clean with the suggestion list open', async ({ page }) => {
    await page.goto('/');
    const field = await openSearch(page);
    await field.pressSequentially('fix');
    await expect(listbox(page)).toBeVisible();
    await field.press('ArrowDown');
    expect(await axe(page, '[data-search-dialog]')).toEqual([]);
  });
});

test.describe('the header search on a phone', () => {
  test('@mobile a full-screen sheet: focus trapped, back closes it and focus returns', async ({
    page,
  }) => {
    await page.goto('/');
    await openSearch(page);
    const sheet = page.locator('[data-search-dialog]');
    const box = await sheet.boundingBox();
    const viewport = page.viewportSize();
    expect(box?.x).toBe(0);
    expect(box?.y).toBe(0);
    expect(box?.width).toBe(viewport?.width);
    expect(Math.round(box?.height ?? 0)).toBe(viewport?.height);
    for (let step = 0; step < 4; step += 1) {
      await page.keyboard.press('Tab');
      expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }
    expect(await axe(page, '[data-search-dialog]')).toEqual([]);

    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('a[data-search-trigger]').first()).toBeFocused();
  });
});
