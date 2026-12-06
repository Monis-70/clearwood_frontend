import type { APIRequestContext, Page } from '@playwright/test';

import { FAKE_API } from './cms';
import { expect } from './guard';

/** Prompt 11: checkout on the fake API (e2e/fake-api/checkout.ts). */
export const REVIEW = /\/checkout\/(chk[0-9a-f]+)$/;
export const PLACED = /\/checkout\/chk[0-9a-f]+\/placed\?order=CW%2F2026-27%2F\d{6}$/;
export const MEERA = { email: 'meera@example.com', mobile: '98123 45678' };

export const delivery = (page: Page) => page.locator('section[aria-labelledby="delivery-title"]');
export const placeButton = (page: Page) => page.locator('[data-place-form]').getByRole('button');

/** A guest's contact and delivery address (the fake serves 560001 with cash on delivery). */
export async function fillGuest(page: Page, pincode = '560001') {
  await page.getByLabel('Email', { exact: true }).fill(MEERA.email);
  await page.getByLabel('Mobile number', { exact: true }).fill(MEERA.mobile);
  const address = delivery(page);
  await address.getByLabel('Full name').fill('Meera Iyer');
  await address.getByLabel('Pincode').fill(pincode);
  await address.getByLabel('House, flat, building and street').fill('7 Lavelle Road');
  await address.getByLabel('City').fill('Bengaluru');
  await address.getByLabel('State').selectOption('KA');
}

/** A guest's details through the form; resolves on the review with its session id. */
export async function guestReview(page: Page, pincode = '560001'): Promise<string> {
  await page.goto('/checkout');
  await fillGuest(page, pincode);
  await page.getByRole('button', { name: 'Continue to review' }).click();
  await page.waitForURL(REVIEW);
  return REVIEW.exec(new URL(page.url()).pathname)?.[1] ?? '';
}

/** Steers one checkout session in the fake API; answers its order number and counts. */
export async function steerCheckout(
  request: APIRequestContext,
  session: string,
  change: object = {},
) {
  const response = await request.post(`${FAKE_API}/__checkout`, { data: { session, ...change } });
  expect(response.ok(), JSON.stringify(change)).toBe(true);
  return (
    (await response.json()) as {
      data: { orderNumber: string | null; orders: number; places: number };
    }
  ).data;
}
