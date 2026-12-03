import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { cartRoutes, catalogRoutes, wishlistRoutes } from './endpoints';
import { personalRequest, sessionFrom } from './personal';

vi.mock('next/headers', () => ({ cookies: vi.fn(), headers: vi.fn() }));

const API = 'http://127.0.0.1:7999/api/v1';
const GUEST = 'AbCdEfGhIjKlMnOpQrStUv.1798908102486.c2lnbmF0dXJlLXZhbHVlLXNpZ25lZA';
const jar = (pairs: Record<string, string>) =>
  Object.entries(pairs).map(([name, value]) => ({ name, value }));

describe('sessionFrom', () => {
  it('keeps only the API’s session cookies, never the refresh cookie or anything else', () => {
    const session = sessionFrom(
      jar({
        cw_cart: GUEST,
        cw_cus_at: 'eyJhbGciOi.payload.sig',
        cw_cus_csrf: 'csrf-token-value',
        cw_cus_rt: 'refresh-token-never-forwarded',
        _ga: 'GA1.2.3',
        'cw:pincode': '560001',
      }),
      '203.0.113.9, 10.0.0.2',
    );
    expect(session.cookie).toBe(
      `cw_cart=${GUEST}; cw_cus_at=eyJhbGciOi.payload.sig; cw_cus_csrf=csrf-token-value`,
    );
    expect(session.csrf).toBe('csrf-token-value');
    expect(session.forwardedFor).toBe('203.0.113.9, 10.0.0.2');
  });

  it('is empty for a fresh visitor; a CSRF cookie without a session is not sent', () => {
    expect(sessionFrom(jar({ cw_cus_csrf: 'orphan', other: 'x' }))).toEqual({
      cookie: null,
      csrf: null,
      forwardedFor: null,
    });
    expect(sessionFrom(jar({ cw_cart: GUEST }), 'not an address; evil').forwardedFor).toBeNull();
  });

  it('drops a cookie value that could smuggle another header', () => {
    expect(sessionFrom(jar({ cw_cart: 'x\r\nset-cookie: y' })).cookie).toBeNull();
  });
});

describe('personalRequest', () => {
  it('sends the shopper’s cookies uncached, echoes CSRF on writes and returns Set-Cookie', async () => {
    let seen: Headers | null = null;
    server.use(
      http.patch(`${API}/cart/items/:lineId`, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json(
          { success: true, data: { id: 'cart-1' }, meta: null },
          // A path no later request matches: MSW keeps response cookies for later requests.
          { headers: { 'set-cookie': `cw_cart=${GUEST}; Path=/relayed; HttpOnly; SameSite=Lax` } },
        );
      }),
    );
    const session = sessionFrom(
      jar({ cw_cart: GUEST, cw_cus_at: 'a.b.c', cw_cus_csrf: 'tok' }),
      '203.0.113.9',
    );
    const result = await personalRequest(cartRoutes.updateItem, session, {
      params: { lineId: 'line-1' },
      body: { qty: 2 },
    });
    expect(result.data).toEqual({ id: 'cart-1' });
    expect(result.setCookies).toEqual([`cw_cart=${GUEST}; Path=/relayed; HttpOnly; SameSite=Lax`]);
    const headers = seen as unknown as Headers;
    expect(headers.get('cookie')).toBe(`cw_cart=${GUEST}; cw_cus_at=a.b.c; cw_cus_csrf=tok`);
    expect(headers.get('x-csrf-token')).toBe('tok');
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.9');
    expect(headers.get('authorization')).toBeNull();
  });

  it('a guest sends no CSRF header (the API needs none) and a read sends none either', async () => {
    const seen: Headers[] = [];
    server.use(
      http.get(`${API}/wishlists`, ({ request }) => {
        seen.push(request.headers);
        return HttpResponse.json({ success: true, data: [], meta: null });
      }),
    );
    await personalRequest(wishlistRoutes.list, sessionFrom(jar({ cw_cart: GUEST })));
    expect(seen[0]?.get('cookie')).toBe(`cw_cart=${GUEST}`);
    expect(seen[0]?.get('x-csrf-token')).toBeNull();
  });

  it('refuses anything but the cart and wishlist endpoints', async () => {
    await expect(
      personalRequest(catalogRoutes.product, sessionFrom([]), { params: { slug: 'x' } }),
    ).rejects.toThrow('Not a shopper endpoint');
    await expect(personalRequest(cartRoutes.merge, sessionFrom([]))).rejects.toThrow(
      'Not a shopper endpoint',
    );
  });

  it('turns the API’s error envelope into an ApiError (a 409 conflict keeps its code)', async () => {
    server.use(
      http.patch(`${API}/cart/items/:lineId`, () =>
        HttpResponse.json(
          {
            success: false,
            error: { code: 'CART_CONFLICT', message: 'x', details: { lineId: 'l' }, traceId: 't' },
          },
          { status: 409 },
        ),
      ),
    );
    await expect(
      personalRequest(cartRoutes.updateItem, sessionFrom(jar({ cw_cart: GUEST })), {
        params: { lineId: 'l' },
        body: { qty: 3 },
      }),
    ).rejects.toMatchObject({ status: 409, code: 'CART_CONFLICT' });
  });
});
