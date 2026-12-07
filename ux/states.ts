import type { Page } from '@playwright/test';

import {
  addAddressByApi,
  addOrder,
  ASHA,
  createCustomer,
  FIXTURE_ORDER,
  signInByApi,
} from '../e2e/support/account';
import { add, save, share, steer } from '../e2e/support/cart';
import { guestReview, placeButton, PLACED, REVIEW } from '../e2e/support/checkout';

import type { State, Variant } from './capture';

/** The fake API's pieces (e2e/fake-api/fixtures.ts). */
const LOUNGE = 'fixture-card-1';
const TABLE = 'fixture-card-2';
const SHELF = 'fixture-card-3';
const SOFA = 'fixture-card-6';
const LONG = 'fixture-long-name';
const order = (number: string) => `/account/orders/${encodeURIComponent(number)}`;

/**
 * Signed in, a catalog page differs from signed out only in its header, so `in` is captured on
 * five of them (home, a category, a product, search results, the 404) and on every page whose
 * content is the shopper's own (wishlist, cart, checkout, the account).
 */
const ALL: readonly Variant[] = ['out', 'in', 'nojs'];
const OUT_NOJS: readonly Variant[] = ['out', 'nojs'];

/** Fills the cart through the API; nothing else on the page changes. */
async function cartWith(page: Page, lines: Array<[string, number]>) {
  for (const [slug, qty] of lines) await add(page, slug, qty);
  return '/cart';
}

/** A signed-in shopper's checkout needs an address of their own: a new customer with one. */
async function customerCheckout(page: Page, slug: string) {
  const customer = await createCustomer(page.request);
  await page.context().clearCookies();
  await signInByApi(page, customer);
  await addAddressByApi(page);
  await add(page, slug);
  await page.goto('/checkout');
  await page.getByRole('button', { name: 'Continue to review' }).click();
  await page.waitForURL(REVIEW);
  return new URL(page.url()).pathname;
}

async function review(page: Page, variant: Variant, slug: string) {
  if (variant === 'in') return customerCheckout(page, slug);
  await add(page, slug);
  await guestReview(page);
  return new URL(page.url()).pathname;
}

async function placed(page: Page, variant: Variant) {
  await review(page, variant, LOUNGE);
  await placeButton(page).click();
  await page.waitForURL(PLACED);
  const url = new URL(page.url());
  return url.pathname + url.search;
}

/** Tracking without JavaScript answers a 303 to `?result=` (two minutes); both variants open it. */
async function trackResult(page: Page) {
  const answer = await page.request.post('/_cw/checkout/track', {
    form: { orderNumber: FIXTURE_ORDER, contact: ASHA.email },
    headers: { origin: 'http://localhost:3201' },
    maxRedirects: 0,
  });
  return answer.headers().location ?? '/track-order';
}

