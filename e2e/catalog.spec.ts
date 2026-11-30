import type { Page } from '@playwright/test';

import {
  EMPTY_FINISH,
  HOVER_SLUG,
  LISTING_PAGE_SIZE,
  cards,
  listingCards,
} from './fake-api/fixtures';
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
    await expect(page.locator('[data-product-card]')).toHaveCount(LISTING_PAGE_SIZE);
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
    const form = page.locator('form[id^="listing-form-"]');
    await expect(form).toHaveAttribute('method', 'get');
    await expect(form).toHaveAttribute('action', '/fixture-seating');
    await page.getByRole('checkbox', { name: /In stock/ }).check();
    await page.getByRole('button', { name: /Show \d+ products/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/fixture-seating\?.*inStockOnly=true/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });
});

const pageY = (page: Page) => page.evaluate(() => window.scrollY);
const cardLink = (page: Page, index: number) =>
  page.locator('[data-product-card]').nth(index).locator(':scope > a');

/** Prompt 05 §1 rows, B1 and B4 with JavaScript (the enhancer and the card island). */
test.describe('listing experience', () => {
  test('"Show more" appends the next page, keeps the scroll and focuses the first new card', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    const grid = page.locator('[data-product-card]');
    await expect(grid).toHaveCount(LISTING_PAGE_SIZE);
    const more = page.locator('a[data-show-more]');
    await more.scrollIntoViewIfNeeded();
    const before = await pageY(page);
    await more.click();
    await expect(page).toHaveURL(/[?&]page=2(&|$)/);
    await expect(grid).toHaveCount(LISTING_PAGE_SIZE * 2);
    await expect(cardLink(page, LISTING_PAGE_SIZE)).toBeFocused();
    expect(Math.abs((await pageY(page)) - before)).toBeLessThan(80);
  });

  test('back navigation restores the filtered, extended listing and its scroll position', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    await page.getByRole('checkbox', { name: /In stock/ }).check();
    await expect(page).toHaveURL(/inStockOnly=true/);
    await page.locator('a[data-show-more]').click();
    await expect(page).toHaveURL(/page=2/);
    const grid = page.locator('[data-product-card]');
    await expect(grid).toHaveCount(LISTING_PAGE_SIZE * 2);
    await page.evaluate(() => window.scrollTo(0, 1600));
    const listing = page.url();
    const y = await pageY(page);
    expect(y).toBeGreaterThan(500);

    // Away through the header's home link, clicked where it is (a real click would first scroll
    // the condensed header's link into view, moving the position this test wants back).
    await page
      .locator('#site-header')
      .getByRole('link', { name: /, home$/ })
      .dispatchEvent('click', { button: 0 });
    await expect(page).not.toHaveURL(listing);
    await page.goBack();

    // Next keeps the page just left in the DOM, hidden: count what is on screen.
    const visible = page.locator('[data-product-card]:visible');
    await expect(page).toHaveURL(listing);
    await expect(visible).toHaveCount(LISTING_PAGE_SIZE * 2);
    await expect(page.getByRole('checkbox', { name: /In stock/ })).toBeChecked();
    await expect.poll(async () => Math.abs((await pageY(page)) - y)).toBeLessThan(80);

    // The restored listing is live: its own form drives it, not the hidden page's.
    await page.getByRole('checkbox', { name: /In stock/ }).uncheck();
    await expect(page).toHaveURL(/\/fixture-seating$/);
    await expect(visible).toHaveCount(LISTING_PAGE_SIZE);
  });

  test('"Show all" renders the rest of a long facet group and focuses its first new value', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    const group = page.locator('#facet-FINISH');
    await expect(group.locator('li')).toHaveCount(8);
    await group.getByRole('link', { name: 'Show all 10' }).click();
    await expect(page).toHaveURL(/more=FINISH/);
    await expect(group.locator('li')).toHaveCount(10);
    await expect(group.locator('li').nth(8).locator('input')).toBeFocused();
    // Toggling a value keeps the group expanded (the swatch input itself is visually hidden).
    await group.locator('label', { hasText: 'Oak' }).click();
    await expect(page).toHaveURL(/attributeValueIds=fin-oak.*more=FINISH/);
    await expect(group.locator('li')).toHaveCount(10);
  });

  test('a filter without matches says so, with a way back', async ({ page }) => {
    await page.goto(`/fixture-seating?attributeValueIds=${EMPTY_FINISH}`);
    await expect(page.locator('[data-product-card]')).toHaveCount(0);
    await expect(page.getByText('No products match these filters')).toBeVisible();
  });

  test('the toolbar sticks under the header and moves with its condense and reveal', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    const gap = async () => {
      const toolbar = await page.locator('[data-listing-toolbar]').boundingBox();
      const header = await page.locator('#site-header').boundingBox();
      return Math.round((toolbar?.y ?? 0) - ((header?.y ?? 0) + (header?.height ?? 0)));
    };
    await page.mouse.wheel(0, 900);
    await expect(page.locator('html')).toHaveAttribute('data-header-condensed', '');
    await expect.poll(gap).toBe(0);
    await page.mouse.wheel(0, -200);
    await expect(page.locator('html')).not.toHaveAttribute('data-header-condensed');
    await expect.poll(gap).toBe(0);
  });

  test('@mobile the filter sheet opens from the sticky toolbar mid-list', async ({ page }) => {
    await page.goto('/fixture-seating');
    await page.evaluate(() => window.scrollTo(0, 1600));
    const open = page.locator('[data-open-filters]');
    await expect(open).toBeInViewport();
    await open.click();
    await expect(page.locator('[data-filters]')).toHaveAttribute('data-open', '');
    await expect(page.getByRole('button', { name: /Show \d+ products/ })).toBeInViewport();
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
  });

  test('@mobile a card swipes to its room shot, fetched only then, with no layout shift', async ({
    page,
  }) => {
    const hover = listingCards.find((card) => card.slug === HOVER_SLUG)?.hoverImage;
    const hoverUrls = new Set(hover?.sources.map((source) => source.url));
    const requested: string[] = [];
    page.on('request', (request) => {
      if (hoverUrls.has(request.url())) requested.push(request.url());
    });
    await page.goto('/fixture-seating');
    const card = page
      .locator('[data-product-card]')
      .filter({ has: page.locator(`a[href="/products/${HOVER_SLUG}"]`) });
    const track = card.locator('[data-track]');
    await track.scrollIntoViewIfNeeded();
    const box = await track.boundingBox();
    if (!box) throw new Error('the track has a box');
    await page.waitForLoadState('networkidle');
    expect(requested).toEqual([]);

    // A real swipe (touch events, right to left) across the card's frame.
    const cdp = await page.context().newCDPSession(page);
    const y = box.y + box.height / 2;
    const at = (share: number) => [{ x: box.x + box.width * share, y }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.85) });
    for (const share of [0.8, 0.7, 0.55, 0.4, 0.25, 0.15]) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(share) });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

    const room = card.locator('img[aria-hidden="true"]');
    await expect
      .poll(() => room.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    expect(requested.length).toBeGreaterThan(0);
    await expect(track.locator('xpath=..')).toHaveAttribute('data-slide', '');
    // The room shot is in the frame, the frame has not moved, and the swipe opened nothing.
    const roomBox = await room.boundingBox();
    expect(Math.round(roomBox?.x ?? -1)).toBe(Math.round(box.x));
    expect(await track.boundingBox()).toEqual(box);
    await expect(page).toHaveURL(/\/fixture-seating$/);
  });
});
