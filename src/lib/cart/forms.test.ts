import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { handleForm, isSameOrigin } from './forms';

const GUEST = 'AbCdEfGhIjKlMnOpQrStUv.1798908102486.c2lnbmF0dXJlLXZhbHVlLXNpZ25lZA';
vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => [{ name: 'cw_cart', value: GUEST }] }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
}));

const API = 'http://127.0.0.1:7999/api/v1';
const form = (fields: Record<string, string>, site = 'same-origin') =>
  new Request('http://localhost:3001/_cw/cart/x', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': site,
    },
    body: new URLSearchParams(fields).toString(),
  });

describe('isSameOrigin', () => {
  it('trusts Sec-Fetch-Site, else compares Origin with the host', () => {
    expect(isSameOrigin(new Headers({ 'sec-fetch-site': 'same-origin' }))).toBe(true);
    expect(isSameOrigin(new Headers({ 'sec-fetch-site': 'cross-site' }))).toBe(false);
    expect(
      isSameOrigin(new Headers({ origin: 'https://shop.example', host: 'shop.example' })),
    ).toBe(true);
    expect(
      isSameOrigin(new Headers({ origin: 'https://evil.example', host: 'shop.example' })),
    ).toBe(false);
    expect(isSameOrigin(new Headers({ host: 'shop.example' }))).toBe(false);
  });
});

describe('handleForm (no-JavaScript PRG)', () => {
  it('refuses a cross-site post without calling the API', async () => {
    const response = await handleForm(
      form({ lineId: 'l1', qty: '2' }, 'cross-site'),
      'cart',
      'quantity',
    );
    expect(response.status).toBe(403);
  });

  it('calls the API as this shopper, relays its cookie, and answers 303 with the result', async () => {
    let seen: { cookie: string | null; ifMatch: string | null; body: unknown } | null = null;
    server.use(
      http.patch(`${API}/cart/items/l1`, async ({ request }) => {
        seen = {
          cookie: request.headers.get('cookie'),
          ifMatch: request.headers.get('if-match'),
          body: await request.json(),
        };
        return HttpResponse.json(
          { success: true, data: { lines: [] }, meta: null },
          { headers: { 'set-cookie': `cw_cart=${GUEST}; Path=/never; HttpOnly; SameSite=Lax` } },
        );
      }),
    );
    const response = await handleForm(
      form({ lineId: 'l1', qty: '2', version: '4' }),
      'cart',
      'quantity',
    );
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/cart?done=quantity');
    expect(response.headers.get('set-cookie')).toContain('cw_cart=');
    // The version the page rendered rides as If-Match: a stale tab's form is refused (BC-24).
    expect(seen).toEqual({ cookie: `cw_cart=${GUEST}`, ifMatch: '"4"', body: { qty: 2 } });
  });

  it('a refused coupon, a conflict and bad fields come back as problems', async () => {
    server.use(
      http.post(`${API}/cart/coupon`, () =>
        HttpResponse.json({
          success: true,
          data: { coupon: { code: 'OLD', applied: false, rejectionCode: 'EXPIRED' } },
          meta: null,
        }),
      ),
      http.delete(`${API}/cart/items/l2`, () =>
        HttpResponse.json(
          { success: false, error: { code: 'CART_CONFLICT', message: 'x', traceId: 't' } },
          { status: 409 },
        ),
      ),
    );
    const coupon = await handleForm(form({ code: 'OLD' }), 'cart', 'coupon');
    expect(coupon.headers.get('location')).toBe('/cart?problem=coupon-EXPIRED');
    const conflict = await handleForm(form({ lineId: 'l2' }), 'cart', 'remove');
    expect(conflict.headers.get('location')).toBe('/cart?problem=conflict');
    const invalid = await handleForm(form({ pincode: '12' }), 'cart', 'pincode');
    expect(invalid.headers.get('location')).toBe('/cart?problem=pincode');
  });

  it('wishlist actions return to the list they acted on', async () => {
    server.use(
      http.post(`${API}/wishlists/w1/share`, () =>
        HttpResponse.json({ success: true, data: { shareToken: 'abcdefghijklmnop' }, meta: null }),
      ),
    );
    const response = await handleForm(form({ wishlistId: 'w1' }), 'wishlist', 'share');
    expect(response.headers.get('location')).toBe('/wishlist?done=shared#list-w1');
  });
});
