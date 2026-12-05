import type { APIRequestContext, Page } from '@playwright/test';

import { EMPTY_FINISH } from './fake-api/fixtures';
import { FIXTURE_ORDER, signIn } from './support/account';
import { LOUNGE, SHELF, SOFA, TABLE, add, save, share, steer } from './support/cart';
import { PLACED, guestReview, placeButton } from './support/checkout';
import { expect, test } from './support/guard';
import { SHOT, SHOT_WITH_HEARTS, settle } from './support/settle';

/**
 * 03B T6 visual baselines on the fake API: the structure this prompt fixed (header and mega
 * panel, drawer, home, and the card in each density with and without an image), and the
 * Prompt 05 listing states.
 */

/** Prompt 05 B12: the listing states (fake API: a 40-piece pool, 12 per page). */
const LISTINGS = [
  ['listing', '/fixture-seating'],
  ['listing-filtered', '/fixture-seating?attributeValueIds=fin-oak&inStockOnly=true'],
  ['listing-zero', `/fixture-seating?attributeValueIds=${EMPTY_FINISH}`],
  ['service', '/fixture-interiors'],
] as const;

/** Prompt 06 B12: the product page states (in stock, out of stock, made to order). */
const PRODUCTS = [
  ['in-stock', '/products/fixture-card-1'],
  ['out-of-stock', '/products/fixture-card-4'],
  ['made-to-order', '/products/fixture-card-6'],
] as const;

/** Prompt 07: content pages on the fake API's default scenario (e2e/fake-api/cms.ts). */
const CONTENT = [
  ['cms-page', '/fixture-story'],
  ['faq', '/faq'],
  ['help-article', '/help/articles/fixture-how-to-order'],
] as const;

test.describe('visual baselines, desktop', () => {
  test('the header with the mega panel open (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    const trigger = page
      .getByRole('navigation', { name: 'Main' })
      .locator('button[aria-expanded]')
      .first();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page).toHaveScreenshot('header-mega-1440.png', SHOT);
  });

  test('the home page (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home-1440.png', { ...SHOT, fullPage: true });
  });

  test('cards at full density, with and without an image (1440)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-full-1440.png', SHOT);
  });

  test('cards at mid density, with and without an image (768)', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1000 });
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-mid-768.png', SHOT);
  });

  // Prompt 05 B12: listings (from 1024 the filters are a rail, so there is no sheet state).
  for (const [name, path] of LISTINGS) {
    test(`listing: ${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }

  // Prompt 07: a CMS page, the FAQ and a help article.
  for (const [name, path] of CONTENT) {
    test(`content: ${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }
});

