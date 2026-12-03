import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

import type { PincodeLookupDto } from '../src/contracts/shared/types/cart';
import { expect, test } from '../e2e/support/guard';

/**
 * Prompt 10 B8 on the real local stack (production build on :3101 against the local API). Each
 * test registers a customer of its own through the API (a unique address, `e2e-real-…`); the API
 * has no self-delete (BC-29), so these accounts stay and the REPORT lists them. The seed's
 * blocked customer proves the sign-in refusal without its password (the API refuses a blocked
 * account before it checks one, fact 3).
 */
const SITE = 'http://localhost:3101';

async function registerCustomer(request: APIRequestContext) {
  const email = `e2e-real-${randomUUID().slice(0, 12)}@example.com`;
  const password = `Real-${randomUUID().slice(0, 12)}-Sal`;
  const response = await request.post(`${SITE}/api/v1/auth/register`, {
    data: { name: 'Rohan E2E', email, password },
  });
  expect(response.status(), 'register').toBe(201);
  console.log(`e2e:real customer left behind (no self-delete, BC-29): ${email}`);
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
});
