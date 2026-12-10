import { randomUUID } from 'node:crypto';

import AxeBuilder from '@axe-core/playwright';
import type { APIRequestContext, Page } from '@playwright/test';

import type { DevOutboxMessageDto } from '../src/contracts/shared/types/dev';
import { expect, test } from '../e2e/support/guard';

/**
 * 12B (BC-28, backend `41903e2`): what only a message can prove, against the real API. The local
 * API runs with DEV_OUTBOX_ENABLED=true and keeps what its `log` drivers "sent"; these tests read
 * the reset link's token and the one-time codes from `GET /api/v1/dev/outbox`. The storefront on
 * :3102 is the same build as :3101 with CLEARWOOD_DEV_OUTBOX=1, so it counts mail and codes as
 * live (`outboxCounts`); :3101 stays as a shopper sees the `log` drivers (D65). Every address is
 * a fresh one: the API limits codes per destination (5 an hour).
 */
const SITE = 'http://localhost:3102';
const API = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';

const fresh = (what: string) => `e2e-outbox-${what}-${randomUUID().slice(0, 10)}@example.com`;
const notice = (page: Page) => page.locator('[data-page-notice]');
const axe = async (page: Page) =>
  (
    await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
  ).violations.map((violation) => violation.id);

/** The newest message to `to` (a token or a code), once the API has written it. */
async function latest(request: APIRequestContext, to: string, what: 'token' | 'code') {
  let found: string | null = null;
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `${API}/api/v1/dev/outbox?${new URLSearchParams({ to, limit: '1' }).toString()}`,
        );
        const message = ((await response.json()) as { data?: DevOutboxMessageDto[] }).data?.[0];
        found =
          what === 'token'
            ? (message?.token ?? null)
            : (message?.code ?? /\b(\d{6})\b/.exec(message?.text ?? '')?.[1] ?? null);
        return found;
      },
      { timeout: 15_000, message: `the outbox for ${to}` },
    )
    .not.toBeNull();
  return found as unknown as string;
}

async function register(request: APIRequestContext, email: string) {
  const password = `Outbox-${randomUUID().slice(0, 12)}`;
  const response = await request.post(`${SITE}/api/v1/auth/register`, {
    data: { name: 'Rohan Outbox', email, password },
  });
  expect(response.status(), 'register').toBe(201);
  return { email, password };
}

async function signIn(page: Page, who: { email: string; password: string }, next = '/account') {
  await page.goto(`/account/login?${new URLSearchParams({ next }).toString()}`);
  await page.getByLabel('Email or mobile number').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/account/login');
}

/** Asks for a code at `/account/otp` and returns it from the outbox. */
async function askForCode(page: Page, request: APIRequestContext, to: string) {
  await page.goto('/account/otp');
  await page.getByLabel('Email or mobile number', { exact: true }).fill(to);
  await page.getByRole('button', { name: 'Send the code' }).click();
  await expect(page.getByLabel('Code', { exact: true })).toBeVisible();
  return latest(request, to, 'code');
}

