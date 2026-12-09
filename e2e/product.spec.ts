import AxeBuilder from '@axe-core/playwright';
import type { Page, Request } from '@playwright/test';
import { gzipSync } from 'node:zlib';

import { LISTING_PAGE_SIZE } from './fake-api/fixtures';
import { expect, test } from './support/guard';

/**
 * Prompt 06: the product page on the fake API (deterministic fixtures, e2e/fake-api/pdp.ts).
 * fixture-card-1 has sparse options (walnut + linen, oak + velvet whose price fails, ash + linen
 * out of stock); card-4 is out of stock; card-6 made to order and customisable; card-5 a
 * pre-order; card-3 has no photos.
 */
const PDP = '/products/fixture-card-1';
const SITE = 'http://localhost:3201';

const axe = async (page: Page, include?: string) => {
  const builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);
  if (include) builder.include(include);
  return (await builder.analyze()).violations.map(
    (violation) =>
      `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
  );
};

const apiCalls = (page: Page) => {
  const seen: Request[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) seen.push(request);
  });
  return (method: string, pattern: RegExp) =>
    seen.filter((request) => request.method() === method && pattern.test(request.url()));
};

const price = (page: Page) => page.locator('.cw-pdp-panel [aria-busy] > p').first();
const addButton = (page: Page) =>
  page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' });

/**
 * UX_AUDIT_14 F12: watches the delivery field for being replaced while its live check loads, and
 * notes where the keyboard is the moment it is. A MutationObserver runs before anything else can
 * (a key press), so a field that took over only later would lose what was typed in between.
 */
async function watchDeliverySwap(page: Page) {
  // React's streamed segments are revealed first: that swap belongs to the page's loading.
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'));
  await page.evaluate(() => {
    const old = document.querySelector<HTMLInputElement>(
      'form[data-delivery] input[name="pincode"]',
    );
    const probe = window as typeof window & { __cwSwap?: Promise<string> };
    probe.__cwSwap = new Promise((resolve) => {
      const observer = new MutationObserver(() => {
        if (!old || old.isConnected) return;
        observer.disconnect();
        const now = document.activeElement;
        resolve(now instanceof HTMLInputElement && now.id === old.id ? 'its field' : 'the page');
      });
      observer.observe(document.body, { childList: true, subtree: true });
    });
  });
}

const deliverySwap = (page: Page) =>
  page.evaluate(() => {
    const probe = window as typeof window & { __cwSwap?: Promise<string> };
    return Promise.race([probe.__cwSwap, Promise.resolve('no swap')]);
  });

test.describe('product page routing and SEO (fake API)', () => {
  test('renders on the server with an absolute canonical, Product + Offer and breadcrumbs', async ({
    page,
  }) => {
    const response = await page.goto(`${PDP}?variant=fx1-ash-linen`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture lounge chair');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${PDP}`);
    const ld = await page.$$eval('script[type="application/ld+json"]', (scripts) =>
      scripts.map((script) => JSON.parse(script.textContent ?? '{}')),
    );
    expect(ld.find((entry) => entry['@type'] === 'Product')).toMatchObject({
      url: `${SITE}${PDP}`,
      offers: {
        price: '18999.00',
        priceCurrency: 'INR',
        availability: 'https://schema.org/OutOfStock',
        url: `${SITE}${PDP}`,
      },
    });
    const crumbs = ld.find((entry) => entry['@type'] === 'BreadcrumbList');
    expect(crumbs.itemListElement.map((item: { name: string }) => item.name)).toEqual([
      'Home',
      'Fixture Seating',
      'Fixture lounge chair',
    ]);
  });

  test('a piece shared on WhatsApp shows its own name, address and picture (14A Q5, D90)', async ({
    page,
  }) => {
    await page.goto(PDP);
    const og = (property: string) => page.locator(`meta[property="og:${property}"]`);
    await expect(og('title')).toHaveAttribute('content', 'Fixture lounge chair');
    await expect(og('url')).toHaveAttribute('content', `${SITE}${PDP}`);
    await expect(og('type')).toHaveAttribute('content', 'website');
    await expect(og('image')).toHaveAttribute('content', /^https?:\/\/.+/);
  });

  test('a renamed slug 301s with its query; unknown products are the server-rendered 404', async ({
    request,
    browser,
  }) => {
    const renamed = await request.get('/products/old-fixture-card-1?variant=fx1-ash-linen', {
      maxRedirects: 0,
    });
    expect(renamed.status()).toBe(301);
    expect(new URL(renamed.headers().location ?? '', SITE).toString()).toBe(
      `${SITE}${PDP}?variant=fx1-ash-linen`,
    );
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    for (const path of ['/products/no-such-piece', '/products/fixture-seating', `${PDP}/extra`]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    await context.close();
  });
});