test.describe('visual baselines, phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('@mobile the drawer open (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
    await expect(page).toHaveScreenshot('drawer-390.png', SHOT);
  });

  test('@mobile the home page (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page).toHaveScreenshot('home-390.png', { ...SHOT, fullPage: true });
  });

  test('@mobile cards at minimal density, with and without an image (390)', async ({ page }) => {
    await page.goto('/');
    await settle(page);
    await expect(page.locator('#home-new')).toHaveScreenshot('cards-min-390.png', SHOT);
  });

  for (const [name, path] of LISTINGS) {
    test(`@mobile listing: ${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }

  test('@mobile listing: the filter sheet open (390)', async ({ page }) => {
    await page.goto('/fixture-seating?inStockOnly=true');
    await settle(page);
    await page.locator('[data-open-filters]').click();
    await expect(page.locator('[data-filters]')).toHaveAttribute('data-open', '');
    await expect(page).toHaveScreenshot('listing-sheet-390.png', SHOT);
  });

  for (const [name, path] of CONTENT) {
    test(`@mobile content: ${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }

  // Prompt 06: the product page's first screen (the sticky bar is part of it on a phone).
  for (const [name, path] of PRODUCTS) {
    test(`@mobile product: ${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`pdp-${name}-390.png`, SHOT);
    });
  }

  test('@mobile product: customisable (390)', async ({ page }) => {
    await page.goto('/products/fixture-card-6');
    await settle(page);
    const panel = page.getByRole('region', { name: 'Customise this' });
    await panel.scrollIntoViewIfNeeded();
    await expect(panel).toHaveScreenshot('pdp-customisable-390.png', SHOT);
  });

  test('@mobile product: the lightbox open (390)', async ({ page }) => {
    await page.goto('/products/fixture-card-1');
    await settle(page);
    await page.getByRole('button', { name: /Open photo 1 of/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveScreenshot('pdp-lightbox-390.png', SHOT);
  });
});

/** Prompt 06 B12: product page states on the fake API (e2e/fake-api/pdp.ts). */
test.describe('visual baselines, product page (1440)', () => {
  for (const [name, path] of PRODUCTS) {
    test(`product: ${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`pdp-${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }

  test('product: customisable (1440)', async ({ page }) => {
    await page.goto('/products/fixture-card-6');
    await settle(page);
    await expect(page.locator('.cw-pdp-panel')).toHaveScreenshot('pdp-customisable-1440.png', SHOT);
  });

  test('product: the lightbox open (1440)', async ({ page }) => {
    await page.goto('/products/fixture-card-1');
    await settle(page);
    await page.getByRole('button', { name: /Open photo 1 of/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page).toHaveScreenshot('pdp-lightbox-1440.png', SHOT);
  });
});

/** Prompt 08 B12: search on the fake API (results, zero results, the suggestion list open). */
const SEARCHES = [
  ['search-results', '/search?q=fixture'],
  ['search-zero', '/search?q=zzzz'],
] as const;

/** Opens the header search once its lazy wiring is in, and types until the list shows. */
async function openSuggestions(page: Page) {
  await page.goto('/');
  await settle(page);
  await page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first().click();
  await page.getByRole('combobox', { name: 'Search furniture' }).pressSequentially('fix');
  await expect(page.getByRole('option')).toHaveCount(8);
  // Prompt 09 fix-up 0.1 (BC-21): the product thumbnails are part of the picture.
  const thumbs = page.locator('[data-suggestion-thumb] img');
  await expect(thumbs).toHaveCount(2);
  await expect
    .poll(() =>
      thumbs.evaluateAll((images) =>
        images.every(
          (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
        ),
      ),
    )
    .toBe(true);
}

test.describe('visual baselines, search (1440)', () => {
  for (const [name, path] of SEARCHES) {
    test(`search: ${name} (1440)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }

  test('search: the suggestion list open (1440)', async ({ page }) => {
    await openSuggestions(page);
    await expect(page).toHaveScreenshot('search-suggest-1440.png', SHOT);
  });
});

test.describe('visual baselines, search (390)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const [name, path] of SEARCHES) {
    test(`@mobile search: ${name} (390)`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }

  test('@mobile search: the suggestion list open (390)', async ({ page }) => {
    await openSuggestions(page);
    await expect(page).toHaveScreenshot('search-suggest-390.png', SHOT);
  });
});

/**
 * Prompt 09 B12: the cart and the wishlist on the fake API (e2e/fake-api/cart.ts), each test its
 * own guest. Each state is prepared through the API (the page's own session, or another guest's
 * for the shared list) and returns the address to open. The hearts are part of these pictures.
 */
type Prepare = (page: Page, request: APIRequestContext) => Promise<string>;

const CART_PAGES: ReadonlyArray<readonly [string, Prepare]> = [
  [
    'cart',
    async (page) => {
      for (const slug of [LOUNGE, SOFA, SHELF]) await add(page, slug);
      return '/cart';
    },
  ],
  [
    'cart-issues',
    async (page, request) => {
      await add(page, LOUNGE);
      await add(page, TABLE, 2);
      await steer(request, page.context(), { stock: { [LOUNGE]: 0, [TABLE]: 1 } });
      return '/cart';
    },
  ],
  ['cart-empty', () => Promise.resolve('/cart')],
  [
    'wishlist',
    async (page, request) => {
      await save(page.request, [LOUNGE, SOFA, SHELF, TABLE]);
      // A price drop on one piece, and one the shop no longer sells.
      await steer(request, page.context(), { price: { [SOFA]: 6_990_000 }, unavailable: [SHELF] });
      return '/wishlist';
    },
  ],
  [
    'wishlist-shared',
    async (_page, request) => {
      const token = await share(request, await save(request, [LOUNGE, SOFA, SHELF]));
      return `/wishlist/shared/${token}`;
    },
  ],
];

/** Two pieces in the cart, then the header's cart link (once its lazy wiring is in). */
async function openMiniCart(page: Page) {
  await add(page, LOUNGE);
  await add(page, SOFA);
  await page.goto('/');
  await settle(page);
  await page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first().waitFor();
  await page.locator('a[data-counter="cart"]').first().click();
  const drawer = page.getByRole('dialog', { name: 'Your cart (2 items)' });
  await expect(drawer).toBeVisible();
  await expect
    .poll(() =>
      drawer
        .locator('img')
        .evaluateAll((images) =>
          images.every(
            (img) =>
              (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  // On an idle machine Playwright's click scrolls the sticky header's link into view (the page
  // behind moves 44 px at 390); under load it does not. The page behind stays at the top.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

test.describe('visual baselines, cart and wishlist (1440)', () => {
  for (const [name, prepare] of CART_PAGES) {
    test(`cart: ${name} (1440)`, async ({ page, request }) => {
      await page.goto(await prepare(page, request));
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, {
        ...SHOT_WITH_HEARTS,
        fullPage: true,
      });
    });
  }

  test('cart: the mini cart open (1440)', async ({ page }) => {
    await openMiniCart(page);
    await expect(page).toHaveScreenshot('mini-cart-1440.png', SHOT_WITH_HEARTS);
  });
});

test.describe('visual baselines, cart and wishlist (390)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const [name, prepare] of CART_PAGES) {
    test(`@mobile cart: ${name} (390)`, async ({ page, request }) => {
      await page.goto(await prepare(page, request));
      await settle(page);
      await expect(page).toHaveScreenshot(`${name}-390.png`, {
        ...SHOT_WITH_HEARTS,
        fullPage: true,
      });
    });
  }

  test('@mobile cart: the mini cart open (390)', async ({ page }) => {
    await openMiniCart(page);
    await expect(page).toHaveScreenshot('mini-cart-390.png', SHOT_WITH_HEARTS);
  });
});

/**
 * Prompt 10 B8: sign-in and the account on the fake API. The account pages are Asha's (the
 * fixture customer whose orders no test changes), read after a fresh sign-in.
 */
const ACCOUNT_PAGES = [
  ['account-login', false, '/account/login'],
  ['account-register', false, '/account/register'],
  ['account-home', true, '/account'],
  ['account-order', true, `/account/orders/${encodeURIComponent(FIXTURE_ORDER)}`],
] as const;

async function openAccountPage(page: Page, signedIn: boolean, path: string) {
  if (signedIn) await signIn(page);
  await page.goto(path);
  // Not `settle()`: from an account page the router may start a second prefetch of `/` and drop
  // it after its headers, which Playwright never counts as idle. These pages have no lazy images.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

test.describe('visual baselines, sign-in and the account (1440)', () => {
  for (const [name, signedIn, path] of ACCOUNT_PAGES) {
    test(`account: ${name} (1440)`, async ({ page }) => {
      await openAccountPage(page, signedIn, path);
      await expect(page).toHaveScreenshot(`${name}-1440.png`, { ...SHOT, fullPage: true });
    });
  }
});

test.describe('visual baselines, sign-in and the account (390)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const [name, signedIn, path] of ACCOUNT_PAGES) {
    test(`@mobile account: ${name} (390)`, async ({ page }) => {
      await openAccountPage(page, signedIn, path);
      await expect(page).toHaveScreenshot(`${name}-390.png`, { ...SHOT, fullPage: true });
    });
  }
});

/**
 * Prompt 11 B10: checkout on the fake API, each test its own guest with two pieces: the details,
 * the review and the confirmation (its number masked: every run places a new order).
 */
const CHECKOUT_STAGES = ['details', 'review', 'placed'] as const;

async function openCheckout(page: Page, stage: (typeof CHECKOUT_STAGES)[number]) {
  await add(page, LOUNGE);
  await add(page, SHELF);
  if (stage === 'details') await page.goto('/checkout');
  else await guestReview(page);
  if (stage === 'placed') {
    await placeButton(page).click();
    await page.waitForURL(PLACED);
  }
  // At 390 the summary's thumbnails sit below the form and load lazily: scroll past them first.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect
    .poll(() =>
      page
        .locator('img')
        .evaluateAll((images) =>
          images.every(
            (img) =>
              (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

const checkoutShot = (page: Page) => ({
  ...SHOT,
  fullPage: true,
  mask: [page.locator('[data-order-number]')],
});

test.describe('visual baselines, checkout (1440)', () => {
  for (const stage of CHECKOUT_STAGES) {
    test(`checkout: ${stage} (1440)`, async ({ page }) => {
      await openCheckout(page, stage);
      await expect(page).toHaveScreenshot(`checkout-${stage}-1440.png`, checkoutShot(page));
    });
  }
});

test.describe('visual baselines, checkout (390)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const stage of CHECKOUT_STAGES) {
    test(`@mobile checkout: ${stage} (390)`, async ({ page }) => {
      await openCheckout(page, stage);
      await expect(page).toHaveScreenshot(`checkout-${stage}-390.png`, checkoutShot(page));
    });
  }
});
