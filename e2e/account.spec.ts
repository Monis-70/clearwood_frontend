import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';

import type { Page } from '@playwright/test';

import {
  ASHA,
  FIXTURE_ORDER,
  NEW_PASSWORD,
  addAddressByApi,
  addOrder,
  cookie,
  createCustomer,
  outbox,
  signIn,
  signInByApi,
  signInByCodeApi,
  steerAccount,
} from './support/account';
import { LOUNGE, SOFA, add, save } from './support/cart';
import { FAKE_API, axe } from './support/cms';
import { expect, expectNoHorizontalOverflow, test } from './support/guard';

/**
 * Prompt 10 (sign-in and the account) on the fake API (e2e/fake-api/account.ts): every §1 row of
 * docs/prompts/10-auth-account.md. Tests that change a customer make their own (`createCustomer`);
 * Asha (the fixture customer with orders) is only read, so parallel workers never meet.
 */

const problem = (page: Page, form: string) => page.locator(`#${form}-problem`);
const notice = (page: Page) => page.locator('[data-page-notice]');
/** BC-27: a second device's browser. */
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

test.describe('sign-in and the account without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('signed out, /account redirects to the login with itself as next', async ({ page }) => {
    const response = await page.request.get('/account', { maxRedirects: 0 });
    expect(response.status()).toBe(307);
    expect(response.headers()['location']).toBe('/account/login?next=%2Faccount');
    await page.goto('/account/orders');
    await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount%2Forders$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );
  });

  test('a failed sign-in says one thing for any account; the password never reaches the address', async ({
    page,
  }) => {
    const said = 'That email and password don’t match. Please try again.';
    for (const identifier of [ASHA.email, 'nobody@example.com']) {
      await page.goto('/account/login?next=%2Fwishlist');
      await page.getByLabel('Email or mobile number', { exact: true }).fill(identifier);
      await page.getByLabel('Password', { exact: true }).fill('not-the-password-9');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(page).toHaveURL(/\/account\/login\?problem=credentials&next=%2Fwishlist$/);
      await expect(problem(page, 'login')).toHaveText(said);
      expect(page.url()).not.toContain('not-the-password');
    }
    const cases = [
      ['blocked@example.com', 'This account can’t be used to sign in.'],
      ['locked@example.com', 'Too many tries.'],
      ['ratelimited@example.com', 'That was a lot of tries in a minute.'],
    ] as const;
    for (const [identifier, words] of cases) {
      await page.goto('/account/login');
      await page.getByLabel('Email or mobile number', { exact: true }).fill(identifier);
      await page.getByLabel('Password', { exact: true }).fill(ASHA.password);
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await expect(problem(page, 'login')).toContainText(words);
    }
  });

  test('sign in, the account home, sign out: every step is a form (PRG)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signIn(page, shopper, '/account/profile');
    await expect(page).toHaveURL(/\/account\/profile\?welcome=1$/);
    await expect(notice(page)).toHaveText('Welcome back. You’re signed in.');
    await page.getByLabel('Full name', { exact: true }).fill('Meera Krishnan');
    await page.getByRole('button', { name: 'Save my details' }).click();
    await expect(page).toHaveURL(/\/account\/profile\?done=profile$/);
    await expect(notice(page)).toHaveText('Your details are saved.');
    await page.goto('/account');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Meera');
    await page
      .locator('nav[aria-label="Your account"]')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/$/);
    expect(await cookie(page.context(), 'cw_cus_at')).toBeNull();
    const after = await page.request.get('/account', { maxRedirects: 0 });
    expect(after.status()).toBe(307);
  });

  test('register: an existing email in our words; a new one is signed in at once', async ({
    page,
  }) => {
    await page.goto('/account/register');
    await page.getByLabel('Full name', { exact: true }).fill('Asha Again');
    await page.getByLabel('Email', { exact: true }).fill(ASHA.email);
    await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Create an account' }).click();
    // c2ec7b5: the API names the field (the email), so the words stand beside it.
    await expect(page).toHaveURL(/\/account\/register\?problem=exists&field=email$/);
    await expect(problem(page, 'register')).toHaveText(
      'We couldn’t create an account with those details. If you already have one, please sign in instead.',
    );
    await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Full name', { exact: true }).fill('Kabir Shah');
    await page
      .getByLabel('Email', { exact: true })
      .fill(`e2e-${Date.now().toString(36)}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('password123');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/problem=password-weak&field=password$/);
    // The field to fix is marked, points at the message and has the keyboard.
    const password = page.getByLabel('Password', { exact: true });
    await expect(password).toHaveAttribute('aria-invalid', 'true');
    await expect(password).toHaveAttribute('aria-describedby', /register-problem/);
    await expect(password).toBeFocused();
    await page.getByLabel('Full name', { exact: true }).fill('Kabir Shah');
    await page
      .getByLabel('Email', { exact: true })
      .fill(`e2e-${Date.now().toString(36)}k@example.com`);
    await password.fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Create an account' }).click();
    await expect(page).toHaveURL(/\/account\?welcome=new$/);
    await expect(notice(page)).toHaveText('Welcome to ClearWood. Your account is ready.');
  });

  test('forgot and reset: one answer for any email; the emailed link sets a new password', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    for (const email of ['nobody@example.com', shopper.email]) {
      await page.goto('/account/forgot-password');
      await page.getByLabel('Email', { exact: true }).fill(email);
      await page.getByRole('button', { name: 'Send the link' }).click();
      await expect(page).toHaveURL(/\/account\/forgot-password\?done=reset-sent$/);
      await expect(notice(page)).toContainText('If an account uses that email');
    }
    const token = await outbox(request, shopper.email);
    await page.goto(`/account/reset-password?token=${token}`);
    await page.getByLabel('New password', { exact: true }).fill('Teak-Bench-Morning-7');
    await page.getByRole('button', { name: 'Save the new password' }).click();
    await expect(page).toHaveURL(/\/account\/login\?done=reset$/);
    await expect(notice(page)).toHaveText(
      'Your password is reset. Please sign in with the new one.',
    );
    await signIn(page, { email: shopper.email, password: 'Teak-Bench-Morning-7' });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Meera');
    await page.goto(`/account/reset-password?token=${token}`);
    await page.getByLabel('New password', { exact: true }).fill('Teak-Bench-Morning-8');
    await page.getByRole('button', { name: 'Save the new password' }).click();
    await expect(page).toHaveURL(/\/account\/forgot-password\?problem=reset-token$/);
  });

  test('a one-time code signs in when the OTP driver is live', async ({ page, request }) => {
    await page.goto('/account/login');
    await page.getByRole('link', { name: 'Sign in with a one-time code instead' }).click();
    await page.getByLabel('Email or mobile number', { exact: true }).fill(ASHA.email);
    await page.getByRole('button', { name: 'Send the code' }).click();
    await expect(page).toHaveURL(/\/account\/otp\?done=otp-sent&to=asha%40example\.com$/);
    await page.getByLabel('Code', { exact: true }).fill('000000');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(problem(page, 'otp')).toContainText('That code isn’t right or has expired.');
    await page.getByLabel('Code', { exact: true }).fill(await outbox(request, ASHA.email));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/account\?welcome=1$/);
  });

  test('addresses: add, edit, make default and remove without JavaScript', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signIn(page, shopper, '/account/addresses');
    await expect(page.getByText('You haven’t saved an address yet.')).toBeVisible();
    await page.getByRole('link', { name: 'Add an address' }).click();
    await page.getByLabel('Full name', { exact: true }).fill('Meera Iyer');
    await page.getByLabel('Mobile number', { exact: true }).fill('9812345678');
    await page.getByLabel('Pincode', { exact: true }).fill('560001');
    await page
      .getByLabel('House, flat, building and street', { exact: true })
      .fill('7 Lavelle Road');
    await page.getByLabel('City', { exact: true }).fill('Bengaluru');
    await page.getByLabel('State', { exact: true }).selectOption('KA');
    await page.getByRole('button', { name: 'Add this address' }).click();
    await expect(page).toHaveURL(/\/account\/addresses\?done=address-added$/);
    await expect(notice(page)).toHaveText('Address added.');
    const card = page.locator('[data-address]').first();
    await expect(card).toContainText('Bengaluru, Karnataka 560001');
    await expect(card).toContainText('Default delivery');
    await card.getByRole('link', { name: /Edit/ }).click();
    await page.getByLabel('Landmark').fill('Opposite the park');
    await page.getByRole('button', { name: 'Save this address' }).click();
    await expect(notice(page)).toHaveText('Address saved.');
    await expect(card).toContainText('Near Opposite the park');
    await card.getByRole('button', { name: /^Remove/ }).click();
    await expect(notice(page)).toHaveText('Address removed.');
    await expect(page.locator('[data-address]')).toHaveCount(0);
  });

  test('orders a page at a time: older and newer pages are plain links', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await steerAccount(request, { email: shopper.email, orders: 23 });
    await signIn(page, shopper, '/account/orders');
    const cards = page.locator('[data-orders] > li');
    const pages = page.locator('nav[aria-label="Order pages"]');
    await expect(cards).toHaveCount(20);
    await expect(cards.first().getByText(/History piece 1$/)).toBeVisible();
    await expect(pages).toContainText('Page 1 of 2');
    await expect(pages.getByRole('link', { name: 'Newer orders' })).toHaveCount(0);
    await pages.getByRole('link', { name: 'Older orders' }).click();
    await expect(page).toHaveURL(/\/account\/orders\?page=2$/);
    await expect(cards).toHaveCount(3);
    await expect(cards.first().getByText(/History piece 21$/)).toBeVisible();
    await expect(pages).toContainText('Page 2 of 2');
    await expect(pages.getByRole('link', { name: 'Older orders' })).toHaveCount(0);
    await pages.getByRole('link', { name: 'Newer orders' }).click();
    await expect(page).toHaveURL(/\/account\/orders$/);
    await expect(cards).toHaveCount(20);
    await page.goto('/account/orders?page=9');
    await expect(page.getByText('There are no older orders.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Your latest orders' })).toHaveAttribute(
      'href',
      '/account/orders',
    );
  });

  test('the silent-guest trap without JavaScript: "Sign in again", never a guest page', async ({
    page,
    context,
  }) => {
    await signIn(page);
    await context.clearCookies({ name: 'cw_cus_at' });
    for (const path of ['/account', '/cart', '/wishlist']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Please sign in again', {
        useInnerText: true,
      });
      await expect(page.getByRole('link', { name: 'Sign in again' })).toHaveAttribute(
        'href',
        `/account/login?next=${encodeURIComponent(path)}`,
      );
    }
  });

  test('a new email is saved only with the code sent to it (A-001)', async ({ page, request }) => {
    const shopper = await createCustomer(request);
    await signInByApi(page, shopper);
    await page.goto('/account/profile');
    const fresh = `e2e-new-${randomUUID().slice(0, 12)}@example.com`;
    await page.getByLabel('Email', { exact: true }).fill(fresh);
    await page.getByRole('button', { name: 'Save my details' }).click();
    await page.waitForURL(
      (url) => url.pathname === '/account/profile' && url.searchParams.get('confirm') === 'email',
    );
    expect(new URL(page.url()).searchParams.get('email')).toBe(fresh);
    const step = page.locator('[data-contact-step]');
    await expect(step.getByRole('heading', { level: 2 })).toHaveText('Confirm your new email');
    await expect(step).toContainText(
      'To change your email or mobile number, we need to confirm it’s yours with a code sent to the new one.',
    );
    const code = step.getByLabel(`Code sent to ${fresh}`);
    await code.fill('000000');
    await step.getByRole('button', { name: 'Confirm' }).click();
    await expect(problem(page, 'contact')).toHaveText(
      'That code isn’t right or has expired. Please try again, or ask for a new code.',
    );
    await expect(code).toHaveAttribute('aria-invalid', 'true');
    await code.fill(await outbox(request, fresh));
    await step.getByRole('button', { name: 'Confirm' }).click();
    await expect(page).toHaveURL(/\/account\/profile\?done=profile$/);
    await expect(notice(page)).toHaveText('Your details are saved.');
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(fresh);
    await expect(page.locator('[data-contact-step]')).toHaveCount(0);
  });

  test('cancel an order with the typed word: a 303 back to the order, which says it (BC-9)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    const order = `/account/orders/${encodeURIComponent(number)}`;
    await signIn(page, shopper, order);
    await page.getByRole('link', { name: 'Cancel order', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${order.replace(/[/.]/g, '\\$&')}/cancel$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Cancel order ${number}`);
    const word = page.getByLabel('Type CANCEL to confirm', { exact: true });
    await word.fill('yes');
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await expect(problem(page, 'cancel')).toHaveText('Please type CANCEL to confirm.');
    await expect(word).toHaveAttribute('aria-invalid', 'true');
    await word.fill('cancel');
    await page.getByLabel('Anything you’d like us to know?').fill('Ordered the wrong size');
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${order.replace(/[/.]/g, '\\$&')}\\?done=cancelled$`));
    await expect(notice(page)).toHaveText('Your order is cancelled.');
    await expect(page.locator('[data-order-status]')).toHaveText('Cancelled');
    // The status says it: no link, and no sentence repeating it.
    await expect(page.getByRole('link', { name: 'Cancel order', exact: true })).toHaveCount(0);
    await expect(page.locator('[data-order-detail] [data-cancel-blocked]')).toHaveCount(0);
    // Its cancel page, opened again, says why not and offers no form.
    await page.goto(`${order}/cancel`);
    await expect(page.locator('[data-cancel-blocked]')).toHaveText(
      'This order is already cancelled.',
    );
    await expect(page.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0);
  });

  test('sign out everywhere else without JavaScript: a form, a 303, the list again (BC-27)', async ({
    page,
    request,
  }) => {
    // Registering signed the shopper in too: that session is the other device here.
    const shopper = await createCustomer(request);
    await signIn(page, shopper, '/account/security');
    const others = page.locator('[data-sessions] [data-session="other"]');
    await expect(others).toHaveCount(1);
    await page.getByRole('button', { name: 'Sign out everywhere else' }).click();
    await expect(page).toHaveURL(/\/account\/security\?done=others-signed-out$/);
    await expect(notice(page)).toHaveText('You’re signed out on your other devices.');
    await expect(others).toHaveCount(0);
    await expect(page.locator('[data-session="current"]')).toContainText('This device');
  });

  test('close an account a code made with a code, without JavaScript; signed out, told what was kept (BC-29, BC-43)', async ({
    page,
    request,
  }) => {
    const email = await signInByCodeApi(page, request);
    await page.goto('/account/security');
    const section = page.locator('[data-close-section]');
    await expect(section).toContainText(
      'Closing your account signs you out everywhere and erases your name, email, mobile number, password, addresses, wishlist and cart. Your past orders and their invoices are kept, as Indian tax law requires. This can’t be undone.',
    );
    await section.getByRole('link', { name: 'Close my account' }).click();
    await expect(page).toHaveURL(/\/account\/security\/close$/);
    // BC-43: no password to give, so a code sent to the account's own email (the fake's are live).
    await expect(page.getByLabel('Your password', { exact: true })).toHaveCount(0);
    await expect(page.locator('[data-close-code]')).toHaveText(
      `Your account has no password, so we’ll confirm it’s you with a code sent to ${email}.`,
    );
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect(page).toHaveURL(/\/account\/security\/close\?step=code&done=close-code$/);
    await expect(notice(page)).toHaveText(
      `We’ve sent a code to ${email}. Enter it below to close your account.`,
    );
    await expect(page.getByLabel('Your password', { exact: true })).toHaveCount(0);
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').fill('close my account');
    await page.getByLabel('Code', { exact: true }).fill('000000');
    await page.getByRole('button', { name: 'Close my account' }).click();
    await expect(problem(page, 'close')).toHaveText(
      'That code isn’t right or has expired. Please try again, or ask for a new code.',
    );
    await expect(page.getByLabel('Code', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').fill('close my account');
    await page.getByLabel('Code', { exact: true }).fill(await outbox(request, email));
    await page.getByRole('button', { name: 'Close my account' }).click();
    await expect(page).toHaveURL(/\/account\/closed$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
    const closed = page.locator('[data-account-closed] p');
    await expect(closed.nth(0)).toHaveText('Thank you for shopping with ClearWood.');
    await expect(closed.nth(1)).toHaveText(
      'We’ve erased your name, email, mobile number, password, addresses, wishlist and cart. Your past orders and their invoices are kept, as Indian tax law requires.',
    );
    // Signed out here; the account's pages ask for a sign-in.
    expect(await cookie(page.context(), 'cw_cus_at')).toBeNull();
    await page.goto('/account');
    await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount$/);
  });

  test('an account a code made sets its first password, without the current one (BC-43)', async ({
    page,
    request,
  }) => {
    const email = await signInByCodeApi(page, request);
    await page.goto('/account/security');
    const section = page.locator('[data-password-section]');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Set a password');
    await expect(page.locator('[data-other-devices]')).toHaveText(
      'Your account has no password yet. Setting one also signs you out on every other device. You stay signed in here.',
    );
    await expect(page.getByLabel('Current password', { exact: true })).toHaveCount(0);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(notice(page)).toHaveText(
      'Your password is set. You’re now signed out on your other devices.',
    );
    // Set: the page now changes it like any other, and the password signs in.
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Change your password');
    await expect(page.getByLabel('Current password', { exact: true })).toBeVisible();
    const login = await request.post(`${FAKE_API}/api/v1/auth/login`, {
      data: { identifier: email, password: NEW_PASSWORD },
    });
    expect(login.status()).toBe(200);
  });
});

test.describe('sign-in and the account with JavaScript', () => {
  test('a failed sign-in is said in place and takes the focus; nothing typed is lost', async ({
    page,
  }) => {
    await page.goto('/account/login');
    await page.getByLabel('Email or mobile number', { exact: true }).fill(ASHA.email);
    await page.getByLabel('Password', { exact: true }).fill('not-the-password-9');
    await page.getByLabel('Password', { exact: true }).press('Enter');
    await expect(problem(page, 'login')).toHaveText(
      'That email and password don’t match. Please try again.',
    );
    await expect(problem(page, 'login')).toBeFocused();
    await expect(page).toHaveURL(/\/account\/login$/);
    await expect(page.getByLabel('Email or mobile number', { exact: true })).toHaveValue(
      ASHA.email,
    );
  });

  test('keyboard: the login form, password show and hide, and sign-in', async ({ page }) => {
    await page.goto('/account/login');
    const identifier = page.getByLabel('Email or mobile number', { exact: true });
    await identifier.focus();
    await page.keyboard.type(ASHA.email);
    await page.keyboard.press('Tab');
    const password = page.getByLabel('Password', { exact: true });
    await expect(password).toBeFocused();
    await page.keyboard.type(ASHA.password);
    await page.keyboard.press('Tab');
    const toggle = page.getByRole('button', { name: 'Show password' });
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Space');
    await expect(password).toHaveAttribute('type', 'text');
    await expect(page.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.keyboard.press('Enter');
    await expect(password).toHaveAttribute('type', 'password');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Asha');
  });

  test('keyboard: register with a weak password; the field takes the focus', async ({ page }) => {
    await page.goto('/account/register');
    await page.getByLabel('Full name', { exact: true }).fill('Kabir Shah');
    await page
      .getByLabel('Email', { exact: true })
      .fill(`e2e-${Date.now().toString(36)}j@example.com`);
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('password123');
    await password.press('Enter');
    await expect(problem(page, 'register')).toContainText('Please choose a stronger password');
    await expect(password).toBeFocused();
    await expect(password).toHaveAttribute('aria-invalid', 'true');
    await password.fill(NEW_PASSWORD);
    await password.press('Enter');
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Kabir');
  });

  test('the merge: the destination says what happened, once, never a number; badges follow', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await steerAccount(request, { email: shopper.email, cart: [{ slug: LOUNGE, qty: 2 }] });
    await add(page, LOUNGE, 2);
    await add(page, SOFA);
    await save(page.request, [SOFA]);
    await signIn(page, shopper, '/cart');
    const said =
      'Welcome back. You’re signed in. We added the pieces from your earlier visit to your cart. ' +
      'Some quantities were lowered to what we can send. The pieces you saved are in your wishlist.';
    await expect(page.locator('[data-cart-notice]')).toHaveText(said);
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.locator('[data-cart-line]')).toHaveCount(2);
    await expect(page.locator('a[data-counter="cart"] [data-count]')).toHaveText('4');
    await expect(page.locator('a[data-counter="wishlist"] [data-count]')).toHaveText('1');
    expect(await cookie(page.context(), 'cw_cart')).toBeNull();
    await page.reload();
    await expect(page.getByText(said)).toHaveCount(0);
  });

  test('the silent-guest trap: no access cookie → "Signing you in…" → refreshed in the browser', async ({
    page,
    context,
  }) => {
    await signIn(page);
    await context.clearCookies({ name: 'cw_cus_at' });
    const first = await page.goto('/account/orders');
    expect(await first?.text()).toContain('Signing you in…');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Orders');
    await expect(page).toHaveURL(/\/account\/orders$/);
    expect(await cookie(context, 'cw_cus_at')).not.toBeNull();
    // The cart and the wishlist do the same: never the guest's.
    await context.clearCookies({ name: 'cw_cus_at' });
    const cart = await page.goto('/cart');
    expect(await cart?.text()).toContain('Signing you in…');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your cart');
  });

  test('two tabs refreshing at once never sign the shopper out', async ({ page, context }) => {
    await signIn(page);
    await context.clearCookies({ name: 'cw_cus_at' });
    const second = await context.newPage();
    await Promise.all([page.goto('/account'), second.goto('/account/orders')]);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Asha');
    await expect(second.getByRole('heading', { level: 1 })).toHaveText('Orders');
    await expect(page.getByText('For your safety')).toHaveCount(0);
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(200);
    // The API is strict: two refreshes with one token, unserialised, are reuse.
    const [one, two] = await Promise.all([
      page.request.post('/api/v1/auth/refresh'),
      page.request.post('/api/v1/auth/refresh'),
    ]);
    expect([one.status(), two.status()].sort()).toEqual([200, 401]);
  });

  test('TOKEN_REUSE: signed out on this device, told why, hints cleared', async ({
    page,
    context,
    request,
    guard,
  }) => {
    guard.allow(/status of 401/);
    await signIn(page);
    await page.evaluate(() => {
      window.localStorage.setItem('cw:cart', '1');
      window.localStorage.setItem('cw:recently-viewed', '["fixture-card-1"]');
    });
    // Someone else presents this browser's refresh token first: the browser's copy is now old.
    const stolen = await cookie(context, 'cw_cus_rt');
    const rotated = await request.post(`${FAKE_API}/api/v1/auth/refresh`, {
      headers: { cookie: `cw_cus_rt=${stolen}` },
    });
    expect(rotated.status()).toBe(200);
    await context.clearCookies({ name: 'cw_cus_at' });
    await page.goto('/account');
    await expect(problem(page, 'login')).toHaveText(
      'For your safety we signed you out on this device. Please sign in again.',
    );
    // Said once: once the page is live the address keeps only `next` (PageNotice).
    await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cw:cart'))).toBeNull();
    expect(
      await page.evaluate(() => window.localStorage.getItem('cw:recently-viewed')),
    ).not.toBeNull();
  });

  test('sign out ends this device’s session, clears the badges, keeps recently viewed', async ({
    page,
    context,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signIn(page, shopper);
    await page.evaluate(() =>
      window.localStorage.setItem('cw:recently-viewed', '["fixture-card-1"]'),
    );
    const refresh = await cookie(context, 'cw_cus_rt');
    await page
      .locator('nav[aria-label="Your account"]')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => window.localStorage.getItem('cw:cart'))).toBeNull();
    expect(await page.evaluate(() => window.localStorage.getItem('cw:wishlist'))).toBeNull();
    expect(
      await page.evaluate(() => window.localStorage.getItem('cw:recently-viewed')),
    ).not.toBeNull();
    // The refresh cookie travelled with the browser's sign-out: its whole family is revoked.
    const reused = await request.post(`${FAKE_API}/api/v1/auth/refresh`, {
      headers: { cookie: `cw_cus_rt=${refresh}` },
    });
    expect(reused.status()).toBe(401);
  });

  test('addresses: the pincode fills the city and state; the API’s limit with its number', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await steerAccount(request, { email: shopper.email, addressMax: 1 });
    await signIn(page, shopper, '/account/addresses/new');
    await page.getByLabel('Full name', { exact: true }).fill('Meera Iyer');
    await page.getByLabel('Mobile number', { exact: true }).fill('9812345678');
    await page.getByLabel('Pincode', { exact: true }).fill('560001');
    await expect(page.locator('[data-pincode-place]')).toHaveText('Bengaluru, Karnataka');
    await expect(page.getByLabel('City', { exact: true })).toHaveValue('Bengaluru');
    await expect(page.getByLabel('State', { exact: true })).toHaveValue('KA');
    await page
      .getByLabel('House, flat, building and street', { exact: true })
      .fill('7 Lavelle Road');
    await page.getByRole('button', { name: 'Add this address' }).click();
    await expect(notice(page)).toHaveText('Address added.');
    await page.getByRole('link', { name: 'Add an address' }).click();
    await page.getByLabel('Full name', { exact: true }).fill('Meera Iyer');
    await page.getByLabel('Mobile number', { exact: true }).fill('9812345678');
    await page.getByLabel('Pincode', { exact: true }).fill('110001');
    await expect(page.getByLabel('City', { exact: true })).toHaveValue('New Delhi');
    await page.getByLabel('House, flat, building and street', { exact: true }).fill('1 Janpath');
    await page.getByRole('button', { name: 'Add this address' }).click();
    await expect(problem(page, 'address')).toHaveText(
      'You can keep up to 1 address. Remove one to add another.',
    );
    await expect(problem(page, 'address')).toBeFocused();
  });

  test('security: a wrong current password is marked and focused; a change says what it does', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signIn(page, shopper, '/account/security');
    await expect(page.locator('[data-other-devices]')).toHaveText(
      'Changing your password also signs you out on every other device. You stay signed in here.',
    );
    await page.getByLabel('Current password', { exact: true }).fill('not-my-password');
    await page.getByLabel('New password', { exact: true }).fill('Sheesham-Shelf-2027');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(problem(page, 'password')).toHaveText(
      'Your current password isn’t right. Please try again.',
    );
    await expect(page.getByLabel('Current password', { exact: true })).toBeFocused();
    await expect(page.getByLabel('Current password', { exact: true })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    await page.getByLabel('Current password', { exact: true }).fill(shopper.password);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(notice(page)).toHaveText(
      'Your password is changed. You’re now signed out on your other devices.',
    );
  });

  test('a password set in another tab meanwhile: the page asks for it, and axe is clean (BC-43)', async ({
    page,
    request,
  }) => {
    await signInByCodeApi(page, request);
    await page.goto('/account/security');
    expect(await axe(page), 'Set a password').toEqual([]);
    // Another tab of the same browser sets one first.
    const csrf = await cookie(page.context(), 'cw_cus_csrf');
    const other = await page.request.post('/api/v1/auth/change-password', {
      headers: csrf ? { 'x-csrf-token': csrf } : {},
      data: { currentPassword: 'none', newPassword: 'Sheesham-Shelf-2027' },
    });
    expect(other.ok(), 'the other tab').toBe(true);
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Set password' }).click();
    await expect(problem(page, 'password')).toHaveText(
      'Your account has a password now. To change it, please enter the current one too.',
    );
    const current = page.getByLabel('Current password', { exact: true });
    await expect(current).toBeVisible();
    await current.fill('Sheesham-Shelf-2027');
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(notice(page)).toHaveText(
      'Your password is changed. You’re now signed out on your other devices.',
    );
    // Its close page asks for that password now, with no code offered.
    await page.goto('/account/security/close');
    await expect(page.getByLabel('Your password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send me a code' })).toHaveCount(0);
  });

  test('closing an account a code made: the code step, keyboard only, and axe is clean (BC-43)', async ({
    page,
    request,
  }) => {
    const email = await signInByCodeApi(page, request);
    await page.goto('/account/security/close');
    expect(await axe(page), 'the code offer').toEqual([]);
    const send = page.getByRole('button', { name: 'Send me a code' });
    await send.focus();
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText(
      `We’ve sent a code to ${email}. Enter it below to close your account.`,
    );
    expect(await axe(page), 'the code step').toEqual([]);
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').focus();
    await page.keyboard.type('Close my account');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Code', { exact: true })).toBeFocused();
    await page.keyboard.type(await outbox(request, email));
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === '/account/closed');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
  });

  test('keyboard: where you’re signed in, by device; one signed out, then every other (BC-27)', async ({
    page,
    request,
    browser,
  }) => {
    const shopper = await createCustomer(request);
    // A second device, a phone, signed in through the storefront's own form: the sign-in passes
    // its browser on, so the API knows which device the session is.
    const phone = await browser.newContext({ userAgent: ANDROID_CHROME });
    await signIn(await phone.newPage(), shopper);
    await signIn(page, shopper, '/account/security');
    const sessions = page.locator('[data-sessions]');
    await expect(sessions.getByRole('heading', { level: 2 })).toHaveText('Where you’re signed in');
    const here = sessions.locator('[data-session="current"]');
    await expect(here).toContainText('Edge on Windows');
    await expect(here).toContainText('This device');
    await expect(here).toContainText(/Signed in \d{1,2} [A-Z][a-z]{2} \d{4}/);
    await expect(here.getByRole('button')).toHaveCount(0);
    await expect(sessions).toContainText(
      'A device you sign out can stay signed in for up to 15 minutes.',
    );
    // The registration made a session too; the phone is the one to end first.
    const others = sessions.locator('[data-session="other"]');
    await expect(others).toHaveCount(2);
    const signOutPhone = sessions.getByRole('button', { name: 'Sign out Chrome on Android' });
    await signOutPhone.focus();
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText('That device is signed out.');
    await expect(others).toHaveCount(1);
    await expect(sessions.getByText('Chrome on Android')).toHaveCount(0);
    const everywhere = sessions.getByRole('button', { name: 'Sign out everywhere else' });
    await everywhere.focus();
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText('You’re signed out on your other devices.');
    await expect(others).toHaveCount(0);
    await expect(everywhere).toHaveCount(0);
    await expect(here).toContainText('This device');
    await phone.close();
  });

  test('keyboard: close the account with the password; each refusal in place (BC-29)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signInByApi(page, shopper);
    await page.goto('/account/security/close');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Close your account');
    // BC-43: an account with a password gives it; no code is offered.
    await expect(page.getByRole('button', { name: 'Send me a code' })).toHaveCount(0);
    const word = page.getByLabel('Type CLOSE MY ACCOUNT to confirm');
    const password = page.getByLabel('Your password', { exact: true });
    const button = page.getByRole('button', { name: 'Close my account' });
    await word.focus();
    await page.keyboard.type('close it');
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.type(shopper.password);
    await page.keyboard.press('Enter');
    await expect(problem(page, 'close')).toHaveText('Please type CLOSE MY ACCOUNT to confirm.');
    await expect(word).toBeFocused();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Close my account');
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('not-my-password');
    await page.keyboard.press('Enter');
    await expect(problem(page, 'close')).toHaveText(
      'Your current password isn’t right. Please try again.',
    );
    await expect(password).toBeFocused();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type(shopper.password);
    await button.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === '/account/closed');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
    expect(await cookie(page.context(), 'cw_cus_at')).toBeNull();
    // The account is gone: its pages ask for a sign-in.
    await page.goto('/account');
    await expect(page).toHaveURL(/\/account\/login\?next=%2Faccount$/);
  });

  test('orders: the list in words, the detail at a number with a slash (%2F)', async ({
    page,
    guard,
  }) => {
    guard.allow(/status of 404/);
    await signIn(page, ASHA, '/account/orders');
    const order = page.locator(`[data-order="${FIXTURE_ORDER}"]`);
    await expect(order).toContainText('Delivered');
    await expect(order).toContainText('₹46,575');
    await order.getByRole('link', { name: `Order ${FIXTURE_ORDER}` }).click();
    await expect(page).toHaveURL(/\/account\/orders\/CW%2F2026-27%2F000123$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${FIXTURE_ORDER}`);
    await expect(page.locator('[data-order-detail] [data-order-status]')).toHaveText('Delivered');
    await expect(page.locator('[data-order-row="total"] dd')).toHaveText('₹46,575');
    // Typed with plain slashes, it is the same order; an unknown one is said on the page.
    await page.goto('/account/orders/CW/2026-27/000123');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Order ${FIXTURE_ORDER}`);
    // The page streams, so it cannot change its status (D21): it says so itself (D65), noindex.
    await page.goto('/account/orders/CW%2F2026-27%2F999999');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('We can’t find that order');
    await expect(page.getByRole('link', { name: 'See your orders', exact: true })).toBeVisible();
  });

  test('keyboard: cancel an order; a refusal by the API reloads it with the reason (BC-9)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(number)}`);
    await page.getByRole('link', { name: 'Cancel order', exact: true }).focus();
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname.endsWith('/cancel'));
    const word = page.getByLabel('Type CANCEL to confirm', { exact: true });
    const button = page.getByRole('button', { name: 'Cancel order', exact: true });
    // A wrong word is said in place and the field takes the focus.
    await word.focus();
    await page.keyboard.type('stop');
    await page.keyboard.press('Enter');
    await expect(problem(page, 'cancel')).toHaveText('Please type CANCEL to confirm.');
    await expect(word).toBeFocused();
    // Meanwhile the order left with the courier: the API's rule is the truth.
    await steerAccount(request, { order: number, status: 'SHIPPED' });
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Cancel');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(notice(page)).toHaveText(
      'This order is already with our courier, or about to be, so it can’t be cancelled online. Please contact us and we’ll help.',
    );
    await expect(button).toHaveCount(0);
    await expect(page.locator('[data-cancel-summary]')).toContainText('Shipped');
    await page.getByRole('link', { name: 'Back to the order', exact: true }).click();
    await expect(page.locator('[data-order-detail] [data-cancel-blocked]')).toHaveText(
      'This order is already with our courier, or about to be, so it can’t be cancelled online. Please contact us and we’ll help.',
    );
  });

  test('a payment that came through as the shopper cancelled is said, and the cancel still works (A-016)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'PENDING_PAYMENT');
    await steerAccount(request, { order: number, payNextCancel: true });
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(number)}/cancel`);
    await expect(page.locator('[data-cancel-summary]')).toContainText('Waiting for payment');
    await page.getByLabel('Type CANCEL to confirm', { exact: true }).fill('CANCEL');
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await expect(notice(page)).toHaveText(
      'Your payment has just come through, so the order is confirmed. You can still cancel it.',
    );
    await expect(page.locator('[data-cancel-summary]')).toContainText('Confirmed');
    await page.getByLabel('Type CANCEL to confirm', { exact: true }).fill('CANCEL');
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await expect(notice(page)).toHaveText('Your order is cancelled.');
    await expect(page.locator('[data-order-status]')).toHaveText('Cancelled');
  });

  test('the cancellation window: until when beside the link; past it, why and how to reach us (A-037)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    // The fake's clock is 4 Dec 2026, 00:00 UTC: placed then, the window ends a day later (IST).
    const inside = await addOrder(request, shopper.email, 'CONFIRMED');
    const past = await addOrder(request, shopper.email, 'CONFIRMED', 30);
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(inside)}`);
    const cancel = page.getByRole('link', { name: 'Cancel order', exact: true });
    await expect(page.locator('[data-cancel-until]')).toHaveText(
      'You can cancel until 5 Dec 2026, 5:30 am',
    );
    await expect(cancel).toHaveAccessibleDescription('You can cancel until 5 Dec 2026, 5:30 am');
    await page.goto(`/account/orders/${encodeURIComponent(past)}`);
    await expect(page.locator('[data-order-status]')).toHaveText('Confirmed');
    await expect(cancel).toHaveCount(0);
    const closed = page.locator('[data-order-detail] [data-cancel-blocked="WINDOW_CLOSED"]');
    await expect(closed.locator('[data-contact-us] p')).toHaveText(
      'The time to cancel this order online has passed. Please contact us and we’ll help.',
    );
    await expect(closed.getByRole('link', { name: 'WhatsApp us' })).toBeVisible();
    await expect(closed.getByRole('link', { name: 'Call +91 00000 00000' })).toBeVisible();
    // Its cancel page says the same, and offers no form.
    await page.goto(`/account/orders/${encodeURIComponent(past)}/cancel`);
    await expect(
      page.locator('[data-cancel-blocked="WINDOW_CLOSED"] [data-contact-us] p'),
    ).toHaveText(
      'The time to cancel this order online has passed. Please contact us and we’ll help.',
    );
    await expect(page.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0);
  });

  test('the window closes on the cancel page: the API’s refusal is said once, with how to reach us (A-037)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(number)}/cancel`);
    await page.getByLabel('Type CANCEL to confirm', { exact: true }).fill('CANCEL');
    await steerAccount(request, { order: number, placedHoursAgo: 30 });
    await page.getByRole('button', { name: 'Cancel order', exact: true }).click();
    await expect(notice(page)).toHaveText(
      'The time to cancel this order online has passed. Please contact us and we’ll help.',
    );
    await expect(page.getByRole('button', { name: 'Cancel order', exact: true })).toHaveCount(0);
    // The notice said why; the ways to reach us follow it, without saying it again.
    await expect(page.locator('[data-cancel-blocked]')).toHaveCount(0);
    const ways = page.locator('[data-cancel-order] [data-contact-us]');
    await expect(ways.getByRole('link', { name: 'Email hello@fixture.test' })).toBeVisible();
    await expect(ways.locator('p')).toHaveCount(0);
    await page.getByRole('link', { name: 'Back to the order', exact: true }).click();
    await expect(page.locator('[data-order-status]')).toHaveText('Confirmed');
  });

  test('a sign-in that lands on the cancel or the close page says its welcome (BC-9, BC-29)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    const cancel = `/account/orders/${encodeURIComponent(number)}/cancel`;
    await signIn(page, shopper, cancel);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(number);
    await expect(notice(page)).toHaveText('Welcome back. You’re signed in.');
    await page.context().clearCookies();
    await signIn(page, shopper, '/account/security/close');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Close your account');
    await expect(notice(page)).toHaveText('Welcome back. You’re signed in.');
  });

  test('axe is clean on every sign-in page; nothing overflows', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    guard.allow(/ERR_FAILED/);
    for (const path of [
      '/account/login',
      '/account/register',
      '/account/forgot-password',
      '/account/reset-password?token=fixture-token-not-sent-000001',
      '/account/otp',
      '/account/otp?to=asha%40example.com',
      '/account/closed',
    ]) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
    await expectNoHorizontalOverflow(page);
  });

  // 12A A4: one walk of fourteen pages, two UI sign-ins and a UI address form used only as setup
  // ran past 30 s under load; now three tests that run side by side, set up through the API.
  test('axe is clean on every account page; nothing overflows', async ({ page, request }) => {
    const shopper = await createCustomer(request);
    const order = encodeURIComponent(await addOrder(request, shopper.email, 'CONFIRMED'));
    // A-037: past the cancellation window, with the ways to reach us.
    const past = encodeURIComponent(await addOrder(request, shopper.email, 'CONFIRMED', 30));
    await signInByApi(page, shopper);
    const address = await addAddressByApi(page);
    for (const path of [
      '/account',
      '/account/profile',
      '/account/addresses',
      '/account/addresses/new',
      `/account/addresses/${address}`,
      '/account/security',
      '/account/security/close',
      '/account/orders',
      `/account/orders/${order}`,
      `/account/orders/${order}/cancel`,
      `/account/orders/${past}`,
      `/account/orders/${past}/cancel`,
    ]) {
      await page.goto(path);
      expect(await axe(page), path).toEqual([]);
    }
    await expectNoHorizontalOverflow(page);
  });

  test('axe is clean on an order and on “Please sign in again”', async ({ page, guard }) => {
    guard.allow(/ERR_FAILED/);
    await signInByApi(page, ASHA);
    await page.goto(`/account/orders/${encodeURIComponent(FIXTURE_ORDER)}`);
    expect(await axe(page), 'order detail').toEqual([]);
    // BC-9: a delivered order's cancel page says why not.
    await page.goto(`/account/orders/${encodeURIComponent(FIXTURE_ORDER)}/cancel`);
    await expect(page.locator('[data-cancel-blocked]')).toHaveText(
      'This order has been delivered. If something isn’t right, please contact us about a return.',
    );
    expect(await axe(page), 'cancel, refused').toEqual([]);
    await page.context().clearCookies({ name: 'cw_cus_at' });
    await page.route('**/api/v1/auth/refresh', (route) => route.abort());
    await page.goto('/account');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Please sign in again', {
      useInnerText: true,
    });
    expect(await axe(page), 'signing in').toEqual([]);
  });

  test('budgets: /account/* JS within / + 10 KB, HTML within 40 KB; private, never cached', async ({
    page,
  }) => {
    await signIn(page);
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
    const sized = [];
    for (const path of [
      '/account/login',
      '/account/register',
      '/account',
      '/account/addresses/new',
      `/account/orders/${encodeURIComponent(FIXTURE_ORDER)}`,
      // 12B: the cancel page (BC-9), the sessions on Security (BC-27), closing (BC-29).
      `/account/orders/${encodeURIComponent(FIXTURE_ORDER)}/cancel`,
      '/account/security',
      '/account/security/close',
    ]) {
      const result = await measure(path);
      const summary = `${path} ${result.js.toFixed(1)} KB JS (/ ${home.js.toFixed(1)} KB), ${result.html.toFixed(1)} KB HTML`;
      console.log(summary);
      sized.push({ path, summary, ...result });
    }
    for (const { path, summary, js, html, cache } of sized) {
      expect(js, summary).toBeLessThanOrEqual(home.js + 10);
      expect(html, summary).toBeLessThanOrEqual(40);
      expect(cache ?? '', path).not.toMatch(/public|s-maxage/);
      expect(cache ?? '', path).toMatch(/no-store|private/);
    }
  });

  test('a code sign-in that claims an account nobody proved says what it did (A-001)', async ({
    page,
    request,
  }) => {
    const email = `e2e-claim-${randomUUID().slice(0, 12)}@example.com`;
    await steerAccount(request, { unproven: email });
    await page.goto('/account/otp');
    await page.getByLabel('Email or mobile number', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Send the code' }).click();
    await expect(page.getByLabel('Code', { exact: true })).toBeVisible();
    await page.getByLabel('Code', { exact: true }).fill(await outbox(request, email));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    // With JavaScript the notice drops `?welcome=claimed` from the address once shown (D55).
    await page.waitForURL((url) => url.pathname === '/account');
    await expect(notice(page)).toHaveText(
      'You’re signed in. For your safety we signed you out everywhere else and removed the old password. You can choose a new one in Security.',
    );
    // The password set before the claim no longer signs in.
    const old = await request.post(`${FAKE_API}/api/v1/auth/login`, {
      data: { identifier: email, password: ASHA.password },
    });
    expect(old.status()).toBe(401);
  });
});