test.describe('what only a message can prove (real stack, the development outbox)', () => {
  test('forgot and reset: the emailed link sets a new password, which then signs in', async ({
    page,
    request,
  }) => {
    const shopper = await register(request, fresh('reset'));
    await page.goto('/account/forgot-password');
    await page.getByLabel('Email', { exact: true }).fill(shopper.email);
    await page.getByRole('button', { name: 'Send the link' }).click();
    await expect(notice(page)).toHaveText(
      'If an account uses that email, we’ve sent it a link to choose a new password. The link works for a limited time.',
    );
    const token = await latest(request, shopper.email, 'token');
    await page.goto(`/account/reset-password?${new URLSearchParams({ token }).toString()}`);
    expect(await axe(page)).toEqual([]);
    const fresher = `${shopper.password}-new`;
    await page.getByLabel('New password', { exact: true }).fill(fresher);
    await page.getByRole('button', { name: 'Save the new password' }).click();
    // The page's notice drops `?done=reset` from the address once it has hydrated (D55), so the
    // page is awaited by its path and the result read from the notice (the backend's Part B push
    // saw an address assertion lose that race).
    await page.waitForURL((url) => url.pathname === '/account/login');
    await expect(notice(page)).toHaveText(
      'Your password is reset. Please sign in with the new one.',
    );
    // The link works once; the new password signs in, the old one no longer does.
    const old = await request.post(`${SITE}/api/v1/auth/login`, {
      data: { identifier: shopper.email, password: shopper.password },
    });
    expect(old.status()).toBe(401);
    await signIn(page, { email: shopper.email, password: fresher });
    // The same race: the welcome is read from the notice, which drops `?welcome=1` once said.
    await expect(page).toHaveURL((url) => url.pathname === '/account');
    await expect(notice(page)).toHaveText('Welcome back. You’re signed in.');
  });

  test('a one-time code signs in, and makes an account for an address that has none', async ({
    page,
    request,
  }) => {
    const email = fresh('code');
    const code = await askForCode(page, request, email);
    expect(await axe(page)).toEqual([]);
    await page.getByLabel('Code', { exact: true }).fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/account');
    await expect(notice(page)).toHaveText('Welcome to ClearWood. Your account is ready.');
    const me = (await (await page.request.get('/api/v1/auth/me')).json()) as {
      data: { customer: { email: string } };
    };
    expect(me.data.customer.email).toBe(email);
  });

  test('a code that is the first proof of an account claims it, and says so (A-001)', async ({
    page,
    request,
  }) => {
    // Registered with a password nobody proved: the code is the first proof of anything on it.
    const shopper = await register(request, fresh('claim'));
    const code = await askForCode(page, request, shopper.email);
    await page.getByLabel('Code', { exact: true }).fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/account');
    await expect(notice(page)).toHaveText(
      'You’re signed in. For your safety we signed you out everywhere else and removed the old password. You can choose a new one in Security.',
    );
    const old = await request.post(`${SITE}/api/v1/auth/login`, {
      data: { identifier: shopper.email, password: shopper.password },
    });
    expect(old.status()).toBe(401);
  });

  test('wrong codes spend a code, and the hour’s guesses run out: each in our words (A-002)', async ({
    page,
    request,
  }) => {
    // Two waits on the API's own clocks: OTP_RESEND_COOLDOWN_SECONDS (45 by default) between codes
    // to one address, and the credential limiter's minute (10 guesses a minute per address).
    test.setTimeout(240_000);
    const email = fresh('attempts');
    const problem = page.locator('#otp-problem');
    /** One guess, answered: the island's JSON says which of our problems it was. */
    const guess = async (value: string) => {
      await page.getByLabel('Code', { exact: true }).fill(value);
      const answered = page.waitForResponse(
        (response) =>
          response.url().endsWith('/_cw/auth/otp-verify') && response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      return ((await (await answered).json()) as { problem?: string }).problem ?? null;
    };
    /** Wrong guesses until the API spends the code (OTP_MAX_ATTEMPTS, 5 by default). */
    const spend = async (code: string) => {
      const wrong = code === '000000' ? '111111' : '000000';
      for (let attempt = 0; attempt < 8; attempt += 1) {
        const said = await guess(wrong);
        if (said === 'otp-attempts') return;
        expect(said, `guess ${attempt + 1}`).toBe('otp-code');
      }
      throw new Error('The API never spent the code.');
    };

    await spend(await askForCode(page, request, email));
    await expect(problem).toHaveText('Too many wrong codes. Please ask for a new code.');
    await page.waitForTimeout(61_000);
    // A second code is sent; its wrong guesses use up the hour's (two codes' worth, A-002).
    await spend(await askForCode(page, request, email));
    await page.waitForTimeout(61_000);
    await page.goto('/account/otp');
    await page.getByLabel('Email or mobile number', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Send the code' }).click();
    await expect(problem).toHaveText(
      'You’ve asked for several codes already. Please wait a few minutes and try again.',
    );
    await expect(page.getByLabel('Code', { exact: true })).toHaveCount(0);
  });

  test('a new sign-in code asked at once: how long to wait, in our words (OTP_RESEND_TOO_SOON)', async ({
    page,
    request,
  }) => {
    // 13A (D82): within OTP_RESEND_COOLDOWN_SECONDS the API answers 429 OTP_RESEND_TOO_SOON with
    // `resendAfterSeconds`; the storefront says those seconds.
    const email = fresh('soon');
    await askForCode(page, request, email);
    await page.goto('/account/otp');
    await page.getByLabel('Email or mobile number', { exact: true }).fill(email);
    await page.getByRole('button', { name: 'Send the code' }).click();
    await expect(page.locator('#otp-problem')).toHaveText(
      /^Please wait \d{1,3} seconds? before asking for another code\.$/,
    );
  });

  test('a new email is saved only with the code sent to it (A-001)', async ({ page, request }) => {
    const shopper = await register(request, fresh('owner'));
    await signIn(page, shopper, '/account/profile');
    const moved = fresh('moved');
    await page.getByLabel('Email', { exact: true }).fill(moved);
    await page.getByRole('button', { name: 'Save my details' }).click();
    const step = page.locator('[data-contact-step]');
    await expect(step.getByRole('heading', { level: 2 })).toHaveText('Confirm your new email');
    const code = await latest(request, moved, 'code');
    await step.getByLabel(`Code sent to ${moved}`).fill(code);
    await step.getByRole('button', { name: 'Confirm' }).click();
    await expect(notice(page)).toHaveText('Your details are saved.');
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(moved);
  });

  test('close an account a code made with a code sent to its own email (BC-29, BC-43)', async ({
    page,
    request,
  }) => {
    // BC-43: only an account without a password closes by a code; a code sign-in makes one.
    const email = fresh('close');
    await page.getByLabel('Code', { exact: true }).fill(await askForCode(page, request, email));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/account');
    // The API made this account without a password (customer-auth.service.ts, OTP sign-in).
    const me = (await (await page.request.get('/api/v1/auth/me')).json()) as {
      data: { customer: { hasPassword: boolean } };
    };
    expect(me.data.customer.hasPassword).toBe(false);
    await page.goto('/account/security/close');
    await expect(page.getByLabel('Your password', { exact: true })).toHaveCount(0);
    await expect(page.locator('[data-close-code]')).toHaveText(
      `Your account has no password, so we’ll confirm it’s you with a code sent to ${email}.`,
    );
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect(notice(page)).toHaveText(
      `We’ve sent a code to ${email}. Enter it below to close your account.`,
    );
    const code = await latest(request, email, 'code');
    expect(await axe(page)).toEqual([]);
    // 13A (D79, finding 1): a new code asked for at once is refused (OTP_RESEND_TOO_SOON, the
    // first still stands), and the code step stays, so the first code can be typed in. The
    // answer loads the same address again (`?step=code&done=close-code`), so the URL cannot say
    // it has come: wait for the page's load, or what is typed goes with the page it replaces.
    const reloaded = page.waitForEvent('load');
    await page.getByRole('button', { name: 'Send me a new code' }).click();
    await reloaded;
    await expect(page).toHaveURL(/\/account\/security\/close\?step=code/);
    await expect(page.getByLabel('Code', { exact: true })).toBeVisible();
    await page.getByLabel('Type CLOSE MY ACCOUNT to confirm').fill('Close my account');
    await page.getByLabel('Code', { exact: true }).fill(code);
    await page.getByRole('button', { name: 'Close my account' }).click();
    await page.waitForURL((url) => url.pathname === '/account/closed');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your account is closed');
    expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
  });

  test('an account a code made sets its first password, which then signs in (BC-43)', async ({
    page,
    request,
  }) => {
    const email = fresh('setpw');
    await page.getByLabel('Code', { exact: true }).fill(await askForCode(page, request, email));
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForURL((url) => url.pathname === '/account');
    await page.goto('/account/security');
    const section = page.locator('[data-password-section]');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Set a password');
    await expect(page.getByLabel('Current password', { exact: true })).toHaveCount(0);
    const password = `Outbox-${randomUUID().slice(0, 12)}`;
    await page.getByLabel('New password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Set password' }).click();
    // The API's schema asks for a current password; for an account without one it reads none.
    await expect(notice(page)).toHaveText(
      'Your password is set. You’re now signed out on your other devices.',
    );
    await expect(section.getByRole('heading', { level: 2 })).toHaveText('Change your password');
    const login = await request.post(`${SITE}/api/v1/auth/login`, {
      data: { identifier: email, password },
    });
    expect(login.status()).toBe(200);
  });

  test('an account with a password closes with it: no code is offered (BC-43)', async ({
    page,
    request,
  }) => {
    const shopper = await register(request, fresh('haspw'));
    await signIn(page, shopper, '/account/security/close');
    await expect(page.getByLabel('Your password', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send me a code' })).toHaveCount(0);
    await page.goto('/account/security/close?step=code');
    await expect(page.getByLabel('Code', { exact: true })).toHaveCount(0);
  });
});