test.describe('product page: options, price and availability', () => {
  test('choosing an option updates price, gallery and availability in place; the URL follows', async ({
    page,
  }) => {
    const calls = apiCalls(page);
    await page.goto(PDP);
    await expect(price(page)).toContainText('₹18,999');
    // The fixture settings do not allow savings, so the API's MRP stays hidden (lead decision 3).
    await expect(price(page)).not.toContainText('₹21,999');
    await page.getByRole('radio', { name: /^Ash/ }).click();
    await expect(page.getByRole('radio', { name: /^Ash/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page).toHaveURL(/\?variant=fx1-ash-linen$/);
    await expect(page.locator('[data-availability]')).toHaveText('Out of stock');
    await expect(addButton(page)).toHaveAttribute('aria-disabled', 'true');
    await expect
      .poll(() => [calls('GET', /\/price\?/).length, calls('GET', /\/gallery\?/).length])
      .toEqual([1, 1]);
    expect(calls('GET', /\/price\?/)[0]?.url()).toContain('variantId=fx1-ash-linen');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}${PDP}`);
  });

  test('impossible combinations are disabled but focusable, and say why', async ({ page }) => {
    await page.goto(PDP);
    const velvet = page.getByRole('radio', { name: /^Velvet/ });
    await expect(velvet).toHaveAttribute('aria-disabled', 'true');
    await expect(velvet).toHaveAccessibleName(/Not available in Walnut/);
    // Arrow keys work once the options have hydrated: roving focus leaves one tab stop per group.
    await expect(velvet).toHaveAttribute('tabindex', '-1');
    await page.getByRole('radio', { name: 'Linen' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(velvet).toBeFocused();
    await expect(page.getByRole('radio', { name: 'Linen' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('a failed price keeps the page calm and offers a retry', async ({ page, guard }) => {
    guard.allow(/status of 500/);
    await page.goto(PDP);
    await page.getByRole('radio', { name: /^Oak/ }).click();
    await expect(page.getByText('We couldn’t load the price for this choice.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(addButton(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(page.locator('body')).not.toContainText(/raw backend text|INTERNAL_ERROR/);
    await expect(page.getByRole('button', { name: /Open photo 1 of/ })).toBeVisible();
  });

  test('without JavaScript the options are links that render the chosen variant', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(PDP);
    await expect(page.getByRole('radio', { name: /^Walnut/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('radio', { name: /^Ash/ }).click();
    await expect(page).toHaveURL(/\?variant=fx1-ash-linen$/);
    await expect(page.getByRole('radio', { name: /^Ash/ })).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('[data-availability]')).toHaveText('Out of stock');
    await context.close();
  });

  test('each availability is said once, in plain words, never with a stock number', async ({
    page,
  }) => {
    for (const [slug, text] of [
      ['fixture-card-4', 'Out of stock'],
      ['fixture-card-5', 'Pre-order: ships in about 10 days'],
      ['fixture-card-6', 'Made to order: ready to ship in about 3 weeks.'],
    ] as const) {
      await page.goto(`/products/${slug}`);
      await expect(page.locator('.cw-pdp-panel').getByText(text, { exact: true })).toHaveCount(1);
      await expect(page.locator('main')).not.toContainText(/\b7 (?:left|in stock|available)/);
    }
    await expect(page.getByText('Made to your order', { exact: true })).toBeVisible();
  });
});

test.describe('product page: gallery, details and delivery', () => {
  test('the lightbox zooms, pages with the keys, closes on Escape and returns focus', async ({
    page,
  }) => {
    await page.goto(PDP);
    await expect(page.locator('img[fetchpriority="high"]')).toHaveCount(1);
    await expect(page.locator('video[controls]:not([autoplay])')).toHaveCount(1);
    const opener = page.getByRole('button', { name: 'Open photo 1 of 4 full screen' });
    await opener.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toHaveAccessibleName('Fixture lounge chair: photo 1 of 3');
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toHaveAccessibleName('Fixture lounge chair: photo 2 of 3');
    await page.keyboard.press('+');
    await expect(dialog.locator('[style*="scale(2)"]')).toHaveCount(1);
    expect(await axe(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('details are plain text; dimensions in cm and inches; FAQ answers are sanitised', async ({
    page,
  }) => {
    await page.goto(PDP);
    await expect(
      page.getByText('A second paragraph with <b>tags</b> that must stay text.'),
    ).toBeVisible();
    await expect(
      page.getByRole('cell', { name: 'L 180 × W 90 × H 75 cm (L 70.9 × W 35.4 × H 29.5 in)' }),
    ).toBeVisible();
    await expect(page.getByRole('cell', { name: '45 cm (17.7 in)' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '25 kg' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Fixture lounge chair: dimensions' })).toHaveCount(
      1,
    );
    await page.getByText('Questions').click();
    await page.getByText('Does the fixture finish vary?').click();
    await expect(page.getByText('That is expected.')).toBeVisible();
    expect(await page.evaluate(() => 'faqScript' in window || '__faqScript' in window)).toBe(false);
    await expect(page.locator('main [onclick]')).toHaveCount(0);
  });

  test('the delivery check validates, answers as returned and remembers the pincode', async ({
    page,
  }) => {
    await page.goto(PDP);
    const form = page.locator('form[data-delivery]');
    const field = page.getByLabel('Check delivery to your pincode');
    await field.fill('012345');
    // The live check hydrates on the first focus (lazy island); wait for it before submitting.
    await expect(page.locator('form[data-delivery][data-ready]')).toBeAttached();
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(form.getByText('Please enter a 6-digit pincode')).toBeVisible();
    await field.fill('560034');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(form.getByText('Delivers to Fixture City in 3–6 days.')).toBeVisible();
    await expect(form.getByText('Cash on delivery available.')).toBeVisible();
    await page.reload();
    await expect(field).toHaveValue('560034');
    await expect(form.getByText('Delivers to Fixture City in 3–6 days.')).toBeVisible();
    await field.fill('999999');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(form.getByText('We don’t deliver to 999999 yet.', { exact: false })).toBeVisible();
  });

  test('@mobile the delivery field keeps the keyboard and what was typed when its live check arrives (UX_AUDIT_14 F12)', async ({
    page,
  }) => {
    await page.goto(PDP);
    const field = page.getByLabel('Check delivery to your pincode');
    // The first focus loads the live check, which hydrates the server's field where it is. On a
    // phone the sticky bar's first render used to make React drop the server's form instead.
    await watchDeliverySwap(page);
    await field.focus();
    await page.keyboard.type('5600');
    await expect(page.locator('form[data-delivery][data-ready]')).toBeAttached();
    expect(await deliverySwap(page), 'the server’s field replaced').toBe('no swap');
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('5600');
    await page.keyboard.type('34');
    await expect(field).toHaveValue('560034');
  });

  test('@mobile after a visit from a listing, the live check’s own field takes the keyboard as it replaces the form (UX_AUDIT_14 F12)', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    await page.locator(`[data-product-card] > a[href^="${PDP}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${PDP}(\\?|$)`));
    const field = page.getByLabel('Check delivery to your pincode');
    await expect(field).toBeVisible();
    // A client-side visit shows the form drawn on the server until the live check arrives and
    // replaces it, field and all.
    await watchDeliverySwap(page);
    await field.focus();
    await page.keyboard.type('5600');
    await expect(page.locator('form[data-delivery][data-ready]')).toBeAttached();
    expect(await deliverySwap(page), 'the keyboard as the field was replaced').toBe('its field');
    await expect(field).toBeFocused();
    await expect(field).toHaveValue('5600');
  });
});

test.describe('product page: cart, customise and the phone bar', () => {
  test('a double-click adds once, with an Idempotency-Key, then the mini cart opens', async ({
    page,
  }) => {
    const calls = apiCalls(page);
    await page.goto(PDP);
    await addButton(page).dblclick();
    const drawer = page.getByRole('dialog', { name: /Your cart/ });
    await expect(drawer).toBeVisible();
    const adds = calls('POST', /\/cart\/items$/);
    expect(adds).toHaveLength(1);
    expect(adds[0]?.headers()['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/);
    await expect(drawer).toHaveAccessibleName('Your cart (1 item)');
    await expect(drawer.getByRole('link', { name: 'Fixture lounge chair' })).toBeVisible();
    await expect(drawer.getByText('Walnut · Linen')).toBeVisible();
    await expect(drawer.getByText('Subtotal')).toBeVisible();
    await expect(drawer).toContainText('₹18,999');
    // Prompt 11: checkout is live; the cart page stays one step away.
    await expect(drawer.getByRole('link', { name: 'View cart' })).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Checkout' })).toHaveAttribute(
      'href',
      '/checkout',
    );
    expect(await axe(page)).toEqual([]);
    await drawer.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }).click();
    await expect(drawer).toHaveAccessibleName('Your cart (2 items)');
    await drawer.getByRole('button', { name: /^Remove/ }).click();
    await expect(drawer.getByText('Your cart is empty.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(addButton(page)).toBeFocused();
  });

  test('cart errors are calm and in place', async ({ page, guard }) => {
    guard.allow(/status of 500/);
    await page.route('**/api/v1/cart/items', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'raw backend text' },
        }),
      }),
    );
    await page.goto(PDP);
    await addButton(page).click();
    await expect(page.locator('.cw-pdp-panel [role="alert"]')).toContainText(
      'Something went wrong on our side',
    );
    await expect(page.locator('body')).not.toContainText('raw backend text');
  });

  test('a customisable piece offers WhatsApp and a call, carrying the product and the choice', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-6');
    const panel = page.getByRole('region', { name: 'Customise this' });
    const whatsapp = panel.getByRole('link', { name: 'WhatsApp us' });
    const href = decodeURIComponent((await whatsapp.getAttribute('href')) ?? '');
    expect(href).toContain('https://wa.me/910000000000?text=');
    expect(href).toContain('Fixture sofa (3-seater)');
    expect(href).toContain(`${SITE}/products/fixture-card-6?variant=fx6-3`);
    await expect(panel.getByRole('link', { name: /^Call/ })).toHaveAttribute(
      'href',
      'tel:+910000000000',
    );
    await page.getByRole('radio', { name: /^4-seater/ }).click();
    await expect
      .poll(async () => decodeURIComponent((await whatsapp.getAttribute('href')) ?? ''))
      .toContain('(4-seater)');
    await expect(price(page)).toContainText('₹83,500');
  });

  test('a piece without photos keeps the designed empty state', async ({ page }) => {
    await page.goto('/products/fixture-card-3');
    await expect(page.getByText('No photos of Fixture bookshelf yet')).toBeAttached();
    await expect(page.locator('main img[fetchpriority="high"]')).toHaveCount(0);
  });

  test('the view beacon is sent once per page view', async ({ page }) => {
    const calls = apiCalls(page);
    await page.goto(PDP);
    await page.getByRole('radio', { name: /^Ash/ }).click();
    await expect(page).toHaveURL(/variant=fx1-ash-linen/);
    await expect.poll(() => calls('POST', /\/view$/).length).toBe(1);
  });
});

