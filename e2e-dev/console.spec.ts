import { randomUUID } from 'node:crypto';

import { request, type Page } from '@playwright/test';

import { expect, test } from '../e2e/support/guard';

const PAGES = [
  '/',
  '/_cw/design',
  '/_cw/proof',
  '/no-such-page',
  // Prompt 05: a landing, a filtered landing, the full listing and the collections.
  '/sofas',
  '/sofas?inStockOnly=true&sort=PRICE_ASC',
  '/products?page=2',
  '/collections',
  '/collections/best-sellers',
  // Prompt 07: the content pages (CMS pages and a help article are picked from the API below).
  '/faq',
  '/faq?q=delivery',
  '/help',
  '/stores',
  // Prompt 09: the cart and the wishlist without a session (no call), an unknown shared list.
  '/cart',
  '/wishlist',
  '/wishlist/shared/no-such-list-e2e-dev',
];

const API_ORIGIN = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';

/**
 * The media resolver's dev hint when an uploaded image is cropped to its slot's ratio (it still
 * renders): guidance about local data (a QA store photo at 1.6 in the 3:2 store frame), not a
 * code fault. Its other hint (no usable rendition at all) still fails the test.
 */
const MEDIA_HINT = /no rendition matches the [\d.]+ frame; cropping the [\d.]+ image to it/;

/** Loads a page, scrolls it so lazy images load, and leaves time for hydration to report. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 80));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
}

/** A product with options and a customisable one, from the API (whatever the local data is). */
async function productSlugs(page: Page): Promise<string[]> {
  const response = await page.request.get('/api/v1/catalog/products?limit=100');
  const items = (
    (await response.json()) as {
      data: { items: Array<{ slug: string; variantCount: number; allowCustomization: boolean }> };
    }
  ).data.items;
  const withOptions = items.find((item) => item.variantCount > 1);
  const customisable = items.find((item) => item.allowCustomization);
  if (!withOptions || !customisable) {
    throw new Error('No live product with options, or none customisable, in the local data.');
  }
  return [...new Set([withOptions.slug, customisable.slug])];
}

/** Two live CMS pages (from the sitemap), a featured help article and an offered lead form. */
async function contentPaths(page: Page): Promise<string[]> {
  const xml = await (await page.request.get('/sitemap-pages.xml')).text();
  const pages = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => new URL(match[1] ?? '/').pathname)
    .filter((path) => path !== '/')
    .slice(0, 2);
  const help = (
    (await (await page.request.get('/api/v1/content/help')).json()) as {
      data: { featured: Array<{ slug: string }> };
    }
  ).data.featured[0];
  const menu = (
    (await (await page.request.get('/api/v1/navigation/MAIN')).json()) as {
      data: { items: Array<{ leadFormKey: string | null }> };
    }
  ).data.items.find((item) => item.leadFormKey);
  if (pages.length === 0 || !help || !menu?.leadFormKey) {
    throw new Error('No live CMS page, featured help article or offered lead form locally.');
  }
  return [...pages, `/help/articles/${help.slug}`, `/enquiry/${menu.leadFormKey}`];
}

/** A word from a live product's name that the suggestions answer (D32: whatever the data is). */
async function searchWord(page: Page): Promise<string> {
  const response = await page.request.get('/api/v1/catalog/products?limit=20');
  const items = ((await response.json()) as { data: { items: Array<{ name: string }> } }).data
    .items;
  for (const word of items.flatMap((item) => item.name.toLowerCase().split(/[^\p{L}\p{N}]+/u))) {
    if (word.length < 4) continue;
    const suggest = await page.request.get(`/api/v1/search/suggest?q=${encodeURIComponent(word)}`);
    if (((await suggest.json()) as { data: unknown[] }).data.length > 0) return word;
  }
  throw new Error('No live product name that search suggests anything for, in the local data.');
}

/**
 * Prompt 09: a guest with one cart line and a shared wishlist of one piece, so the cart and the
 * wishlist render their islands on next dev. Seeded server to server: the local API refuses
 * writes from the dev origin (:3301 is not in its CORS allowlist), and a request without an
 * Origin is what the storefront's own server sends (D50). The browser gets the guest's
 * `cw_cart`. Returns the share token and a function that empties the cart and the list again.
 */
