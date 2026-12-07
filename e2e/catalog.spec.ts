import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

import {
  BROKEN_SLUG,
  EMPTY_FINISH,
  HOVER_SLUG,
  LISTING_PAGE_SIZE,
  cards,
  listingCards,
} from './fake-api/fixtures';
import { expect, test } from './support/guard';
import { smallTargets } from './support/targets';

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
    // The URL changes when the server's answer lands; give it room under a parallel run.
    await expect(page).toHaveURL(/attributeValueIds=fin-oak.*more=FINISH/, { timeout: 15_000 });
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
    // The header's island publishes its collapse on mount; scroll only once it listens.
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.style.getPropertyValue('--cw-header-collapse'),
        ),
      )
      .not.toBe('');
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
    // The room shot is in the frame (once the snap transition ends), the frame has not moved,
    // and the swipe opened nothing.
    await expect
      .poll(async () => Math.round((await room.boundingBox())?.x ?? -1))
      .toBe(Math.round(box.x));
    expect(await track.boundingBox()).toEqual(box);
    await expect(page).toHaveURL(/\/fixture-seating$/);
  });
});

const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );

/** Prompt 05 §1 rows not covered above: sort, aligned rows, failure, accessibility. */
test.describe('listing quality', () => {
  test('the products sit under a heading of their own: no level is skipped (UX_AUDIT_14 F8)', async ({
    page,
  }) => {
    for (const path of ['/fixture-seating', '/search?q=fixture', '/collections/fixture-edit']) {
      await page.goto(path);
      const levels = await page.evaluate(() =>
        [...document.querySelectorAll('h1, h2, h3, h4')]
          .filter((node) => !node.closest('#site-header, footer'))
          .filter((node) => node.checkVisibility() || node.classList.contains('sr-only'))
          .map((node) => Number(node.tagName.slice(1))),
      );
      expect(levels[0], path).toBe(1);
      const skipped = levels.filter((level, index) => index > 0 && level > levels[index - 1]! + 1);
      expect(skipped, path).toEqual([]);
    }
  });
  test('sorting behaves like filtering: canonical URL, noindex, the new order', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    // The enhancer listens once the listing has hydrated; a change before that does nothing (a
    // shopper without JavaScript submits the form), so under a parallel run the choice is repeated.
    await expect(async () => {
      await page.locator('select[name="sort"]').selectOption('PRICE_ASC');
      await expect(page).toHaveURL(/[?&]sort=PRICE_ASC(&|$)/, { timeout: 2_000 });
    }).toPass({ timeout: 15_000 });
    const cheapest = [...listingCards].sort((a, b) => a.pricePaise - b.pricePaise)[0];
    await expect(cardLink(page, 0)).toHaveAttribute('href', `/products/${cheapest?.slug}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });

  test('a row of cards lines up its prices, whatever the name length', async ({ page }) => {
    await page.goto('/fixture-seating');
    const rows = await page.locator('[data-product-card]').evaluateAll((cards) => {
      const top = Math.round(cards[0]?.getBoundingClientRect().top ?? 0);
      return cards
        .filter((card) => Math.round(card.getBoundingClientRect().top) === top)
        .map((card) =>
          Math.round(card.querySelector('[data-card-price]')?.getBoundingClientRect().top ?? -1),
        );
    });
    expect(rows.length).toBeGreaterThan(1);
    expect(Math.max(...rows) - Math.min(...rows)).toBeLessThanOrEqual(1);
  });

  test('a listing that fails to load says so calmly, offers a retry and keeps the page', async ({
    page,
  }) => {
    const response = await page.goto(`/${BROKEN_SLUG}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture broken listing');
    await expect(
      page.getByRole('alert').filter({ hasText: 'We couldn’t load these products' }),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Try again' })).toHaveAttribute(
      'href',
      `/${BROKEN_SLUG}`,
    );
    await expect(page.locator('body')).not.toContainText(/raw backend text|INTERNAL_ERROR/);
  });

  test('axe is clean on a landing, filtered, zero results, a collection and a SERVICE page', async ({
    page,
  }) => {
    for (const path of [
      '/fixture-seating',
      '/fixture-seating?attributeValueIds=fin-oak&inStockOnly=true',
      `/fixture-seating?attributeValueIds=${EMPTY_FINISH}`,
      '/collections/fixture-edit',
      '/fixture-interiors',
    ]) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
  });

  test('@mobile axe is clean with the filter sheet open', async ({ page }) => {
    await page.goto('/fixture-seating?inStockOnly=true');
    await page.locator('[data-open-filters]').click();
    await expect(page.locator('[data-filters]')).toHaveAttribute('data-open', '');
    expect(await axe(page)).toEqual([]);
  });

  test('@mobile at 320 a card says its status whole, on two lines at most (UX_AUDIT_14 F6)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/fixture-seating');
    const statuses = page.locator('[data-card-status]');
    await expect(
      statuses.filter({ hasText: 'Made to order · about 3 weeks' }).first(),
    ).toBeVisible();
    const cut = await statuses.evaluateAll((nodes) =>
      nodes
        .filter(
          (node) =>
            node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
        )
        .map((node) => node.textContent),
    );
    expect(cut).toEqual([]);
  });

  test('@mobile applied filters and "Clear all" are 44 px touch targets (UX_AUDIT_14 F2)', async ({
    page,
  }) => {
    await page.goto(`/fixture-seating?attributeValueIds=fin-walnut,${EMPTY_FINISH}`);
    const applied = page.getByRole('list', { name: 'Applied filters' }).getByRole('link');
    await expect(applied).toHaveCount(3);
    expect(await smallTargets(applied)).toEqual([]);
    await page.locator('[data-open-filters]').click();
    expect(await smallTargets(page.getByRole('link', { name: 'Clear all filters' }))).toEqual([]);
  });

  test('@mobile the open filter sheet is a modal dialog: the page behind is out of reach (UX_AUDIT_14 F1)', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    const open = page.locator('[data-open-filters]');
    await open.click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toHaveAttribute('aria-modal', 'true');
    await expect(page.getByRole('link', { name: 'Close filters' })).toBeFocused();
    // Backwards from its first control, the keyboard stays in the sheet (the page behind is inert).
    await page.keyboard.press('Shift+Tab');
    expect(await sheet.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    const headerInert = () =>
      page.evaluate(() => document.querySelector('header')?.closest('[inert]') !== null);
    expect(await headerInert()).toBe(true);
    // A filter changed in the open sheet: the server's new state is still behind a modal.
    const inStock = sheet.getByRole('checkbox', { name: /In stock/ });
    if (!(await inStock.isVisible())) {
      await inStock.locator('xpath=ancestor::details[1]/summary').click();
    }
    await inStock.check();
    await expect(page).toHaveURL(/inStockOnly=true/);
    await expect(page.getByRole('dialog', { name: 'Filters' })).toBeVisible();
    expect(await headerInert()).toBe(true);
    await page.keyboard.press('Escape');
    await expect(open).toBeFocused();
    expect(await headerInert()).toBe(false);
    await expect(page.getByRole('dialog', { name: 'Filters' })).toHaveCount(0);
  });

  test('keyboard: skip to products, reach a filter, toggle it; the count is announced', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    const skip = page.getByRole('link', { name: 'Skip to products' });
    await skip.focus();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-results]')).toBeFocused();
    const inStock = page.getByRole('checkbox', { name: /In stock/ });
    await inStock.focus();
    await page.keyboard.press('Space');
    await expect(page).toHaveURL(/inStockOnly=true/);
    await expect(inStock).toBeFocused();
    await expect(inStock).toBeChecked();
    await expect(page.locator('[data-result-count]')).toHaveAttribute('aria-live', 'polite');
  });
});