async function hydrated(page: Page) {
  return page
    .locator('a[data-search-trigger][aria-haspopup="dialog"]')
    .first()
    .waitFor({ timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
}

/**
 * Every route a shopper can reach, in the states that change what it shows (14A, Q1). The cms
 * project's states (the CMS home, stores) are in matrix-cms.spec.ts.
 */
export const STATES: State[] = [
  // Catalog and content.
  { id: 'home', route: '/', variants: ALL, path: '/' },
  { id: 'category', route: '/{category}', variants: ALL, path: '/fixture-seating' },
  {
    id: 'category-filtered',
    route: '/{category}',
    variants: OUT_NOJS,
    path: '/fixture-seating?attributeValueIds=fin-walnut&sort=PRICE_ASC',
  },
  {
    id: 'category-zero',
    route: '/{category}',
    variants: OUT_NOJS,
    path: '/fixture-seating?attributeValueIds=fin-ebony',
  },
  { id: 'listing-all', route: '/products', variants: OUT_NOJS, path: '/products' },
  { id: 'listing-error', route: '/{category}', variants: OUT_NOJS, path: '/fixture-broken' },
  {
    id: 'listing-filters-open',
    route: '/{category}',
    variants: ['out'],
    path: '/fixture-seating',
    widths: [320, 375, 390, 412, 480, 768, 820],
    open: async (page) => {
      const trigger = page.locator('[data-open-filters]');
      if (!(await hydrated(page)) || !(await trigger.isVisible())) return false;
      await trigger.click();
      await page.locator('[data-filters][data-open]').waitFor();
      return true;
    },
  },
  { id: 'collections', route: '/collections', variants: OUT_NOJS, path: '/collections' },
  {
    id: 'collection',
    route: '/collections/{slug}',
    variants: OUT_NOJS,
    path: '/collections/fixture-edit',
  },
  { id: 'pdp-in-stock', route: '/products/{slug}', variants: ALL, path: `/products/${LOUNGE}` },
  {
    id: 'pdp-low-stock',
    route: '/products/{slug}',
    variants: OUT_NOJS,
    path: `/products/${TABLE}`,
  },
  {
    id: 'pdp-out-of-stock',
    route: '/products/{slug}',
    variants: OUT_NOJS,
    path: '/products/fixture-card-4',
  },
  {
    id: 'pdp-preorder',
    route: '/products/{slug}',
    variants: OUT_NOJS,
    path: '/products/fixture-card-5',
  },
  {
    id: 'pdp-made-to-order',
    route: '/products/{slug}',
    variants: OUT_NOJS,
    path: `/products/${SOFA}`,
  },
  { id: 'pdp-long-name', route: '/products/{slug}', variants: OUT_NOJS, path: `/products/${LONG}` },
  { id: 'search-results', route: '/search', variants: ALL, path: '/search?q=fixture' },
  { id: 'search-zero', route: '/search', variants: OUT_NOJS, path: '/search?q=walnutzzz' },
  { id: 'search-empty', route: '/search', variants: OUT_NOJS, path: '/search' },
  {
    id: 'search-open',
    route: '/search',
    variants: ['out'],
    path: '/',
    open: async (page) => {
      if (!(await hydrated(page))) return false;
      const trigger = page.locator('a[data-search-trigger][aria-haspopup="dialog"]');
      const visible = trigger.filter({ visible: true }).first();
      await visible.click();
      await page.getByRole('dialog', { name: 'Search' }).waitFor();
      return true;
    },
  },
  {
    id: 'menu-open',
    route: '/',
    variants: ['out', 'in'],
    path: '/',
    widths: [320, 375, 390, 412, 480, 768, 820],
    open: async (page) => {
      const button = page.getByRole('button', { name: 'Open menu' });
      if (!(await hydrated(page)) || !(await button.isVisible())) return false;
      await button.click();
      await page.getByRole('dialog', { name: 'Menu' }).waitFor();
      return true;
    },
  },
  { id: 'cms-page', route: '/{page}', variants: OUT_NOJS, path: '/fixture-story' },
  { id: 'faq', route: '/faq', variants: OUT_NOJS, path: '/faq' },
  { id: 'help', route: '/help', variants: OUT_NOJS, path: '/help' },
  {
    id: 'help-category',
    route: '/help/{category}',
    variants: OUT_NOJS,
    path: '/help/fixture-orders',
  },
  {
    id: 'help-article',
    route: '/help/articles/{slug}',
    variants: OUT_NOJS,
    path: '/help/articles/fixture-how-to-order',
  },
  { id: 'stores-empty', route: '/stores', variants: OUT_NOJS, path: '/stores' },
  { id: 'enquiry', route: '/enquiry/{form}', variants: OUT_NOJS, path: '/enquiry/bulk-order' },
  { id: 'not-found', route: '404', variants: ALL, path: '/no-such-page-here' },

  // Wishlist.
  { id: 'wishlist-empty', route: '/wishlist', variants: ALL, path: '/wishlist' },
  {
    id: 'wishlist-items',
    route: '/wishlist',
    variants: ALL,
    setup: async (page) => {
      await save(page.request, [LOUNGE, LONG, 'fixture-card-4']);
      return '/wishlist';
    },
  },
  {
    id: 'wishlist-shared',
    route: '/wishlist/shared/{token}',
    variants: OUT_NOJS,
    setup: async (page) => {
      const list = await save(page.request, [LOUNGE, SHELF]);
      return `/wishlist/shared/${await share(page.request, list)}`;
    },
  },

  // Cart.
  { id: 'cart-empty', route: '/cart', variants: ALL, path: '/cart' },
  {
    id: 'cart-lines',
    route: '/cart',
    variants: ALL,
    setup: (page) =>
      cartWith(page, [
        [LOUNGE, 1],
        [SHELF, 2],
      ]),
  },
  {
    id: 'cart-many',
    route: '/cart',
    variants: OUT_NOJS,
    setup: (page) =>
      cartWith(page, [
        [LOUNGE, 1],
        [TABLE, 2],
        [SHELF, 1],
        ['fixture-card-7', 3],
        ['fixture-card-8', 1],
        ['fixture-card-9', 1],
        ['fixture-card-11', 2],
        ['fixture-card-12', 1],
        ['fixture-card-13', 1],
        ['fixture-card-14', 1],
      ]),
  },
  {
    id: 'cart-issues',
    route: '/cart',
    variants: OUT_NOJS,
    setup: async (page) => {
      await cartWith(page, [
        [LOUNGE, 1],
        [SHELF, 1],
      ]);
      await steer(page.request, page.context(), { stock: { [LOUNGE]: 0 } });
      return '/cart';
    },
  },
  {
    id: 'cart-long-name',
    route: '/cart',
    variants: OUT_NOJS,
    setup: (page) =>
      cartWith(page, [
        [LONG, 2],
        [LOUNGE, 1],
      ]),
  },
  {
    id: 'mini-cart',
    route: '/cart',
    variants: ['out', 'in'],
    setup: (page) =>
      cartWith(page, [
        [LOUNGE, 1],
        [LONG, 1],
      ]).then(() => `/products/${SHELF}`),
    open: async (page) => {
      if (!(await hydrated(page))) return false;
      await page.locator('a[data-counter="cart"]').filter({ visible: true }).first().click();
      await page.getByRole('dialog', { name: /Your cart/ }).waitFor();
      return true;
    },
  },

  // Checkout (cash on delivery).
  {
    id: 'checkout-details',
    route: '/checkout',
    variants: ALL,
    setup: async (page, variant) => {
      if (variant === 'in') {
        const customer = await createCustomer(page.request);
        await page.context().clearCookies();
        await signInByApi(page, customer);
      }
      await add(page, LOUNGE);
      return '/checkout';
    },
  },
  {
    id: 'checkout-details-errors',
    route: '/checkout',
    variants: OUT_NOJS,
    setup: async (page) => {
      await add(page, LOUNGE);
      await page.goto('/checkout');
      await page.getByLabel('Email', { exact: true }).fill('not-an-email');
      await page.getByLabel('Mobile number', { exact: true }).fill('12');
      await page.getByRole('button', { name: 'Continue to review' }).click();
      await page.waitForLoadState('load');
      const url = new URL(page.url());
      return url.pathname + url.search;
    },
  },
  {
    id: 'checkout-review',
    route: '/checkout/{session}',
    variants: ALL,
    setup: (page, variant) => review(page, variant, LOUNGE),
  },
  {
    id: 'checkout-review-long',
    route: '/checkout/{session}',
    variants: ['out'],
    setup: async (page) => {
      await add(page, LONG, 2);
      return review(page, 'out', SHELF);
    },
  },
  {
    id: 'checkout-assisted',
    route: '/checkout/{session}',
    variants: OUT_NOJS,
    setup: (page, variant) => review(page, variant, SOFA),
  },
  {
    id: 'checkout-placed',
    route: '/checkout/{session}/placed',
    variants: ['out', 'in'],
    setup: (page, variant) => placed(page, variant),
  },

  // Tracking.
  { id: 'track-order', route: '/track-order', variants: OUT_NOJS, path: '/track-order' },
  { id: 'track-order-found', route: '/track-order', variants: OUT_NOJS, setup: trackResult },
  {
    id: 'track-order-missing',
    route: '/track-order',
    variants: OUT_NOJS,
    path: '/track-order?problem=missing',
  },
  {
    id: 'shipment-empty',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment',
  },
  {
    id: 'shipment-on-its-way',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=FX000118IN',
  },
  {
    id: 'shipment-delivered',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=FX000123IN',
  },
  {
    id: 'shipment-invalid',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=ab',
  },
  {
    id: 'shipment-unknown',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=NOSUCHAWB1',
  },
  {
    id: 'shipment-limited',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=RATELIMITED',
  },
  {
    id: 'shipment-failed',
    route: '/track-order/shipment',
    variants: OUT_NOJS,
    path: '/track-order/shipment?awb=UNAVAILABLE',
  },

  // Sign-in.
  { id: 'login', route: '/account/login', variants: OUT_NOJS, path: '/account/login' },
  {
    id: 'login-problem',
    route: '/account/login',
    variants: OUT_NOJS,
    path: '/account/login?problem=credentials',
  },
  { id: 'register', route: '/account/register', variants: OUT_NOJS, path: '/account/register' },
  { id: 'otp', route: '/account/otp', variants: OUT_NOJS, path: '/account/otp' },
  {
    id: 'forgot-password',
    route: '/account/forgot-password',
    variants: OUT_NOJS,
    path: '/account/forgot-password',
  },
  {
    id: 'reset-password',
    route: '/account/reset-password',
    variants: OUT_NOJS,
    path: '/account/reset-password',
  },
  { id: 'account-closed', route: '/account/closed', variants: OUT_NOJS, path: '/account/closed' },

  // The account (signed in).
  {
    id: 'account-home',
    route: '/account',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account',
  },
  {
    id: 'account-profile',
    route: '/account/profile',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account/profile',
  },
  {
    id: 'account-addresses',
    route: '/account/addresses',
    variants: ['in', 'nojs'],
    signedIn: true,
    setup: async (page) => {
      await addAddressByApi(page);
      return '/account/addresses';
    },
  },
  {
    id: 'account-address-new',
    route: '/account/addresses/new',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account/addresses/new',
  },
  {
    id: 'account-address-edit',
    route: '/account/addresses/{id}',
    variants: ['in', 'nojs'],
    signedIn: true,
    setup: async (page) => `/account/addresses/${await addAddressByApi(page)}`,
  },
  {
    id: 'account-orders',
    route: '/account/orders',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account/orders',
  },
  {
    id: 'account-order-delivered',
    route: '/account/orders/{number}',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: order(FIXTURE_ORDER),
  },
  {
    id: 'account-order-confirmed',
    route: '/account/orders/{number}',
    variants: ['in', 'nojs'],
    signedIn: true,
    setup: async (page) => order(await addOrder(page.request, ASHA.email, 'CONFIRMED')),
  },
  {
    id: 'account-order-cancel',
    route: '/account/orders/{number}/cancel',
    variants: ['in', 'nojs'],
    signedIn: true,
    setup: async (page) => `${order(await addOrder(page.request, ASHA.email, 'CONFIRMED'))}/cancel`,
  },
  {
    id: 'account-security',
    route: '/account/security',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account/security',
  },
  {
    id: 'account-security-close',
    route: '/account/security/close',
    variants: ['in', 'nojs'],
    signedIn: true,
    path: '/account/security/close',
  },
];