test.describe('product page on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('@mobile first screen, the sticky bar and the WhatsApp button never collide', async ({
    page,
  }) => {
    await page.goto(PDP);
    const viewport = 844;
    expect((await page.getByRole('heading', { level: 1 }).boundingBox())?.y ?? 9999).toBeLessThan(
      viewport,
    );
    const priceBox = await price(page).boundingBox();
    expect((priceBox?.y ?? 9999) + (priceBox?.height ?? 0)).toBeLessThan(viewport);
    const bar = page.locator('[data-sticky-bar][data-shown]');
    await expect(bar).toBeVisible();
    // 13A (D82, UX_AUDIT_12 row 27): the panel's stock line is below the first screen; the bar says it.
    await expect(bar.locator('[data-sticky-stock]')).toHaveText('In stock');
    const fab = page.getByRole('link', { name: /on WhatsApp$/ });
    await expect
      .poll(async () => {
        const [barBox, fabBox] = [await bar.boundingBox(), await fab.boundingBox()];
        return (fabBox?.y ?? 0) + (fabBox?.height ?? 0) <= (barBox?.y ?? 0);
      })
      .toBe(true);
    // The main button in view hides the bar; past it, the bar is back.
    await addButton(page).scrollIntoViewIfNeeded();
    await expect(page.locator('[data-sticky-bar][data-shown]')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('[data-sticky-bar][data-shown]')).toBeVisible();
    // At the very end nothing is under the bar: the page reserves its height.
    const footerEnd = await page
      .locator('footer')
      .evaluate((footer) => footer.getBoundingClientRect().bottom);
    const barTop = (await page.locator('[data-sticky-bar][data-shown]').boundingBox())?.y ?? 0;
    expect(footerEnd).toBeLessThanOrEqual(barTop + 2);
  });

  test('@mobile at 320 the sticky bar says the whole stock word, at its usual height (UX_AUDIT_14 F5)', async ({
    page,
  }) => {
    for (const [slug, word] of [
      ['fixture-card-2', 'Only a few left'],
      ['fixture-card-6', 'Made to order'],
    ] as const) {
      const barHeight = async (width: number) => {
        await page.setViewportSize({ width, height: 700 });
        await page.goto(`/products/${slug}`);
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        const bar = page.locator('[data-sticky-bar][data-shown]');
        await expect(bar).toBeVisible();
        const stock = bar.locator('[data-sticky-stock]');
        await expect(stock).toHaveText(word);
        expect(await stock.evaluate((node) => node.scrollWidth <= node.clientWidth), slug).toBe(
          true,
        );
        return (await bar.boundingBox())?.height ?? 0;
      };
      // The page reserves the bar's height (globals.css): at 320 it is the height it has at 390.
      expect(await barHeight(320), slug).toBe(await barHeight(390));
    }
  });

  test('@mobile nothing shifts on arrival or while choosing (CLS 0)', async ({ page }) => {
    await page.goto(PDP);
    await page.getByRole('radio', { name: /^Ash/ }).click();
    await expect(page.locator('[data-availability]')).toHaveText('Out of stock');
    const cls = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let total = 0;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as Array<
              PerformanceEntry & { value: number; hadRecentInput: boolean }
            >) {
              if (!entry.hadRecentInput) total += entry.value;
            }
          }).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => resolve(total), 500);
        }),
    );
    expect(cls).toBe(0);
  });
});

