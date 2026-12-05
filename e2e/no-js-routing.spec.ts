import type { APIRequestContext, Page } from '@playwright/test';

import { FIXTURE_ORDER, createCustomer, steerAccount, type Credentials } from './support/account';
import { expect, test } from './support/guard';

/**
 * Prompt 12A A1 (D65): every way a page sends the shopper elsewhere, or says something is not
 * there, works without JavaScript. The proxy answers with a real status or `Location`; a page that
 * only learns it from the API says so itself, with a 0-second refresh and a visible link. Never
 * Next's error document (`__next_error__`), which is blank without JavaScript.
 */
test.use({ javaScriptEnabled: false });

const escapeHtml = (value: string) => value.replaceAll('&', '&amp;');
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Signs this page's browser in through the API (the cookies land on the storefront's origin). */
async function signInByApi(page: Page, who: Credentials) {
  const response = await page.request.post('/api/v1/auth/login', {
    data: { identifier: who.email, password: who.password },
  });
  expect(response.ok(), 'sign in').toBe(true);
}

async function blockedShopper(page: Page, request: APIRequestContext) {
  const who = await createCustomer(request);
  await signInByApi(page, who);
  await steerAccount(request, { email: who.email, block: true });
}

/**
 * The page answers 200 with a 0-second refresh to `target` and a visible link to it (checked with
 * the refresh taken out), then the browser, without JavaScript, follows it.
 */
async function expectRefresh(page: Page, path: string, target: string, link: string) {
  const response = await page.request.get(path, { maxRedirects: 0 });
  expect(response.status(), path).toBe(200);
  const html = await response.text();
  expect(html, path).not.toContain('__next_error__');
  expect(html, path).toMatch(
    new RegExp(`<meta http-equiv="refresh" content="0;url=${escapeRegExp(escapeHtml(target))}"`),
  );
  await page.route(
    (url) => url.pathname === path.split('?')[0],
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: html.replace(/<meta http-equiv="refresh"[^>]*>/, ''),
      }),
  );
  await page.goto(path);
  await expect(page.getByRole('link', { name: link, exact: true })).toHaveAttribute('href', target);
  await expect(page.getByRole('link', { name: link, exact: true })).toBeVisible();
  await page.unrouteAll();
  await page.goto(path);
  await expect(page).toHaveURL(new RegExp(`${escapeRegExp(target)}$`));
}

test.describe('the proxy decides from the path and cookies: real statuses', () => {
  test('state: the account and checkout without cookies are 307s', async ({ request }) => {
    const account = await request.get('/account/orders', { maxRedirects: 0 });
    expect(account.status()).toBe(307);
    expect(account.headers()['location']).toBe('/account/login?next=%2Faccount%2Forders');
    const checkout = await request.get('/checkout', { maxRedirects: 0 });
    expect(checkout.status()).toBe(307);
    expect(checkout.headers()['location']).toBe('/cart');
  });

  test('a malformed address id or order number is a real 404, signed in or not', async ({
    page,
    request,
    guard,
  }) => {
    guard.allow(/status of 404/);
    await signInByApi(page, await createCustomer(request));
    for (const path of ['/account/addresses/bad!id', '/account/orders/ab']) {
      expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(
        'We couldn’t find that page',
      );
    }
  });

  test('public addresses that do not exist are real 404s with the branded page', async ({
    page,
    request,
    guard,
  }) => {
    guard.allow(/status of 404/);
    for (const path of [
      '/products/no-such-piece',
      '/no-such-category',
      '/collections/no-such-collection',
      '/help/no-such-topic',
      '/help/articles/no-such-article',
      '/enquiry/no-such-form',
      '/wishlist/shared/AAAAAAAAAAAAAAAAAAAA',
      '/desktop/cart',
    ]) {
      expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
    const response = await page.goto('/products/no-such-piece');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('We couldn’t find that page');
    await expect(page.getByRole('searchbox').first()).toBeVisible();
  });

  test('permanent: /c/{slug} and the internal page route are 301s to the canonical address', async ({
    request,
  }) => {
    const category = await request.get('/c/fixture-sofas', { maxRedirects: 0 });
    expect(category.status()).toBe(301);
    expect(new URL(category.headers()['location'] ?? '', 'http://x').pathname).toBe(
      '/fixture-sofas',
    );
    const page = await request.get('/pages/about-us', { maxRedirects: 0 });
    expect(page.status()).toBe(301);
    expect(new URL(page.headers()['location'] ?? '', 'http://x').pathname).toBe('/about-us');
  });
});

test.describe('the API decides: the page says so and refreshes', () => {
  test('a session that ended (cookies, but no customer) goes to sign in with the page as next', async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: 'cw_cus_at', value: 'not-a-live-token', url: 'http://localhost:3201' },
    ]);
    await expectRefresh(page, '/account', '/account/login?next=%2Faccount', 'Sign in');
    const order = `/account/orders/${encodeURIComponent(FIXTURE_ORDER)}`;
    await expectRefresh(page, order, `/account/login?next=${encodeURIComponent(order)}`, 'Sign in');
  });

  test('a blocked account: the account, the cart, the wishlist and checkout go to sign in with the reason', async ({
    page,
    request,
  }) => {
    test.slow(); // four pages, each fetched, shown without the refresh, then followed
    await blockedShopper(page, request);
    for (const path of ['/account', '/cart', '/wishlist', '/checkout']) {
      await expectRefresh(
        page,
        path,
        `/account/login?next=${encodeURIComponent(path)}&problem=disabled`,
        'Sign in',
      );
    }
    await expect(page.getByText('This account can’t be used to sign in.')).toBeVisible();
  });
});

test.describe('a personal record that is gone: said on the page (D57 (a))', () => {
  test('an unknown order and an unknown address, each with the way back', async ({
    page,
    request,
  }) => {
    await signInByApi(page, await createCustomer(request));
    for (const [path, heading, link, href] of [
      [
        '/account/orders/CW%2F2026-27%2F999999',
        'We can’t find that order',
        'See your orders',
        '/account/orders',
      ],
      [
        '/account/addresses/addr-nope',
        'We can’t find that address',
        'Your addresses',
        '/account/addresses',
      ],
    ] as const) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      expect(await response?.text(), path).not.toContain('__next_error__');
      expect(response?.headers()['cache-control'], path).toContain('no-store');
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      await expect(page.getByRole('link', { name: link, exact: true })).toHaveAttribute(
        'href',
        href,
      );
    }
  });
});

test('a server action answers with a real 303: tracking without JavaScript', async ({ page }) => {
  await page.goto('/track-order');
  await page.getByLabel('Order number').fill('CW/2026-27/000999');
  await page.getByLabel(/Email or mobile/).fill('nobody@example.com');
  const [post] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'POST'),
    page.getByRole('button', { name: 'Track order', exact: true }).click(),
  ]);
  expect(post.status()).toBe(303);
  expect(post.headers()['location']).toBe('/track-order?problem=missing');
  await expect(page).toHaveURL(/\/track-order\?problem=missing$/);
});
