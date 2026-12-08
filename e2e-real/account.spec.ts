import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

import type { CartDto, PincodeLookupDto } from '../src/contracts/shared/types/cart';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 10 B8 on the real local stack (production build on :3101 against the local API). Each
 * test registers a customer of its own through the API (a unique address, `e2e-real-…`); the
 * REPORT lists the ones left behind, and the BC-29 test closes its own through the page. The
 * seed's blocked customer proves the sign-in refusal without its password (the API refuses a
 * blocked account before it checks one, fact 3).
 */
const SITE = 'http://localhost:3101';

async function registerCustomer(request: APIRequestContext) {
  const email = `e2e-real-${randomUUID().slice(0, 12)}@example.com`;
  const password = `Real-${randomUUID().slice(0, 12)}-Sal`;
  const response = await request.post(`${SITE}/api/v1/auth/register`, {
    data: { name: 'Rohan E2E', email, password },
  });
  expect(response.status(), 'register').toBe(201);
  console.log(`e2e:real customer left behind: ${email}`);
  return { email, password };
}

async function signIn(page: Page, who: { email: string; password: string }, next = '/account') {
  await page.goto(`/account/login?${new URLSearchParams({ next }).toString()}`);
  await page.getByLabel('Email or mobile number').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/account/login');
}

const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map((violation) => violation.id);

