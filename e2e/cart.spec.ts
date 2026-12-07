import { gzipSync } from 'node:zlib';

import type { Page } from '@playwright/test';

import { LOUNGE, SHELF, SOFA, TABLE, add, cartHydrated, steer } from './support/cart';
import { LAYOUT_SHIFT_SCRIPT, axe } from './support/cms';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';
import { smallTargets } from './support/targets';

/**
 * Prompt 09 (cart and wishlist) on the fake API (e2e/fake-api/cart.ts): every §1 row of
 * docs/prompts/09-cart-wishlist.md. Each test is its own guest (a fresh context, its own
 * `cw_cart`), steered through `POST /__cart` so parallel workers never meet.
 */

/** Requests the browser made to the API, by method and path pattern. */
function apiCalls(page: Page) {
  const seen: Array<{ method: string; path: string }> = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/api/'))
      seen.push({ method: request.method(), path: url.pathname });
  });
  return (method: string, pattern: RegExp) =>
    seen.filter((call) => call.method === method && pattern.test(call.path)).length;
}

const line = (page: Page, name: string) =>
  page.locator('[data-cart-line]').filter({ has: page.getByRole('link', { name, exact: true }) });
const summaryRow = (page: Page, key: string) => page.locator(`[data-summary-row="${key}"] dd`);
const notice = (page: Page) => page.locator('[data-cart-notice]');

test.describe('the cart without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('/cart reads fully; every action is a form that comes back with a result (PRG)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await add(page, SOFA);
    await page.goto('/cart');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
    await expect(line(page, 'Fixture lounge chair')).toContainText('Walnut · Linen');
    // 14A (UX_AUDIT_14 F6): the product page's lead-time words (21 days is "about 3 weeks").
    await expect(line(page, 'Fixture sofa')).toContainText(
      'Made to order · ready to ship in about 3 weeks',
    );
    await expect(summaryRow(page, 'subtotal')).toHaveText('₹93,499');
    await expect(summaryRow(page, 'delivery')).toHaveText('₹1,596');
    await expect(summaryRow(page, 'total')).toHaveText('₹95,095');

    // Quantity: the stepper's "+" is a submit button carrying the next quantity.
    await line(page, 'Fixture lounge chair')
      .getByRole('button', { name: 'Increase quantity of Fixture lounge chair' })
      .click();
    await expect(page).toHaveURL(/\/cart\?done=quantity$/);
    await expect(notice(page)).toHaveText('Quantity updated.');
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
    await expect(summaryRow(page, 'subtotal')).toHaveText('₹1,12,498');
    // Above the free-delivery threshold the API's breakdown has no delivery component at all
    // (backend `pricing.engine.ts:672`), so no row claims anything (fidelity, 12B).
    await expect(page.locator('[data-summary-row="delivery"]')).toHaveCount(0);

    // A refused coupon in our words, then an accepted one in the API's breakdown.
    await page.getByLabel('Coupon code').fill('FIXTUREOLD');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(notice(page)).toHaveText('That coupon has expired.');
    await page.getByLabel('Coupon code').fill('FIXTURE10');
    await page.getByRole('button', { name: 'Apply' }).click();
    await expect(notice(page)).toHaveText('Coupon applied.');
    await expect(summaryRow(page, 'discount')).toHaveText('−₹11,249');
    await page.getByRole('button', { name: 'Remove coupon' }).click();
    await expect(notice(page)).toHaveText('Coupon removed.');
    await expect(page.locator('[data-summary-row="discount"]')).toHaveCount(0);

    // Pincode: serviceable, then not (the lines say so too).
    await page.getByLabel('Delivery pincode').fill('560001');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('[data-delivery]')).toHaveText(
      'Delivers to Fixture City in 3–6 days. Cash on delivery is available.',
    );
    await page.getByLabel('Delivery pincode').fill('900001');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('[data-delivery]')).toHaveText('We don’t deliver to 900001 yet.');
    await expect(line(page, 'Fixture sofa')).toContainText(
      'We don’t deliver this to your pincode yet.',
    );

    // Save for later, back, move to the wishlist, remove.
    await page.getByRole('button', { name: 'Save for later: Fixture sofa' }).click();
    await expect(notice(page)).toHaveText('Saved for later.');
    const saved = page.getByRole('region', { name: 'Saved for later' });
    await expect(saved).toContainText('Fixture sofa');
    await expect(saved).not.toContainText('₹');
    await saved.getByRole('button', { name: 'Move to cart: Fixture sofa' }).click();
    await expect(notice(page)).toHaveText('Moved back to your cart.');
    await page.getByRole('button', { name: 'Move to wishlist: Fixture sofa' }).click();
    await expect(notice(page)).toHaveText('Moved to your wishlist.');
    await page.getByRole('button', { name: 'Remove Fixture lounge chair' }).click();
    await expect(notice(page)).toHaveText('Removed from your cart.');
    await expect(page.locator('[data-cart-empty]')).toContainText('Your cart is empty.');
    await expect(page.getByRole('link', { name: 'Shop all furniture' })).toBeVisible();

    // The piece moved to the wishlist is there, and leaves it again as a form.
    await page.goto('/wishlist');
    await expect(page.locator('[data-wishlist-item]')).toHaveCount(1);
    await expect(page.locator('[data-wishlist-item]')).toContainText('Fixture sofa');
    await page.getByRole('button', { name: 'Move to cart: Fixture sofa' }).click();
    await expect(page).toHaveURL(/\/wishlist\?done=wishlist-to-cart/);
    await expect(page.locator('[data-wishlist-notice]')).toHaveText('Moved to your cart.');
    await expect(page.locator('[data-wishlist-empty]')).toBeVisible();
  });

  test('a form from a stale tab is refused, and the cart is shown as it is now (BC-24)', async ({
    page,
    context,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/cart');
    const other = await context.newPage();
    await other.goto('/cart');
    await other.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }).click();
    await expect(other).toHaveURL(/\/cart\?done=quantity$/);

    await page.getByRole('button', { name: 'Remove Fixture lounge chair' }).click();
    await expect(page).toHaveURL(/\/cart\?problem=conflict$/);
    await expect(notice(page)).toHaveText(
      'Your cart changed in another tab. Here it is as it is now.',
    );
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
  });

  test('hearts and the copy button need JavaScript, so they are not there without it', async ({
    page,
  }) => {
    await page.goto('/fixture-seating');
    await expect(page.locator('[data-product-card]').first()).toBeVisible();
    expect(await page.locator('button[data-heart]').count()).toBeGreaterThan(0);
    await expect(page.locator('button[data-heart]:visible')).toHaveCount(0);
    await page.goto('/products/fixture-card-1');
    expect(await page.locator('button[data-heart]').count()).toBeGreaterThan(0);
    await expect(page.locator('button[data-heart]:visible')).toHaveCount(0);
  });

  test('a cross-site form post is refused', async ({ request }) => {
    const response = await request.post('/_cw/cart/remove', {
      headers: { 'sec-fetch-site': 'cross-site' },
      form: { lineId: 'line1' },
      maxRedirects: 0,
    });
    expect(response.status()).toBe(403);
  });
});

