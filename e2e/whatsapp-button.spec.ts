import { devices, type Page } from '@playwright/test';

import { NO_WHATSAPP_ROUTES } from '../src/lib/shell/whatsapp';

import { add } from './support/cart';
import { expect, test } from './support/guard';

/**
 * Prompt 12A B (D67): the floating WhatsApp button. It never covers a control on the home, a
 * category, a product, the cart and a CMS page at 320, 390 and 768 (every interactive element is
 * brought to the middle of the screen, which pins the first and the last screen where they are);
 * it rides above the product page's sticky bar; it steps aside while a text field has focus; and
 * it is never on the routes of `src/lib/shell/whatsapp.ts`, with or without JavaScript.
 */
const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['Pixel 7'];
test.use({ userAgent, deviceScaleFactor, isMobile, hasTouch });

const SIZES = [
  [320, 568],
  [390, 844],
  [768, 1024],
] as const;
const PAGES = [
  ['home', '/'],
  ['category', '/fixture-seating'],
  ['product', '/products/fixture-card-1'],
  ['cart', '/cart'],
  ['CMS page', '/fixture-story'],
] as const;
const button = (page: Page) => page.locator('[data-whatsapp-button]');

/** Every visible control the button covers when that control is in the middle of the screen. */
function coveredControls(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const fab = document.querySelector<HTMLElement>('[data-whatsapp-button]');
    if (!fab) return ['no WhatsApp button on the page'];
    const frames = () =>
      new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const overlaps = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
      Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top);
    const controls = [
      ...document.querySelectorAll<HTMLElement>(
        'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [tabindex]:not([tabindex="-1"])',
      ),
    ].filter(
      (control) =>
        !fab.contains(control) &&
        !control.closest('[inert], [aria-hidden="true"]') &&
        control.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    );
    const covered: string[] = [];
    for (const control of controls) {
      control.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      const box = control.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) continue;
      // The button's lane, as high as the sticky bar can lift it: nothing outside it can meet it.
      const lane = fab.getBoundingClientRect();
      const reach = new DOMRect(lane.x, lane.y - 96, lane.width, lane.height + 192);
      if (!overlaps(box, reach)) continue;
      await frames(); // let the sticky bar settle (it follows the scroll)
      const now = control.getBoundingClientRect();
      if (
        getComputedStyle(fab).visibility !== 'hidden' &&
        overlaps(now, fab.getBoundingClientRect())
      ) {
        const name = (control.getAttribute('aria-label') ?? control.textContent ?? '').trim();
        covered.push(
          `${control.tagName.toLowerCase()} "${name.slice(0, 40)}" at ${Math.round(now.x)},${Math.round(now.y)} (${Math.round(now.width)}×${Math.round(now.height)})`,
        );
      }
    }
    return covered;
  });
}

for (const [width, height] of SIZES) {
  test(`at ${width} px the button covers no control on the home, a category, a product, the cart and a CMS page`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await add(page, 'fixture-card-2'); // the cart page with a line and all its controls
    const covered: string[] = [];
    for (const [name, path] of PAGES) {
      await page.goto(path);
      if (name === 'cart') {
        // 13A (D82, UX_AUDIT_12 row 23): below 1024 the cart's summary, with its own "WhatsApp
        // us", runs full width, and the button steps aside rather than ride over its amounts.
        await expect(page.locator('[data-cart-summary]')).toBeVisible();
        await expect(button(page)).toBeHidden();
        continue;
      }
      await expect(button(page)).toBeVisible();
      for (const control of await coveredControls(page)) covered.push(`${name}: ${control}`);
    }
    expect(covered).toEqual([]);
  });
}

test('on the cart, the summary’s own WhatsApp at every width and no floating button over it, which returns on an empty cart (UX_AUDIT_12 row 23, 14C V15)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await add(page, 'fixture-card-2');
  await page.goto('/cart');
  const summary = page.locator('[data-cart-summary]');
  await expect(summary.getByRole('link', { name: 'WhatsApp us' })).toBeVisible();
  await expect(button(page)).toBeHidden();
  // 14C: at 1440 the button sat on the end of the summary's Checkout button (V15).
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(summary.getByRole('link', { name: 'WhatsApp us' })).toBeVisible();
    await expect(button(page)).toBeHidden();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.context().clearCookies();
  await page.goto('/cart');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');
  await expect(summary).toHaveCount(0);
  await expect(button(page)).toBeVisible();
});

test('on a phone it sits 16 px above the safe area and rides above the product page’s sticky bar', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const resting = await button(page).boundingBox();
  expect(390 - ((resting?.x ?? 0) + (resting?.width ?? 0))).toBeCloseTo(16, 0);
  expect(844 - ((resting?.y ?? 0) + (resting?.height ?? 0))).toBeCloseTo(16, 0);
  await page.goto('/products/fixture-card-1');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const bar = page.locator('[data-sticky-bar][data-shown]');
  await expect(bar).toBeVisible();
  await expect
    .poll(async () => {
      const [fab, sticky] = [await button(page).boundingBox(), await bar.boundingBox()];
      return Math.round((sticky?.y ?? 0) - ((fab?.y ?? 0) + (fab?.height ?? 0)));
    })
    .toBeGreaterThanOrEqual(8);
});

test('it steps aside while a text field has focus, and comes back after', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // The product page's delivery check (the cart's summary hides the button: row 23, 14C V15).
  await page.goto('/products/fixture-card-1');
  const field = page.getByLabel('Check delivery to your pincode');
  await field.focus();
  await expect(button(page)).toBeHidden();
  await field.blur();
  await expect(button(page)).toBeVisible();
  // A button taking focus is not typing: the floating button stays.
  await page.getByRole('button', { name: 'Check', exact: true }).focus();
  await expect(button(page)).toBeVisible();
});

test.describe('never on the routes in src/lib/shell/whatsapp.ts', () => {
  for (const javaScriptEnabled of [true, false]) {
    test(`checkout, the account and tracking ${javaScriptEnabled ? 'with' : 'without'} JavaScript`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        userAgent,
        deviceScaleFactor,
        isMobile,
        hasTouch,
        javaScriptEnabled,
        viewport: { width: 390, height: 844 },
      });
      const page = await context.newPage();
      await add(page, 'fixture-card-2'); // so /checkout renders instead of a 307 to /cart
      expect(NO_WHATSAPP_ROUTES).toEqual(['/checkout', '/account', '/track-order']);
      for (const path of ['/checkout', '/account/login', '/account/register', '/track-order']) {
        await page.goto(path);
        await expect(page.locator('[data-no-fab]'), path).toHaveCount(1);
        await expect(button(page), path).toBeHidden();
      }
      // Leaving the route brings it back (a soft navigation with JavaScript, a load without), and
      // coming back hides it again (Next keeps the left route in a hidden React <Activity>).
      await page
        .getByRole('link', { name: /, home$/ })
        .first()
        .click();
      await expect(page).toHaveURL(/\/$/);
      await expect(button(page)).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(/\/track-order$/);
      await expect(button(page)).toBeHidden();
      await context.close();
    });
  }
});
