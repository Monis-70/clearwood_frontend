import { randomUUID } from 'node:crypto';

import type { APIRequestContext, BrowserContext, Page } from '@playwright/test';

import { FAKE_API } from './cms';
import { expect } from './guard';

/** Prompt 09 fixtures (e2e/fake-api/cart.ts). */
export const LOUNGE = 'fixture-card-1'; // ₹18,999, Walnut · Linen, in stock
export const SOFA = 'fixture-card-6'; // ₹74,500, 3-seater, made to order (21 days)
export const SHELF = 'fixture-card-3'; // ₹12,990, in stock
export const TABLE = 'fixture-card-2'; // ₹42,500, low stock

/** Adds through the storefront's same-origin `/api/v1` (the context keeps `cw_cart`). */
export async function add(page: Page, slug: string, qty = 1) {
  const response = await page.request.post('/api/v1/cart/items', {
    headers: { 'idempotency-key': randomUUID() },
    data: { slug, qty },
  });
  expect(response.status(), `add ${slug}`).toBe(201);
}

/**
 * 14A: React has hydrated the cart, so the next key press reaches its runtime (which keeps the
 * keyboard where it was) and not the browser's plain form, whose answer is a new page: a test of
 * focus that presses a key right after the page loads raced hydration on a busy machine (D66).
 * React marks every node it hydrates with its own `__react…` keys.
 */
export async function cartHydrated(page: Page) {
  await page.waitForFunction(() => {
    const view = document.querySelector('[data-cart-view]');
    return view !== null && Object.keys(view).some((key) => key.startsWith('__react'));
  });
}

/**
 * Saves pieces to the default wishlist of whoever `request` is (a page's `page.request`, or a
 * separate guest): the first read creates the list and the guest session, like the API.
 */
export async function save(request: APIRequestContext, slugs: string[]): Promise<string> {
  const lists = (await (await request.get('/api/v1/wishlists')).json()) as {
    data: Array<{ id: string }>;
  };
  const id = lists.data[0]?.id ?? '';
  for (const slug of slugs) {
    const response = await request.post(`/api/v1/wishlists/${id}/items`, { data: { slug } });
    expect(response.status(), `save ${slug}`).toBe(201);
  }
  return id;
}

/** Shares a list; returns its token. */
export async function share(request: APIRequestContext, listId: string): Promise<string> {
  const response = await request.post(`/api/v1/wishlists/${listId}/share`);
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { data: { shareToken: string } }).data.shareToken;
}

async function cartCookie(context: BrowserContext): Promise<string> {
  const cookie = (await context.cookies()).find((entry) => entry.name === 'cw_cart');
  if (!cookie) throw new Error('no cw_cart cookie yet');
  return cookie.value;
}

/** Steers this test's own cart in the fake API (stock, price, availability, a lost race). */
export async function steer(request: APIRequestContext, context: BrowserContext, change: object) {
  const response = await request.post(`${FAKE_API}/__cart`, {
    data: { cart: await cartCookie(context), ...change },
  });
  expect(response.ok()).toBe(true);
}