test.describe('the cart with JavaScript', () => {
  test('actions run in place, one at a time, announced; the address stays /cart', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await add(page, SHELF);
    const calls = apiCalls(page);
    await page.goto('/cart');
    const plus = page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' });
    // A double press sends one change: the control is busy while its request is in flight.
    await plus.dblclick();
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
    expect(calls('PATCH', /\/api\/v1\/cart\/items\//)).toBe(1);
    await expect(notice(page)).toHaveText('Quantity updated.');
    await expect(page.locator('#cw-live-region')).toHaveText('Quantity updated.');
    await expect(page).toHaveURL(/\/cart$/);

    await page.getByLabel('Coupon code').fill('FIXTUREBIG');
    await page.getByLabel('Coupon code').press('Enter');
    await expect(notice(page)).toHaveText('Your cart doesn’t reach that coupon’s minimum yet.');
    await expect(page.locator('#coupon-problem')).toHaveText(
      'Your cart doesn’t reach that coupon’s minimum yet.',
    );
    await page.getByRole('button', { name: 'Remove Fixture bookshelf' }).click();
    await expect(line(page, 'Fixture bookshelf')).toHaveCount(0);
    await expect(page).toHaveURL(/\/cart$/);
  });

  test('issues are said in our words, never the API’s; "Fix my cart" applies autoFix', async ({
    page,
    request,
    context,
  }) => {
    await add(page, LOUNGE);
    await add(page, TABLE, 2);
    await steer(request, context, { stock: { [LOUNGE]: 0, [TABLE]: 1 } });
    await page.goto('/cart');
    await expect(line(page, 'Fixture lounge chair')).toContainText(
      'Out of stock. Remove it, or fix your cart to take it out.',
    );
    await expect(
      page.locator('[data-cart-line]').filter({ hasText: 'Fixture dining table' }),
    ).toContainText('We can’t send this many right now. Fix your cart to lower the quantity.');
    await expect(page.locator('body')).not.toContainText('Only 1');
    expect(await axe(page)).toEqual([]);
    await page.getByRole('button', { name: 'Fix my cart' }).click();
    await expect(notice(page)).toHaveText('We updated your cart so it can be ordered.');
    await expect(line(page, 'Fixture lounge chair')).toHaveCount(0);
    await expect(
      page
        .locator('[data-cart-line]')
        .filter({ hasText: 'Fixture dining table' })
        .locator('output'),
    ).toContainText('1');
    await expect(page.locator('[data-cart-issues]')).toHaveCount(0);
  });

  test('"Fix my cart" takes off a coupon that no longer applies, and says so (BC-25)', async ({
    page,
    request,
    context,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/cart');
    await page.getByLabel('Coupon code').fill('FIXTURE10');
    await page.getByLabel('Coupon code').press('Enter');
    await expect(notice(page)).toHaveText('Coupon applied.');
    // The admin deletes the coupon: the API reports it, and only autoFix takes it off.
    await steer(request, context, { retireCoupon: 'FIXTURE10' });
    await page.reload();
    await expect(page.locator('[data-cart-issues]')).toContainText(
      'Your coupon no longer applies. Fix your cart to remove it.',
    );
    await page.getByRole('button', { name: 'Fix my cart' }).click();
    // No line changed: only the API's `droppedCoupon` says something was fixed.
    await expect(notice(page)).toHaveText('We updated your cart so it can be ordered.');
    await expect(page.locator('[data-cart-issues]')).toHaveCount(0);
    await expect(page.locator('#coupon-problem')).toHaveCount(0);
    const cart = (await (await page.request.get('/api/v1/cart')).json()) as {
      data: { coupon: unknown };
    };
    expect(cart.data.coupon).toBeNull();
  });

  test('a price change is said once; the summary is the new breakdown', async ({
    page,
    request,
    context,
  }) => {
    await add(page, LOUNGE);
    await steer(request, context, { price: { [LOUNGE]: 1_799_900 } });
    await page.goto('/cart');
    await expect(page.locator('[data-price-changes]')).toContainText(
      'Fixture lounge chair: now ₹17,999 (was ₹18,999)',
    );
    await expect(summaryRow(page, 'subtotal')).toHaveText('₹17,999');
    await page.reload();
    await expect(page.locator('[data-price-changes]')).toHaveCount(0);
  });

  test('a 409 from another tab: the cart is read again and what changed is said', async ({
    page,
    request,
    context,
    guard,
  }) => {
    guard.allow(/status of 409/);
    await add(page, LOUNGE);
    await page.goto('/cart');
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('1');
    await steer(request, context, { conflictNext: true });
    await page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }).click();
    const said = 'Your cart changed in another tab. Fixture lounge chair: quantity 2.';
    await expect(notice(page)).toHaveText(said);
    await expect(page.locator('#cw-live-region')).toHaveText(said);
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
  });

  test('a stale second tab is refused: its remove never acts on a cart it has not seen (BC-24)', async ({
    page,
    context,
    guard,
  }) => {
    guard.allow(/status of 409/);
    await add(page, LOUNGE);
    await page.goto('/cart');
    const other = await context.newPage();
    await other.goto('/cart');
    await other.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }).click();
    await expect(line(other, 'Fixture lounge chair').locator('output')).toContainText('2');

    // `page` still shows quantity 1: its remove names the old version and the API refuses it.
    await page.getByRole('button', { name: 'Remove Fixture lounge chair' }).click();
    await expect(notice(page)).toHaveText(
      'Your cart changed in another tab. Fixture lounge chair: quantity 2.',
    );
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
    const cart = (await (await page.request.get('/api/v1/cart')).json()) as {
      data: { lines: Array<{ qty: number }> };
    };
    expect(cart.data.lines.map((item) => item.qty)).toEqual([2]);
  });

  test('a failing or slow write keeps the cart as it was and says so calmly', async ({
    page,
    request,
    context,
    guard,
  }) => {
    guard.allow(/status of 500/);
    await add(page, LOUNGE);
    await page.goto('/cart');
    await steer(request, context, { failNext: true });
    await page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }).click();
    await expect(notice(page)).toHaveText('We couldn’t do that just now. Please try again.');
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('1');
    await expect(page.locator('body')).not.toContainText('raw backend text');
    await steer(request, context, { slowNextMs: 1_000 });
    const plus = page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' });
    await plus.click();
    await expect(page.locator('form[aria-busy="true"]')).toHaveCount(1);
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
  });

  test('keyboard: the stepper, the coupon and the pincode, with focus kept', async ({ page }) => {
    await add(page, LOUNGE);
    await page.goto('/cart');
    await cartHydrated(page);
    const plus = page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' });
    await plus.focus();
    await page.keyboard.press('Enter');
    await expect(line(page, 'Fixture lounge chair').locator('output')).toContainText('2');
    await page.getByLabel('Coupon code').focus();
    await page.keyboard.type('FIXTURE10');
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText('Coupon applied.');
    await page.getByLabel('Delivery pincode').focus();
    await page.keyboard.type('560001');
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-delivery]')).toContainText('Delivers to Fixture City');
    await expect(page.getByLabel('Delivery pincode')).toBeFocused();
  });

  test('keyboard: every line action, the coupon and Fix my cart; focus never falls to the page', async ({
    page,
    request,
    context,
  }) => {
    await add(page, LOUNGE, 2);
    await add(page, SOFA);
    await add(page, SHELF);
    await page.goto('/cart');
    await cartHydrated(page);
    const press = async (name: string, key = 'Enter') => {
      await page.getByRole('button', { name }).focus();
      await page.keyboard.press(key);
    };
    // A stepper at its bound hands the keyboard to its other button.
    await press('Decrease quantity of Fixture lounge chair', 'Space');
    await expect(notice(page)).toHaveText('Quantity updated.');
    await expect(
      page.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' }),
    ).toBeFocused();
    // An action that takes its control away leaves the keyboard on its result.
    for (const [control, said] of [
      ['Remove Fixture bookshelf', 'Removed from your cart.'],
      ['Save for later: Fixture sofa', 'Saved for later.'],
      ['Move to cart: Fixture sofa', 'Moved back to your cart.'],
      ['Move to wishlist: Fixture sofa', 'Moved to your wishlist.'],
    ] as const) {
      await press(control);
      await expect(notice(page)).toHaveText(said);
      await expect(notice(page)).toBeFocused();
    }
    // From the result, Tab goes on into the cart.
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-cart-view] :focus')).toHaveCount(1);

    await page.getByLabel('Coupon code').focus();
    await page.keyboard.type('FIXTURE10');
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText('Coupon applied.');
    await expect(notice(page)).toBeFocused();
    await press('Remove coupon');
    await expect(notice(page)).toHaveText('Coupon removed.');
    await expect(notice(page)).toBeFocused();

    await steer(request, context, { stock: { [LOUNGE]: 0 } });
    await page.reload();
    await cartHydrated(page);
    await press('Fix my cart');
    await expect(notice(page)).toHaveText('We updated your cart so it can be ordered.');
    await expect(notice(page)).toBeFocused();
    await expect(page.locator('[data-cart-empty]')).toBeVisible();
  });

  test('keyboard: share, copy, stop sharing and move to cart on /wishlist; a heart by Space and Enter', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await add(page, SOFA);
    await page.goto('/cart');
    await page.getByRole('button', { name: 'Move to wishlist: Fixture sofa' }).click();
    await expect(notice(page)).toHaveText('Moved to your wishlist.');
    await page.goto('/wishlist');
    const said = page.locator('[data-wishlist-notice]');
    const press = async (name: string) => {
      await page.getByRole('button', { name }).focus();
      await page.keyboard.press('Enter');
    };
    await press('Share this list');
    await expect(said).toHaveText('Anyone with the link can now see this list.');
    await expect(said).toBeFocused();
    await press('Copy link');
    await expect(page.locator('#cw-live-region')).toHaveText('Link copied');
    await expect(page.getByRole('button', { name: 'Copied' })).toBeFocused();
    await press('Stop sharing');
    await expect(said).toHaveText('This list is private again. The old link no longer works.');
    await expect(said).toBeFocused();
    await press('Move to cart: Fixture sofa');
    await expect(said).toHaveText('Moved to your cart.');
    await expect(said).toBeFocused();
    await expect(page.locator('[data-wishlist-empty]')).toBeVisible();

    // Hearts are toggle buttons: Space saves, Enter unsaves, and the keyboard stays on the heart.
    await page.goto('/fixture-seating');
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    const heart = page.locator('button[data-heart]').first();
    await heart.focus();
    await page.keyboard.press('Space');
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Enter');
    await expect(heart).toHaveAttribute('aria-pressed', 'false');
    await expect(heart).toBeFocused();
  });

  test('keyboard: the mini cart opens from the header, changes and removes, and gives focus back', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/');
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    const cartLink = page.locator('a[data-counter="cart"]');
    await cartLink.focus();
    await page.keyboard.press('Enter');
    const drawer = page.getByRole('dialog', { name: /^Your cart/ });
    await expect(drawer).toHaveAccessibleName('Your cart (1 item)');
    const plus = drawer.getByRole('button', { name: 'Increase quantity of Fixture lounge chair' });
    await plus.focus();
    await page.keyboard.press('Enter');
    // The same drawer, updated in place: the keyboard stays on the button it pressed.
    await expect(drawer).toHaveAccessibleName('Your cart (2 items)');
    await expect(plus).toBeFocused();
    await drawer.getByRole('button', { name: /^Remove/ }).focus();
    await page.keyboard.press('Enter');
    await expect(drawer).toContainText('Your cart is empty.');
    // The removed line took its button away: the keyboard stays inside the dialog.
    expect(
      await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]'))),
    ).toBe(true);
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(cartLink).toBeFocused();
  });

  test('the empty cart, the promotion, axe and every width', async ({ page }) => {
    await page.goto('/cart');
    await expect(page.locator('[data-cart-empty]')).toContainText('Your cart is empty.');
    await expect(page.getByRole('heading', { name: 'New arrivals' })).toBeVisible();
    await expect(page.locator('[data-cart-promo]')).toContainText(
      'Fixture promise: delivered and assembled',
    );
    expect(await axe(page)).toEqual([]);
    await add(page, LOUNGE);
    await add(page, SOFA);
    await add(page, SHELF);
    await page.goto('/cart');
    await expect(page.locator('[data-cart-line]')).toHaveCount(3);
    expect(await axe(page)).toEqual([]);
    await expectNoHorizontalOverflow(page);
  });

  test('budgets: /cart JS within / + 12 KB, its HTML within 60 KB; private, never cached', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await add(page, SOFA);
    await add(page, SHELF);
    const sizes = new Map<string, number>();
    const measure = async (path: string) => {
      const response = await page.request.get(path);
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
          size = gzipSync(await (await page.request.get(src)).body(), { level: 9 }).length / 1024;
          sizes.set(src, size);
        }
        js += size;
      }
      return { js, html: gzipSync(html).length / 1024, cache: response.headers()['cache-control'] };
    };
    const home = await measure('/');
    const cart = await measure('/cart');
    const summary = `/cart ${cart.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${cart.html.toFixed(1)} KB HTML`;
    console.log(summary);
    expect(cart.js, summary).toBeLessThanOrEqual(home.js + 12);
    expect(cart.html, summary).toBeLessThanOrEqual(60);
    expect(cart.cache ?? '').not.toMatch(/public|s-maxage/);
    expect(cart.cache ?? '').toMatch(/no-store|private/);
  });

  test('@mobile on a phone the summary follows the lines; nothing overflows', async ({ page }) => {
    await add(page, LOUNGE);
    await add(page, SOFA);
    await page.goto('/cart');
    const lines = await page.locator('[data-cart-line]').last().boundingBox();
    const summary = await page.locator('[data-cart-summary]').boundingBox();
    expect((summary?.y ?? 0) > (lines?.y ?? 0)).toBe(true);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe('header badges and the mini cart', () => {
  test('a fresh visitor makes no cart or wishlist call; after adding, the badge counts', async ({
    page,
  }) => {
    const calls = apiCalls(page);
    await page.goto('/');
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(calls('GET', /\/api\/v1\/cart/) + calls('GET', /\/api\/v1\/wishlists/)).toBe(0);
    const cartLink = page.locator('a[data-counter="cart"]');
    await expect(cartLink.locator('[data-count]')).toBeHidden();

    await page.goto('/products/fixture-card-1');
    await page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' }).click();
    const drawer = page.getByRole('dialog', { name: /Your cart/ });
    await expect(drawer).toBeVisible();
    await expect(cartLink.locator('[data-count]')).toHaveText('1');
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    // Read once the drawer is closed: while it is open the page behind it is inert.
    await expect(cartLink).toHaveAccessibleName('Cart, 1 item');
    await page.goto('/');
    await expect(cartLink.locator('[data-count]')).toHaveText('1');
    expect(calls('GET', /\/api\/v1\/cart\/summary$/)).toBe(1);
  });

  test('the header’s cart link opens the mini cart; "View cart" opens /cart; axe is clean', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/');
    const cartLink = page.locator('a[data-counter="cart"]');
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    await cartLink.click();
    const drawer = page.getByRole('dialog', { name: 'Your cart (1 item)' });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Fixture lounge chair');
    expect(await axe(page)).toEqual([]);
    await drawer.getByRole('link', { name: 'View cart' }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');
    await expect(drawer).toBeHidden();
  });

  test('@mobile every link and button in the mini cart is a 44 px touch target (UX_AUDIT_14 F3)', async ({
    page,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/');
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    await page.locator('a[data-counter="cart"]').click();
    const drawer = page.getByRole('dialog', { name: 'Your cart (1 item)' });
    await expect(drawer).toBeVisible();
    expect(await smallTargets(drawer.locator('a[href], button'))).toEqual([]);
  });

  test('the badge’s digit is on the type scale, and the badge holds "99+" (UX_AUDIT_12 row 19)', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-1');
    await page.locator('[data-main-action]').getByRole('button', { name: 'Add to cart' }).click();
    const drawer = page.getByRole('dialog', { name: /Your cart/ });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    const badge = page.locator('a[data-counter="cart"] [data-count]');
    await expect(badge).toHaveText('1');
    // 13A (D82): `--text-micro` (12 px), the smallest size on the scale; it was 11 px.
    expect(await badge.evaluate((element) => getComputedStyle(element).fontSize)).toBe('12px');
    for (const text of ['42', '99+']) {
      const fits = await badge.evaluate((element, value) => {
        element.textContent = value;
        const box = element.getBoundingClientRect();
        return element.scrollWidth <= element.clientWidth && box.height <= 18.5;
      }, text);
      expect(fits, text).toBe(true);
    }
  });
});

test.describe('hearts and the wishlist', () => {
  test('a guest saves and unsaves from a card; the wishlist and its badge follow', async ({
    page,
  }) => {
    const calls = apiCalls(page);
    await page.goto('/fixture-seating');
    const heart = page.locator('button[data-heart]').first();
    await expect(heart).toBeVisible();
    const name =
      (await heart.getAttribute('aria-label'))?.replace(/^Save (.+) to your wishlist$/, '$1') ?? '';
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    expect(calls('GET', /\/api\/v1\/wishlists$/)).toBe(0);
    await heart.click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#cw-live-region')).toHaveText(`Saved ${name} to your wishlist`);
    await expect(page.locator('a[data-counter="wishlist"] [data-count]')).toHaveText('1');
    expect(await axe(page, '[data-product-card]')).toEqual([]);

    await page.goto('/wishlist');
    await expect(page.locator('[data-wishlist-item]')).toHaveCount(1);
    await expect(page.locator('[data-wishlist-item]')).toContainText(name);
    await page.goto('/fixture-seating');
    await expect(page.locator('button[data-heart]').first()).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.locator('button[data-heart]').first().click();
    await expect(page.locator('button[data-heart]').first()).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.locator('a[data-counter="wishlist"] [data-count]')).toBeHidden();
  });

  test('the product page’s heart sits beside "Add to cart" without moving it', async ({ page }) => {
    await page.addInitScript(LAYOUT_SHIFT_SCRIPT);
    await page.goto('/products/fixture-card-6');
    const heart = page.locator('.cw-pdp-panel button[data-heart]');
    await expect(heart).toBeVisible();
    await expect(heart).toHaveAccessibleName('Save Fixture sofa to your wishlist');
    // The hearts are wired with the header's lazy chunk (`attachHeader`): a click before it lands
    // is the browser's alone (12B: a pass under load clicked first).
    await expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();
    await heart.click();
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    const cls = await page.evaluate(
      () => (window as typeof window & { __cls?: number }).__cls ?? 0,
    );
    expect(cls).toBeLessThan(0.01);
  });

  test('share a list, open the shared view, stop sharing: the link then 404s', async ({
    page,
    browser,
  }) => {
    await add(page, LOUNGE);
    await page.goto('/cart');
    await page.getByRole('button', { name: 'Move to wishlist: Fixture lounge chair' }).click();
    await expect(notice(page)).toHaveText('Moved to your wishlist.');
    await page.goto('/wishlist');
    await page.getByRole('button', { name: 'Share this list' }).click();
    await expect(page.locator('[data-wishlist-notice]')).toHaveText(
      'Anyone with the link can now see this list.',
    );
    const href = (await page.locator('[data-share-link] a').getAttribute('href')) ?? '';
    expect(href).toMatch(/^http:\/\/localhost:3201\/wishlist\/shared\/[A-Za-z0-9_-]{16,64}$/);
    await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
    expect(await axe(page)).toEqual([]);

    const visitor = await browser.newContext();
    const shared = await visitor.newPage();
    const response = await shared.goto(new URL(href).pathname);
    expect(response?.status()).toBe(200);
    await expect(shared.getByRole('heading', { level: 1 })).toHaveText('My Wishlist');
    await expect(shared.locator('[data-product-card]')).toHaveCount(1);
    await expect(shared.getByRole('button', { name: /Remove|Move to cart|Share/ })).toHaveCount(0);
    await expect(shared.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
    expect(await axe(shared)).toEqual([]);

    await page.getByRole('button', { name: 'Stop sharing' }).click();
    await expect(page.locator('[data-wishlist-notice]')).toHaveText(
      'This list is private again. The old link no longer works.',
    );
    const gone = await shared.goto(new URL(href).pathname);
    expect(gone?.status()).toBe(404);
    await visitor.close();
  });
});

test.describe('recently viewed', () => {
  /** The header's lazy wiring is in once the search link says it opens a dialog. */
  const wired = (page: Page) =>
    expect(page.locator('a[data-search-trigger][aria-haspopup="dialog"]')).toBeVisible();

  /** Scrolls as a shopper does until the rail shows: it is drawn before it comes into view. */
  const scrollToRail = async (page: Page) => {
    const rail = page.getByRole('list', { name: 'Recently viewed' });
    for (let step = 0; step < 40 && !(await rail.isVisible()); step += 1) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(100);
    }
    await expect(rail).toBeVisible();
    return rail;
  };

  test('the pieces this browser viewed, below the product page; nothing reserved, nothing moves', async ({
    page,
  }) => {
    await page.goto('/products/fixture-card-1');
    await wired(page);
    // No history yet: the slot stays hidden at zero height, and nothing is asked for.
    const slot = page.locator('[data-recently-viewed]');
    await expect(slot).toBeHidden();
    expect((await slot.boundingBox())?.height ?? 0).toBe(0);
    await page.goto('/products/fixture-card-3');
    await wired(page);
    await page.addInitScript(LAYOUT_SHIFT_SCRIPT);
    await page.goto('/products/fixture-card-5');
    await wired(page);
    const rail = await scrollToRail(page);
    await expect(rail.getByRole('link')).toHaveText([/Fixture bookshelf/, /Fixture lounge chair/]);
    const cls = await page.evaluate(
      () => (window as typeof window & { __cls?: number }).__cls ?? 0,
    );
    expect(cls).toBeLessThan(0.01);
    // The rail is the wiring's own node, never the page's markup (D52): a client navigation away
    // takes it down with the page (which React keeps, hidden, for back and forward), and back
    // brings it again.
    await expect(slot).toBeHidden();
    await page
      .getByRole('link', { name: /, home$/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/$/);
    await expect(rail).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/products\/fixture-card-5$/);
    await expect((await scrollToRail(page)).getByRole('link')).toHaveText([
      /Fixture bookshelf/,
      /Fixture lounge chair/,
    ]);
  });
});
