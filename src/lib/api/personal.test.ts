import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { accountRoutes, authRoutes, cartRoutes, catalogRoutes, wishlistRoutes } from './endpoints';
import { anonymousSession, guestSession, personalRequest, sessionFrom } from './personal';

vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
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
    expect(sessionFrom(jar({ cw_cus_csrf: 'orphan', other: 'x' }))).toMatchObject({
      cookie: null,
      csrf: null,
      forwardedFor: null,
      customer: { access: false, refresh: false },
    });
    expect(sessionFrom(jar({ cw_cart: GUEST }), 'not an address; evil').forwardedFor).toBeNull();
  });

  it('notes a refresh cookie (the trap) without ever forwarding it', () => {
    const session = sessionFrom(jar({ cw_cus_rt: 'refresh-token', cw_cus_csrf: 'tok' }));
    expect(session.customer).toEqual({ access: false, refresh: true });
    expect(session.cookie).toBeNull();
  });

  it('drops a cookie value that could smuggle another header', () => {
    expect(sessionFrom(jar({ cw_cart: 'x\r\nset-cookie: y' })).cookie).toBeNull();
  });

  it('keeps the shopper’s address whatever else the chain holds (13A, D81)', () => {
    // nginx appends the real client to whatever the client sent ($proxy_add_x_forwarded_for), and
    // the API (TRUST_PROXY=loopback) reads the chain from the right: junk on the left must not
    // cost the shopper their own address, or they would count in this server's one bucket.
    const chain = (value: string) => sessionFrom([], value).forwardedFor;
    expect(chain('unknown, 203.0.113.9')).toBe('203.0.113.9');
    expect(chain('1.2.3.4:5678, evil;x, 203.0.113.9')).toBe('203.0.113.9');
    expect(chain(`${'9'.repeat(600)}, 203.0.113.9`)).toBe('203.0.113.9');
    expect(chain('2001:db8::1, ::ffff:203.0.113.9 ,10.0.0.2')).toBe(
      '2001:db8::1, ::ffff:203.0.113.9, 10.0.0.2',
    );
    // At most the ten nearest hops travel on.
    const hops = Array.from({ length: 14 }, (_, index) => `198.51.100.${index + 1}`);
    expect(chain(hops.join(', '))).toBe(hops.slice(-10).join(', '));
    expect(chain('unknown')).toBeNull();
    expect(chain('')).toBeNull();
  });
});

describe('guestSession and anonymousSession', () => {
  it('a sign-in carries only the guest cart cookie and the forwarded address (BC-26)', () => {
    const session = sessionFrom(
      jar({ cw_cart: GUEST, cw_cus_at: 'a.b.c', cw_cus_csrf: 'tok' }),
      '203.0.113.9',
    );
    expect(guestSession(session)).toMatchObject({
      cookie: `cw_cart=${GUEST}`,
      csrf: null,
      forwardedFor: '203.0.113.9',
      customer: { access: false, refresh: false },
    });
    expect(guestSession(sessionFrom([]))).toMatchObject({ cookie: null });
  });

  it('an anonymous session keeps only the forwarded address', () => {
    const session = sessionFrom(jar({ cw_cart: GUEST, cw_cus_at: 'a.b.c' }), '203.0.113.9');
    expect(anonymousSession(session)).toMatchObject({
      cookie: null,
      csrf: null,
      forwardedFor: '203.0.113.9',
    });
  });

  it('only a sign-in names the shopper’s browser to the API, so the session knows its device (BC-27)', async () => {
    const CHROME =
      'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
    const agents: Array<string | null> = [];
    const answer = ({ request }: { request: Request }) => {
      agents.push(request.headers.get('user-agent'));
      return HttpResponse.json({ success: true, data: {}, meta: null });
    };
    server.use(http.post(`${API}/auth/login`, answer), http.get(`${API}/auth/me`, answer));
    const session = sessionFrom(jar({ cw_cus_at: 'a.b.c' }), null, CHROME);
    await personalRequest(authRoutes.login, guestSession(session), { body: {} });
    await personalRequest(authRoutes.me, session);
    await personalRequest(authRoutes.me, anonymousSession(session));
    expect(agents).toEqual([
      CHROME,
      'ClearWoodStorefront/1.0 (personal)',
      'ClearWoodStorefront/1.0 (personal)',
    ]);
    // A header that could smuggle another, or none, leaves the storefront's own.
    expect(guestSession(sessionFrom([], null, 'x\r\nx-evil: 1')).userAgent).toBeNull();
    expect(guestSession(sessionFrom([], null, 'a'.repeat(513))).userAgent).toBeNull();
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

  it('never presents the SSR token: a shopper’s call counts against their own limit (BC-5)', async () => {
    vi.resetModules();
    vi.stubEnv('CLEARWOOD_INTERNAL_TOKEN', 'internal-token-1234567890-abcdefghij');
    const fresh = await import('./personal');
    let seen: Headers | null = null;
    server.use(
      http.get(`${API}/wishlists`, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({ success: true, data: [], meta: null });
      }),
    );
    await fresh.personalRequest(
      wishlistRoutes.list,
      fresh.sessionFrom(jar({ cw_cart: GUEST }), '203.0.113.9'),
    );
    const headers = seen as unknown as Headers;
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.9');
    expect(headers.get('x-cw-internal')).toBeNull();
    vi.unstubAllEnvs();
  });

  it('refuses what is not the shopper’s own: the catalog, and refresh (the server never refreshes)', async () => {
    await expect(
      personalRequest(catalogRoutes.product, sessionFrom([]), { params: { slug: 'x' } }),
    ).rejects.toThrow('Not a shopper endpoint');
    await expect(personalRequest(authRoutes.refresh, sessionFrom([]))).rejects.toThrow(
      'Not a shopper endpoint',
    );
    await expect(
      personalRequest(accountRoutes.createAddress, sessionFrom([]), { body: {} }),
    ).rejects.toThrow('needs an idempotency key');
  });

  it('a customer call sends its Idempotency-Key; a gated route waits for /version', async () => {
    let key: string | null = null;
    let forgot = 0;
    server.use(
      http.post(`${API}/me/addresses`, ({ request }) => {
        key = request.headers.get('idempotency-key');
        return HttpResponse.json(
          { success: true, data: { id: 'a1' }, meta: null },
          { status: 201 },
        );
      }),
      http.get(`${API}/version`, () =>
        HttpResponse.json({
          success: true,
          data: { drivers: { mail: 'log', otp: 'log' } },
          meta: null,
        }),
      ),
      http.post(`${API}/auth/forgot-password`, () => {
        forgot += 1;
        return HttpResponse.json({ success: true, data: { sent: true }, meta: null });
      }),
    );
    const customer = sessionFrom(jar({ cw_cus_at: 'a.b.c', cw_cus_csrf: 'tok' }));
    await personalRequest(accountRoutes.createAddress, customer, {
      body: { fullName: 'A' },
      idempotencyKey: 'key-123456',
    });
    expect(key).toBe('key-123456');
    await expect(
      personalRequest(authRoutes.forgotPassword, sessionFrom([]), { body: { email: 'a@b.co' } }),
    ).rejects.toMatchObject({ code: 'CAPABILITY_OFF' });
    expect(forgot).toBe(0);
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
