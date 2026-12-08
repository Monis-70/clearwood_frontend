import { randomUUID } from 'node:crypto';

import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';

import { FAKE_API } from './cms';
import { expect } from './guard';

/** Prompt 10 fixtures (e2e/fake-api/account.ts). */
export const ASHA = { email: 'asha@example.com', password: 'fixture-password-1' };
export const FIXTURE_ORDER = 'CW/2026-27/000123';
export const NEW_PASSWORD = 'Walnut-Lounge-2026';

export interface Credentials {
  email: string;
  password: string;
}

/** Steers the fake API's customers, or reads its outbox (`POST /__account`). */
export async function steerAccount(request: APIRequestContext, body: object) {
  const response = await request.post(`${FAKE_API}/__account`, { data: body });
  expect(response.ok(), JSON.stringify(body)).toBe(true);
  return ((await response.json()) as { data: Record<string, unknown> }).data;
}

/** What the fake API "sent" to an email or a number (a reset token, an OTP code). */
export async function outbox(request: APIRequestContext, destination: string): Promise<string> {
  const { message } = await steerAccount(request, { outbox: destination });
  expect(typeof message, `outbox for ${destination}`).toBe('string');
  return message as string;
}

/**
 * A customer of this test's own, registered through another request context (so the page stays
 * a guest until it signs in): parallel tests never share a cart, a list or a password.
 */
export async function createCustomer(request: APIRequestContext): Promise<Credentials> {
  const email = `e2e-${randomUUID().slice(0, 12)}@example.com`;
  const response = await request.post(`${FAKE_API}/api/v1/auth/register`, {
    data: { name: 'Meera Iyer', email, password: NEW_PASSWORD },
  });
  expect(response.status(), 'register').toBe(201);
  return { email, password: NEW_PASSWORD };
}

/** Signs in through the login page; resolves once the page has left it. */
export async function signIn(page: Page, who: Credentials = ASHA, next?: string) {
  await page.goto(`/account/login${next ? `?${new URLSearchParams({ next }).toString()}` : ''}`);
  await page.getByLabel('Email or mobile number').fill(who.email);
  await page.getByLabel('Password', { exact: true }).fill(who.password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL((url) => url.pathname !== '/account/login');
}

/**
 * 12A A4: signs the page's browser in through the API, for tests whose subject is not the sign-in
 * form (it has its own tests): the cookies land on the storefront's origin.
 */
export async function signInByApi(page: Page, who: Credentials = ASHA) {
  const response = await page.request.post('/api/v1/auth/login', {
    data: { identifier: who.email, password: who.password },
  });
  expect(response.ok(), `sign in ${who.email}`).toBe(true);
}

/**
 * 13B (BC-43): a customer a one-time code made (no password, `hasPassword` false), signed in on
 * the page's browser through the API; its email.
 */
export async function signInByCodeApi(page: Page, request: APIRequestContext): Promise<string> {
  const email = `e2e-code-${randomUUID().slice(0, 12)}@example.com`;
  const asked = await page.request.post('/api/v1/auth/otp/request', {
    data: { email, purpose: 'LOGIN' },
  });
  expect(asked.ok(), `a code for ${email}`).toBe(true);
  const verified = await page.request.post('/api/v1/auth/otp/verify', {
    data: { destination: email, code: await outbox(request, email), purpose: 'LOGIN' },
  });
  expect(verified.ok(), `sign in ${email} with its code`).toBe(true);
  return email;
}

/** 12A A4: an address in the signed-in customer's book, through the API; its id. */
export async function addAddressByApi(page: Page): Promise<string> {
  const csrf = await cookie(page.context(), 'cw_cus_csrf');
  const response = await page.request.post('/api/v1/me/addresses', {
    headers: { 'idempotency-key': randomUUID(), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
    data: {
      fullName: 'Meera Iyer',
      phone: '9812345678',
      line1: '7 Lavelle Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      stateCode: 'KA',
      pincode: '560001',
    },
  });
  expect(response.status(), 'add an address').toBe(201);
  return ((await response.json()) as { data: { id: string } }).data.id;
}

export async function cookie(context: BrowserContext, name: string): Promise<string | null> {
  return (await context.cookies()).find((entry) => entry.name === name)?.value ?? null;
}

/** BC-9: an order of this test's own customer, in the status it needs (the fake's control). */
export async function addOrder(
  request: APIRequestContext,
  email: string,
  status: 'CONFIRMED' | 'PENDING_PAYMENT' | 'SHIPPED',
  placedHoursAgo = 0,
): Promise<string> {
  const number = `CW/E2E/${randomUUID().slice(0, 8).toUpperCase()}`;
  await steerAccount(request, { email, addOrder: { number, status, placedHoursAgo } });
  return number;
}
