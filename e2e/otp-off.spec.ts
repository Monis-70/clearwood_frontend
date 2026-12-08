import { randomUUID } from 'node:crypto';

import { createCustomer, signInByApi, steerAccount } from './support/account';
import { setScenario } from './support/cms';
import { expect, test } from './support/guard';

/**
 * 12B-1 (A-001), the `otp-off` project (playwright.config.ts): `/version` reports the log OTP
 * driver, as a stack without SMS does, so no one-time code reaches anyone. A new email or mobile
 * number can't be proved online then: the profile says so and never offers the code step. Runs
 * after every other project, and switches back at the end.
 */
test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ request }) => {
  await setScenario(request, { otp: 'log' });
});

test.afterAll(async ({ request }) => {
  await setScenario(request, { otp: 'sms' });
});

test.describe('one-time codes off, without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('a new email can’t be proved online: said at the field, the name still saved (A-001)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signInByApi(page, shopper);
    await page.goto('/account/profile');
    await page.getByLabel('Full name').fill('Meera R. Iyer');
    const email = page.getByLabel('Email', { exact: true });
    await email.fill(`e2e-new-${randomUUID().slice(0, 12)}@example.com`);
    await page.getByRole('button', { name: 'Save my details' }).click();
    await expect(page).toHaveURL(/\/account\/profile\?problem=contact-change-off&field=email$/);
    await expect(page.locator('#profile-problem')).toHaveText(
      'Changing your email or mobile number isn’t available online right now. Please contact us and we’ll help.',
    );
    await expect(email).toHaveValue(shopper.email);
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Full name')).toHaveValue('Meera R. Iyer');
    await expect(page.locator('[data-contact-step]')).toHaveCount(0);

    // A code step's address leads nowhere while codes are off.
    await page.goto(`/account/profile?confirm=email&email=${encodeURIComponent('x@example.com')}`);
    await expect(page.locator('[data-contact-step]')).toHaveCount(0);
  });

  test('closing the account asks for the password only: no code is offered (BC-29)', async ({
    page,
    request,
  }) => {
    await signInByApi(page, await createCustomer(request));
    await page.goto('/account/security/close');
    await expect(page.getByLabel('Your password', { exact: true })).toBeVisible();
    await expect(page.locator('[data-close-code]')).toHaveCount(0);
    await page.goto('/account/security/close?step=code&done=close-code');
    await expect(page.getByLabel('Code', { exact: true })).toHaveCount(0);
    await expect(page.locator('[data-page-notice]')).toHaveCount(0);
    await expect(page.getByLabel('Your password', { exact: true })).toBeVisible();
  });

  test('an account without a password can’t be closed online then: how to reach us (BC-43)', async ({
    page,
    request,
  }) => {
    const shopper = await createCustomer(request);
    await signInByApi(page, shopper);
    await steerAccount(request, { email: shopper.email, dropPassword: true });
    await page.goto('/account/security/close');
    const ways = page.locator('[data-close-account] [data-contact-us]');
    await expect(ways.locator('p')).toHaveText(
      'Closing an account without a password isn’t available online right now. Please contact us and we’ll help.',
    );
    await expect(ways.getByRole('link', { name: 'WhatsApp us' })).toBeVisible();
    await expect(page.getByLabel('Your password', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Close my account' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Send me a code' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Keep my account' })).toBeVisible();
  });
});