async function seedShopper(page: Page) {
  const api = await request.newContext({ baseURL: `${API_ORIGIN}/api/v1/` });
  const json = async <T>(response: Awaited<ReturnType<typeof api.get>>, what: string) => {
    expect(response.ok(), what).toBe(true);
    return ((await response.json()) as { data: T }).data;
  };
  const items = (
    await json<{ items: Array<{ id: string; slug: string; stockStatus: string }> }>(
      await api.get('catalog/products?limit=100'),
      'products',
    )
  ).items;
  const item = items.find((entry) => ['IN_STOCK', 'LOW_STOCK'].includes(entry.stockStatus));
  if (!item) throw new Error('No live product in stock (to add), in the local data.');
  await json(
    await api.post('cart/items', {
      headers: { 'idempotency-key': randomUUID() },
      data: { slug: item.slug, qty: 1 },
    }),
    'add to cart',
  );
  const list = (await json<Array<{ id: string }>>(await api.get('wishlists'), 'wishlists'))[0];
  if (!list) throw new Error('The API returned no wishlist for the guest.');
  await json(
    await api.post(`wishlists/${list.id}/items`, { data: { productId: item.id } }),
    'save to the wishlist',
  );
  const token = (
    await json<{ shareToken: string }>(await api.post(`wishlists/${list.id}/share`), 'share')
  ).shareToken;
  const cookie = (await api.storageState()).cookies.find((entry) => entry.name === 'cw_cart');
  if (!cookie) throw new Error('The API set no cw_cart cookie.');
  await page
    .context()
    .addCookies([
      { name: 'cw_cart', value: cookie.value, url: 'http://localhost:3301', httpOnly: true },
    ]);
  const clean = async () => {
    expect((await api.delete(`wishlists/${list.id}/share`)).ok(), 'stop sharing').toBe(true);
    const lists = await json<Array<{ id: string; items: Array<{ id: string }> }>>(
      await api.get('wishlists'),
      'wishlists',
    );
    for (const entry of lists.find((candidate) => candidate.id === list.id)?.items ?? []) {
      const removed = await api.delete(`wishlists/${list.id}/items/${entry.id}`);
      expect(removed.ok(), 'remove from the wishlist').toBe(true);
    }
    expect((await api.delete('cart')).ok(), 'empty the cart').toBe(true);
    await api.dispose();
  };
  return { token, clean };
}

/**
 * Prompt 10: a customer of this run's own, registered server to server (like `seedShopper`). Its
 * address is a unique, recognisable one; the account test closes it through the page (BC-29).
 */
async function registerCustomer(): Promise<{ email: string; password: string }> {
  const api = await request.newContext({ baseURL: `${API_ORIGIN}/api/v1/` });
  const email = `e2e-dev-${randomUUID().slice(0, 12)}@example.com`;
  const password = `Dev-${randomUUID().slice(0, 12)}-Teak`;
  const response = await api.post('auth/register', {
    data: { name: 'Devika E2E', email, password },
  });
  expect(response.status(), 'register').toBe(201);
  await api.dispose();
  console.log(`e2e:dev customer: ${email}`);
  return { email, password };
}