test.describe('the order’s progress (14C B4, outcome 7)', () => {
  test('is a calm timeline: a dot on a hairline for each step, the latest in walnut', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    const number = await addOrder(request, shopper.email, 'CONFIRMED');
    await signInByApi(page, shopper);
    await page.goto(`/account/orders/${encodeURIComponent(number)}`);
    const steps = page.locator('[data-order-timeline] > li');
    await expect(steps.last()).toHaveAttribute('data-current', '');
    const dots = await steps.evaluateAll((items) =>
      items.map((item) => getComputedStyle(item, '::before').backgroundColor),
    );
    expect(dots.at(-1)).toBe('rgb(138, 90, 59)');
    expect(dots.slice(0, -1).every((dot) => dot === 'rgb(227, 218, 206)')).toBe(true);
  });
});

test.describe('the account’s sections (14C B4, V24)', () => {
  for (const width of [480, 768, 1440]) {
    test(`fill their rows at ${width} px: no row of the five ends half empty`, async ({
      page,
      request,
    }) => {
      const shopper = await createCustomer(request);
      await signInByApi(page, shopper);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/account');
      const list = page.getByRole('navigation', { name: 'Account sections' }).getByRole('list');
      const rows = await list.evaluate((node) => {
        const box = node.getBoundingClientRect();
        const ends = new Map<number, number>();
        for (const item of node.children) {
          const rect = item.getBoundingClientRect();
          const top = Math.round(rect.top);
          ends.set(top, Math.max(ends.get(top) ?? 0, rect.right));
        }
        return [...ends.values()].map((right) => Math.round(box.right - right));
      });
      expect(rows.length).toBeGreaterThan(1);
      for (const gap of rows) expect(gap).toBeLessThanOrEqual(1);
    });
  }
});