test.describe('sign-in and the account (real stack)', () => {
  test('signed out, /account is a 307 to the login; the sign-in pages are noindex and never public', async ({
    page,
  }) => {
    const response = await page.request.get('/account', { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/account/login?next=%2Faccount');
    const login = await page.request.get('/account/login');
    expect(login.status()).toBe(200);
    expect(login.headers()['cache-control'] ?? '').not.toMatch(/public|s-maxage/);
    await page.goto('/account/login');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
    expect(await axe(page)).toEqual([]);
    // Mail and OTP are `log` on the local stack: no reset form, no code sign-in (RULES §3.5).
    await expect(
      page.getByRole('link', { name: 'Sign in with a one-time code instead' }),
    ).toHaveCount(0);
    await page.goto('/account/forgot-password');
    await expect(page.locator('[data-contact-us]')).toBeVisible();
    expect((await page.request.get('/account/otp')).status()).toBe(404);
  });

  test('a taken email at sign-up is marked from the API’s own field; emails hold 191 characters (c2ec7b5, 2a470a8)', async ({
    page,
    request,
  }) => {
    const shopper = await registerCustomer(request);
    await page.goto('/account/register');
    const email = page.getByLabel('Email', { exact: true });
    await expect(email).toHaveAttribute('maxlength', '191');
    await page.getByLabel('Full name', { exact: true }).fill('Rohan Again');
    await email.fill(shopper.email);
    await page
      .getByLabel('Password', { exact: true })
      .fill(`Real-${randomUUID().slice(0, 12)}-Sal`);
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page.locator('#register-problem')).toHaveText(
      'We couldn’t create an account with those details. If you already have one, please sign in instead.',
    );
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    // The real API's 409 names the field; the page marks it (one `details.field`, A5).
    const refused = await request.post(`${SITE}/api/v1/auth/register`, {
      data: { name: 'Rohan Again', email: shopper.email, password: shopper.password },
    });
    expect(refused.status()).toBe(409);
    expect(
      ((await refused.json()) as { error: { details: { field?: string } | null } }).error.details
        ?.field,
    ).toBe('email');
  });

  test('a customer of its own: sign in, profile, an address with the API’s autofill, the trap, sign out', async ({
    page,
    context,
    request,
  }) => {
    const customer = await registerCustomer(request);
    await signIn(page, customer);
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Rohan');
    await expect(page.locator('[data-recent-orders]')).toContainText(
      'You haven’t placed an order yet.',
    );
    expect(await axe(page)).toEqual([]);

    await page.goto('/account/profile');
    await page.getByLabel('Full name').fill('Rohan Mehra');
    await page.getByRole('button', { name: 'Save my details' }).click();
    await expect(page.locator('[data-page-notice]')).toHaveText('Your details are saved.');
    const me = (await (await page.request.get('/api/v1/auth/me')).json()) as {
      data: { customer: { name: string } };
    };
    expect(me.data.customer.name).toBe('Rohan Mehra');
    // A-001 (12B-1): a new email needs a code sent to it; codes are off here, so it is said.
    await page
      .getByLabel('Email', { exact: true })
      .fill(`e2e-real-new-${randomUUID().slice(0, 10)}@example.com`);
    await page.getByRole('button', { name: 'Save my details' }).click();
    await expect(page.locator('#profile-problem')).toHaveText(
      'Changing your email or mobile number isn’t available online right now. Please contact us and we’ll help.',
    );
    await expect(page.locator('[data-contact-step]')).toHaveCount(0);

    const lookup = (
      (await (await page.request.get('/api/v1/addresses/pincode/560001')).json()) as {
        data: PincodeLookupDto;
      }
    ).data;
    await page.goto('/account/addresses/new');
    await page.getByLabel('Full name', { exact: true }).fill('Rohan Mehra');
    await page.getByLabel('Mobile number', { exact: true }).fill('9812345678');
    await page.getByLabel('Pincode', { exact: true }).fill('560001');
    if (lookup.city)
      await expect(page.getByLabel('City', { exact: true })).toHaveValue(lookup.city);
    else await page.getByLabel('City', { exact: true }).fill('Bengaluru');
    if (lookup.stateCode) {
      await expect(page.getByLabel('State', { exact: true })).toHaveValue(lookup.stateCode);
    } else {
      await page.getByLabel('State', { exact: true }).selectOption('KA');
    }
    await page.getByLabel('House, flat, building and street').fill('E2E House, 1 Test Road');
    await page.getByRole('button', { name: 'Add this address' }).click();
    await expect(page.locator('[data-page-notice]')).toHaveText('Address added.');
    const addresses = (await (await page.request.get('/api/v1/me/addresses')).json()) as {
      data: Array<{ id: string; line1: string; isDefaultShipping: boolean }>;
    };
    expect(addresses.data.map((address) => address.line1)).toEqual(['E2E House, 1 Test Road']);
    expect(await axe(page)).toEqual([]);
    await page
      .locator('[data-address]')
      .getByRole('button', { name: /^Remove/ })
      .click();
    await expect(page.locator('[data-page-notice]')).toHaveText('Address removed.');
    await expect(page.locator('[data-address]')).toHaveCount(0);

    await page.goto('/account/security');
    await page.getByLabel('Current password').fill('not-my-password-1');
    await page.getByLabel('New password').fill(`${customer.password}-2`);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.locator('#password-problem')).toHaveText(
      'Your current password isn’t right. Please try again.',
    );
    await expect(page.getByLabel('Current password')).toBeFocused();

    // The silent-guest trap: no access cookie, the refresh cookie still there.
    await context.clearCookies({ name: 'cw_cus_at' });
    const first = await page.goto('/account/orders');
    expect(await first?.text()).toContain('Signing you in…');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Orders');
    await expect(page.getByText('You haven’t placed an order yet.')).toBeVisible();

    await page
      .locator('nav[aria-label="Your account"]')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/$/);
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
    expect((await page.request.get('/account', { maxRedirects: 0 })).status()).toBe(307);
  });

  test('a guest cart merges on sign-in, said once on /cart from the sign-in’s own report (BC-26)', async ({
    page,
    request,
  }) => {
    const customer = await registerCustomer(request);
    const listed = await page.request.get('/api/v1/catalog/products?limit=100');
    expect(listed.ok()).toBe(true);
    const product = (
      (await listed.json()) as { data: { items: Array<{ slug: string; stockStatus: string }> } }
    ).data.items.find((item) => item.stockStatus === 'IN_STOCK');
    if (!product) throw new Error('No live product in stock.');
    const added = await page.request.post('/api/v1/cart/items', {
      headers: { 'idempotency-key': randomUUID() },
      data: { slug: product.slug, qty: 1 },
    });
    expect(added.status()).toBe(201);
    try {
      await signIn(page, customer, '/cart');
      await expect(page.locator('[data-cart-notice]')).toHaveText(
        'Welcome back. You’re signed in. We added the pieces from your earlier visit to your cart.',
      );
      await expect(page).toHaveURL(/\/cart$/);
      await expect(page.locator('[data-cart-line]')).toHaveCount(1);
      await expect(page.locator('a[data-counter="cart"] [data-count]')).toHaveText('1');
      expect((await page.context().cookies()).some((entry) => entry.name === 'cw_cart')).toBe(
        false,
      );
      const cart = (await (await page.request.get('/api/v1/cart')).json()) as { data: CartDto };
      expect(cart.data.lines.map((line) => line.productSlug)).toEqual([product.slug]);
      await page.reload();
      await expect(page.getByText('We added the pieces from your earlier visit')).toHaveCount(0);
    } finally {
      // The customer stays (BC-29); its cart is emptied. A customer's write echoes the CSRF cookie.
      const csrf = (await page.context().cookies()).find((entry) => entry.name === 'cw_cus_csrf');
      const emptied = await page.request.delete('/api/v1/cart', {
        headers: csrf ? { 'x-csrf-token': csrf.value } : {},
      });
      expect(emptied.ok(), 'empty the cart').toBe(true);
    }
  });

  test('the seed’s blocked customer is told the account can’t be used, and nothing else', async ({
    page,
  }) => {
    await page.goto('/account/login');
    await page.getByLabel('Email or mobile number').fill('blocked.user@example.com');
    await page.getByLabel('Password', { exact: true }).fill(`any-${randomUUID().slice(0, 8)}`);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.locator('#login-problem')).toHaveText(
      'This account can’t be used to sign in. Please contact us and we’ll help.',
    );
    await page
      .getByLabel('Email or mobile number')
      .fill(`nobody-${randomUUID().slice(0, 8)}@example.com`);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page.locator('#login-problem')).toHaveText(
      'That email and password don’t match. Please try again.',
    );
  });

  test('where you’re signed in, by device; then the account closed with its password (BC-27, BC-29)', async ({
    page,
    request,
    browser,
  }) => {
    const customer = await registerCustomer(request);
    // A phone signs in through the storefront's form: the API records the phone's browser.
    const phone = await browser.newContext({
      userAgent:
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    });
    await signIn(await phone.newPage(), customer);
    await signIn(page, customer, '/account/security');
    const sessions = page.locator('[data-sessions]');
    const here = sessions.locator('[data-session="current"]');
    await expect(here).toContainText('Edge on Windows');
    await expect(here).toContainText('This device');
    await expect(here).toContainText(/Signed in \d{1,2} [A-Z][a-z]{2} \d{4}/);
    expect(await axe(page)).toEqual([]);
    await sessions.getByRole('button', { name: 'Sign out Chrome on Android' }).click();
    await expect(page.locator('[data-page-notice]')).toHaveText('That device is signed out.');
    await expect(sessions.getByText('Chrome on Android')).toHaveCount(0);
    // The registration's own session is the last other one.
    await sessions.getByRole('button', { name: 'Sign out everywhere else' }).click();
    await expect(page.locator('[data-page-notice]')).toHaveText(
      'You’re signed out on your other devices.',
    );
    await expect(sessions.locator('[data-session="other"]')).toHaveCount(0);
    await phone.close();

    // BC-29: codes are off here, so the password is the only way, and the page offers no other.
    await page
      .locator('[data-close-section]')
      .getByRole('link', { name: 'Close my account' })
      .click();
    await expect(page).toHaveURL(/\/account\/security\/close$/);
    await expect(page.locator('[data-close-code]')).toHaveCount(0);
    expect(await axe(page)).toEqual([]);
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').fill('close my account');
    await page.getByLabel('Your password', { exact: true }).fill('not-the-password-1');
    await page.getByRole('button', { name: 'Close my account' }).click();
    await expect(page.locator('#close-problem')).toHaveText(
      'Your current password isn’t right. Please try again.',
    );
    await page.getByLabel('Your password', { exact: true }).fill(customer.password);
    await page.getByRole('button', { name: 'Close my account' }).click();
    await page.waitForURL((url) => url.pathname === '/account/closed');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
    expect(await axe(page)).toEqual([]);
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
    const again = await request.post(`${SITE}/api/v1/auth/login`, {
      data: { identifier: customer.email, password: customer.password },
    });
    expect(again.status()).toBe(401);
    console.log(`e2e:real customer closed through the page (BC-29): ${customer.email}`);
  });
});