test.describe('dev console (next dev, local stack)', () => {
  test('pages, the mega panel and the enquiry dialog log nothing', async ({ page, guard }) => {
    // next dev compiles each route on its first visit, and the trace of this walk (~100 MB) is
    // written inside the test's time: 180 s left no margin (2026-12-04).
    test.slow();
    guard.allow(/status of 404/);
    // The dev stack's origin (:3301) is not in the local backend's CORS allowlist (:3001 and
    // :3101 are), so the product view beacon and the recently viewed rail's batch read (both
    // POSTs) are refused there; e2e:real checks them on :3101.
    guard.allow(/status of 403/, /\/catalog\/products\/(batch|[^/]+\/view)$/);
    // next dev only: global-not-found preloads its own globals.css chunk while the page uses the
    // app's combined chunk (Turbopack); production 404s are checked clean in e2e-real (D27).
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    guard.allow(MEDIA_HINT);
    for (const path of PAGES) await visit(page, path);
    for (const path of await contentPaths(page)) await visit(page, path);

    // Prompt 08: search for a word from a live product's name (D32), zero results, the panel.
    const word = await searchWord(page);
    for (const path of [`/search?q=${encodeURIComponent(word)}`, '/search?q=zzqxv', '/search']) {
      await visit(page, path);
    }
    await page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first().click();
    await page.getByRole('combobox', { name: 'Search furniture' }).pressSequentially(word);
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeHidden();

    await visit(page, '/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    const trigger = nav.locator('button[aria-expanded]').first();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await nav.locator(':scope > ul > li > button[aria-haspopup="dialog"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    // Prompt 09: the cart, the wishlist, its shared view and the mini cart, with content.
    const shopper = await seedShopper(page);
    try {
      await visit(page, '/cart');
      await expect(page.locator('[data-cart-line]')).toHaveCount(1);
      await visit(page, '/wishlist');
      await expect(page.locator('[data-wishlist-item]')).toHaveCount(1);
      await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
      await visit(page, `/wishlist/shared/${shopper.token}`);
      await expect(page.locator('[data-product-card]')).toHaveCount(1);
      await expect(
        page.locator('a[data-search-trigger][aria-haspopup="dialog"]').first(),
      ).toBeVisible();
      await page.locator('a[data-counter="cart"]').first().click();
      await expect(page.getByRole('dialog', { name: /Your cart/ })).toBeVisible();
      await page.keyboard.press('Escape');
    } finally {
      await shopper.clean();
    }

    // Prompt 06: product pages (picked from the API, D32), a variant change and the lightbox.
    for (const slug of await productSlugs(page)) {
      await visit(page, `/products/${slug}`);
      const option = page.locator('[role="radio"][aria-checked="false"]:not([aria-disabled])');
      if ((await option.count()) > 0) {
        await option.first().click();
        await expect(page).toHaveURL(/variant=/);
      }
      const photo = page.getByRole('button', { name: /^Open photo 1 of/ });
      if ((await photo.count()) > 0) {
        await photo.click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
      }
    }
  });

  /**
   * Prompt 10, a test of its own (next dev compiles each account route on its first visit): the
   * sign-in pages signed out, then a customer of the test's own through the account and out again.
   * 12B: back in, and the account closed through its page (BC-29), so nothing is left behind.
   */
  test('the sign-in and account pages log nothing', async ({ page, guard }) => {
    guard.allow(MEDIA_HINT);
    for (const path of ['/account/login', '/account/register', '/account/forgot-password']) {
      await visit(page, path);
    }
    await visit(page, '/account');
    await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount$/);
    const customer = await registerCustomer();
    const signIn = async () => {
      await page.getByLabel('Email or mobile number').fill(customer.email);
      await page.getByLabel('Password', { exact: true }).fill(customer.password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    };
    await signIn();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Devika');
    for (const path of [
      '/account/profile',
      '/account/addresses',
      '/account/addresses/new',
      '/account/security',
      '/account/orders',
    ]) {
      await visit(page, path);
    }
    // The browser's own sign-out is refused from this origin (not in the API's CORS list), so
    // the form signs out through the storefront's handler instead.
    guard.allow(/status of 403/, /\/auth\/logout$/);
    await page
      .locator('nav[aria-label="Your account"]')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/$/);

    await visit(page, '/account/login?next=%2Faccount%2Fsecurity%2Fclose');
    await signIn();
    await page.waitForURL((url) => url.pathname === '/account/security/close');
    await visit(page, '/account/security/close');
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').fill('CLOSE MY ACCOUNT');
    await page.getByLabel('Your password', { exact: true }).fill(customer.password);
    await page.getByRole('button', { name: 'Close my account' }).click();
    await page.waitForURL((url) => url.pathname === '/account/closed');
    await visit(page, '/account/closed');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
    console.log(`e2e:dev customer closed through the page (BC-29): ${customer.email}`);
  });

  /**
   * Prompt 11, a test of its own (next dev compiles each checkout route on its first visit): a
   * guest of the run's own fills the details and reaches the review, then stops (nothing is placed
   * on next dev), and tracking answers a miss.
   */
  test('the checkout pages and tracking log nothing', async ({ page, guard }) => {
    guard.allow(MEDIA_HINT);
    // The browser's own tracking call is refused from this origin (not in the API's CORS list);
    // e2e:real reaches it on :3101.
    guard.allow(/status of 403/, /\/orders\/track$/);
    const shopper = await seedShopper(page);
    try {
      await visit(page, '/checkout');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Checkout');
      await page.getByLabel('Email', { exact: true }).fill('devika@example.com');
      await page.getByLabel('Mobile number', { exact: true }).fill('9812345678');
      const address = page.locator('section[aria-labelledby="delivery-title"]');
      await address.getByLabel('Full name').fill('Devika E2E');
      await address.getByLabel('Pincode').fill('560001');
      await address.getByLabel('House, flat, building and street').fill('E2E House, 1 Dev Road');
      await address.getByLabel('City').fill('Bengaluru');
      await address.getByLabel('State').selectOption('KA');
      await page.getByRole('button', { name: 'Continue to review' }).click();
      await page.waitForURL(/\/checkout\/[A-Za-z0-9_-]+$/);
      await visit(page, new URL(page.url()).pathname);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Review your order');
    } finally {
      await shopper.clean();
    }
    await visit(page, '/track-order');
    await page.getByLabel('Order number').fill('CW/2026-27/999999');
    await page.getByLabel('Email or mobile number').fill('devika@example.com');
    await page.getByRole('button', { name: 'Track order' }).click();
    await expect(page.locator('#track-problem')).toBeVisible();
  });

  test('@mobile pages, the drawer and the enquiry dialog log nothing', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    // The dev stack's origin (:3301) is not in the local backend's CORS allowlist (:3001 and
    // :3101 are), so the product view beacon and the recently viewed rail's batch read (both
    // POSTs) are refused there; e2e:real checks them on :3101.
    guard.allow(/status of 403/, /\/catalog\/products\/(batch|[^/]+\/view)$/);
    guard.allow(/src_app_globals_[a-z0-9]+\.css was preloaded using link preload but not used/);
    guard.allow(MEDIA_HINT);
    for (const path of PAGES) await visit(page, path);
    for (const slug of await productSlugs(page)) await visit(page, `/products/${slug}`);
    for (const path of await contentPaths(page)) await visit(page, path);

    await visit(page, '/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // An enquiry call in the page: the fallback home's button, or a CMS lead-form link (Prompt 07).
    await page.locator('main [aria-haspopup="dialog"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
