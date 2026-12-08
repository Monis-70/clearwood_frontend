import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { browserRequest, newIdempotencyKey, parseRateLimit, readCookie } from './browser';
import { cartRoutes, catalogRoutes, contentRoutes } from './endpoints';

const ORIGIN = 'http://localhost:3001';
const ok = (data: unknown, init?: ResponseInit) =>
  HttpResponse.json({ success: true, data, meta: null }, init);

describe('browser client', () => {
  it('calls the same-origin /api/v1 path', async () => {
    let seen = '';
    server.use(
      http.get(`${ORIGIN}/api/v1/cart`, ({ request }) => {
        seen = request.url;
        return ok({ lines: [] });
      }),
    );
    const result = await browserRequest(cartRoutes.get);
    expect(seen).toBe(`${ORIGIN}/api/v1/cart`);
    expect(result.data).toEqual({ lines: [] });
  });

  it('echoes the CSRF cookie on protected mutations, only when it exists', async () => {
    const tokens: Array<string | null> = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/enquiries`, ({ request }) => {
        tokens.push(request.headers.get('x-csrf-token'));
        return ok({ reference: 'ENQ-1' }, { status: 201 });
      }),
    );
    await browserRequest(contentRoutes.enquiry, { body: { formKey: 'bulk' } });
    document.cookie = 'cw_cus_csrf=csrf-value-1; path=/';
    // A signed-in shopper with a fresh session (D54): no refresh before the call.
    window.localStorage.setItem('cw:session', `${Date.now() + 600_000}:${Date.now()}`);
    await browserRequest(contentRoutes.enquiry, { body: { formKey: 'bulk' } });
    expect(tokens).toEqual([null, 'csrf-value-1']);
    document.cookie = 'cw_cus_csrf=; max-age=0; path=/';
    window.localStorage.removeItem('cw:session');
  });

  it('requires an idempotency key where the route accepts one and reuses it on retry', async () => {
    const keys: Array<string | null> = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/cart/items`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return keys.length === 1
          ? HttpResponse.json(
              { success: false, error: { code: 'UNAVAILABLE', message: 'x' } },
              { status: 503 },
            )
          : ok({ lines: [1] });
      }),
    );
    await expect(browserRequest(cartRoutes.addItem, { body: {} })).rejects.toThrow(
      'needs an idempotency key',
    );
    const key = newIdempotencyKey();
    // A mutation is never retried automatically: the first call fails, the shopper retries.
    await expect(
      browserRequest(cartRoutes.addItem, { body: { variantId: 1 }, idempotencyKey: key }),
    ).rejects.toMatchObject({ status: 503 });
    await browserRequest(cartRoutes.addItem, { body: { variantId: 1 }, idempotencyKey: key });
    expect(keys).toEqual([key, key]);
    expect(key.length).toBeGreaterThanOrEqual(8);
  });

  it('waits out the API’s short Retry-After once, for a read or a write with its key (774208c)', async () => {
    const unreachable = () =>
      HttpResponse.json(
        { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'x' } },
        { status: 503, headers: { 'retry-after': '0' } },
      );
    const keys: Array<string | null> = [];
    let enquiries = 0;
    server.use(
      http.post(`${ORIGIN}/api/v1/cart/items`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return keys.length === 1 ? unreachable() : ok({ lines: [1] });
      }),
      http.post(`${ORIGIN}/api/v1/enquiries`, () => {
        enquiries += 1;
        return unreachable();
      }),
    );
    const key = newIdempotencyKey();
    const added = await browserRequest(cartRoutes.addItem, {
      body: { variantId: 1 },
      idempotencyKey: key,
    });
    expect(added.data).toEqual({ lines: [1] });
    expect(keys).toEqual([key, key]);
    // A write without a key is never sent twice: the shopper is told, and tries again.
    await expect(
      browserRequest(contentRoutes.enquiry, { body: { formKey: 'bulk' } }),
    ).rejects.toMatchObject({ status: 503, code: 'SERVICE_UNAVAILABLE' });
    expect(enquiries).toBe(1);
  });

  it('names the cart version it acted on as If-Match, only when given one (BC-24)', async () => {
    const seen: Array<string | null> = [];
    server.use(
      http.delete(`${ORIGIN}/api/v1/cart/items/l1`, ({ request }) => {
        seen.push(request.headers.get('if-match'));
        return ok({ lines: [] });
      }),
    );
    await browserRequest(cartRoutes.removeItem, { params: { lineId: 'l1' }, ifMatch: 0 });
    await browserRequest(cartRoutes.removeItem, { params: { lineId: 'l1' } });
    expect(seen).toEqual(['"0"', null]);
  });

  it('retries a GET once on a gateway failure', async () => {
    let calls = 0;
    server.use(
      http.get(`${ORIGIN}/api/v1/catalog/categories/tree`, () => {
        calls += 1;
        return calls === 1 ? new HttpResponse('bad gateway', { status: 502 }) : ok([]);
      }),
    );
    await browserRequest(catalogRoutes.tree);
    expect(calls).toBe(2);
  });

  it('reports offline instead of retrying when the browser is offline', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    let calls = 0;
    server.use(
      http.get(`${ORIGIN}/api/v1/cart`, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    await expect(browserRequest(cartRoutes.get)).rejects.toMatchObject({ code: 'OFFLINE' });
    expect(calls).toBe(1);
    online.mockRestore();
  });

  it('passes a caller abort through untouched', async () => {
    server.use(
      http.get(`${ORIGIN}/api/v1/cart`, async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
        return ok({});
      }),
    );
    const controller = new AbortController();
    const request = browserRequest(cartRoutes.get, { signal: controller.signal });
    controller.abort();
    await expect(request).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('reads rate-limit headers in both standard shapes', async () => {
    expect(parseRateLimit(new Headers({ ratelimit: 'limit=10, remaining=7, reset=42' }))).toEqual({
      limit: 10,
      remaining: 7,
      resetSeconds: 42,
    });
    expect(
      parseRateLimit(new Headers({ 'ratelimit-limit': '10', 'ratelimit-remaining': '0' })),
    ).toEqual({ limit: 10, remaining: 0, resetSeconds: null });
    expect(parseRateLimit(new Headers())).toBeNull();

    server.use(
      http.get(`${ORIGIN}/api/v1/cart/summary`, () =>
        ok({ count: 0 }, { headers: { ratelimit: 'limit=60, remaining=59, reset=60' } }),
      ),
    );
    const result = await browserRequest(cartRoutes.summary);
    expect(result.rateLimit).toEqual({ limit: 60, remaining: 59, resetSeconds: 60 });
  });

  it('reads cookies by exact name', () => {
    document.cookie = 'cw_cus_csrf_old=nope; path=/';
    document.cookie = 'cw_cus_csrf=a%20b; path=/';
    expect(readCookie('cw_cus_csrf')).toBe('a b');
    expect(readCookie('missing')).toBeNull();
  });
});