test.describe('product page accessibility and the way back', () => {
  test('axe is clean on the page states', async ({ page }) => {
    for (const path of [PDP, '/products/fixture-card-4', '/products/fixture-card-6']) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
  });

  test('keyboard walkthrough: options as one radio group stop, arrows choose, Enter adds', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-6');
    const four = page.getByRole('radio', { name: /^4-seater/ });
    // Arrow keys work once the options have hydrated: roving focus leaves one tab stop per group.
    await expect(four).toHaveAttribute('tabindex', '-1');
    await page.getByRole('radio', { name: '3-seater' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(four).toBeFocused();
    await expect(four).toHaveAttribute('aria-checked', 'true');
    await expect(page).toHaveURL(/variant=fx6-4/);
    await expect(price(page)).toContainText('₹83,500');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Decrease quantity' })).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(addButton(page)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: /Your cart/ })).toBeVisible();
  });

  test('back from a product restores the listing: filters, pages and scroll', async ({ page }) => {
    await page.goto('/fixture-seating');
    await page.getByRole('checkbox', { name: /In stock/ }).check();
    await expect(page).toHaveURL(/inStockOnly=true/);
    await page.locator('a[data-show-more]').click();
    await expect(page).toHaveURL(/page=2/);
    const grid = page.locator('[data-product-card]:visible');
    await expect(grid).toHaveCount(LISTING_PAGE_SIZE * 2);
    const card = grid.nth(LISTING_PAGE_SIZE + 2);
    await card.scrollIntoViewIfNeeded();
    const listing = page.url();
    const y = await page.evaluate(() => window.scrollY);
    await card.locator('a').first().click();
    await expect(page).toHaveURL(/\/products\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(listing);
    await expect(grid).toHaveCount(LISTING_PAGE_SIZE * 2);
    await expect(page.getByRole('checkbox', { name: /In stock/ })).toBeChecked();
    await expect
      .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y))
      .toBeLessThan(80);
  });
});

test.describe('product page budgets (production build)', () => {
  // `npm run bundle:report` sees only prerendered pages, so the product page is measured here the
  // same way: the scripts its HTML loads (noModule excluded) at gzip level 9; the HTML at the
  // default level (D30). Budgets: JS ≤ `/` + 8 KB and ≤ 150 KB, HTML ≤ 60 KB (D37).
  test('initial JS stays within / + 8 KB and 150 KB; the HTML within 60 KB', async ({
    request,
  }) => {
    const sizes = new Map<string, number>();
    const measure = async (path: string) => {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      const scripts = new Set(
        [...html.matchAll(/<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g)]
          .filter((match) => !/\bnoModule\b/i.test(match[0]))
          .map((match) => match[1] ?? ''),
      );
      let js = 0;
      for (const src of scripts) {
        let size = sizes.get(src);
        if (size === undefined) {
          size = gzipSync(await (await request.get(src)).body(), { level: 9 }).length / 1024;
          sizes.set(src, size);
        }
        js += size;
      }
      return { js, html: gzipSync(html).length / 1024 };
    };
    const home = await measure('/');
    const product = await measure(PDP);
    const summary = `product page ${product.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${product.html.toFixed(1)} KB HTML`;
    console.log(summary);
    expect(product.js, summary).toBeLessThanOrEqual(home.js + 8);
    expect(product.js, summary).toBeLessThanOrEqual(150);
    expect(product.html, summary).toBeLessThanOrEqual(60);
  });
});

test.describe('the assurance block (14C B4, outcome 3)', () => {
  test('the workshop and the warranty sit beside the buy button, before the delivery check', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-1');
    const facts = page.locator('[data-assurance]');
    await expect(facts).toContainText('Made in our own workshop');
    await expect(facts).toContainText('2-year warranty');
    const [button, block, delivery] = await Promise.all([
      page.locator('[data-main-action]').boundingBox(),
      facts.boundingBox(),
      page.locator('#pdp-delivery-fixture-card-1').boundingBox(),
    ]);
    expect(block && button && block.y).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0));
    expect(block && delivery && block.y + block.height).toBeLessThanOrEqual(delivery?.y ?? 0);
    expect(await facts.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBe(16);
  });

  test('a piece not marked as made in house claims no workshop, even made to order', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-6');
    await expect(page.locator('.cw-pdp-panel')).toContainText('Made to your order');
    await expect(page.locator('main')).not.toContainText(/Made in our/);
  });
});

test.describe('the gallery in the piece’s own proportions (14C B4, outcome 5)', () => {
  const ratioOf = async (page: Page) => {
    const box = await page.locator('[data-gallery] [data-index="0"] > button').boundingBox();
    return box ? Math.round((box.width / box.height) * 100) / 100 : null;
  };

  test('an upright piece gets an upright frame on a phone, not a 4:3 strip @mobile', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-5');
    expect(await ratioOf(page)).toBe(0.8);
  });

  test('a 4:3 piece keeps its 4:3 frame', async ({ page }) => {
    await page.goto('/products/fixture-card-1');
    expect(await ratioOf(page)).toBe(1.33);
  });
});

test.describe('the dimension drawing (14C B4, outcome 5)', () => {
  test('sits beside the measurements at a readable size, smaller than the gallery’s photo', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-1');
    const [sheet, table, photo] = await Promise.all([
      page.locator('[data-dimension-sheets] a').first().boundingBox(),
      page.locator('details:has(h2:text-is("Dimensions")) table').boundingBox(),
      page.locator('[data-gallery] [data-index="0"] > button').boundingBox(),
    ]);
    expect(sheet?.width).toBeLessThanOrEqual(384);
    expect(sheet?.width).toBeLessThan(photo?.width ?? 0);
    expect(Math.abs((sheet?.y ?? 0) - (table?.y ?? 0))).toBeLessThan(2);
  });
});
