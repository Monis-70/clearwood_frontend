import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import {
  catalogRoutes,
  checkoutRoutes,
  contentRoutes,
  pricingRoutes,
  systemRoutes,
} from './endpoints';
import { ApiError } from './errors';
import { proxyGet } from './proxy-client';
import {
  FAILED_READ_LIFE,
  forgetKeptAnswers,
  SERVER_TIMEOUT_MS,
  sendFromServer,
  serverGet,
  serverGetOrNull,
} from './server';

const cacheCalls = vi.hoisted(() => ({ life: [] as unknown[], tags: [] as string[][] }));
vi.mock('next/cache', () => ({
  cacheLife: (profile: unknown) => cacheCalls.life.push(profile),
  cacheTag: (...tags: string[]) => cacheCalls.tags.push(tags),
}));

const API = 'http://127.0.0.1:7999/api/v1';
const ok = (data: unknown, meta: unknown = null) =>
  HttpResponse.json({ success: true, data, meta });
const apiError = (status: number, code: string) =>
  HttpResponse.json({ success: false, error: { code, message: 'x', traceId: 't-1' } }, { status });

beforeEach(() => {
  cacheCalls.life.length = 0;
  cacheCalls.tags.length = 0;
});

describe('server client', () => {
  it('never sends a route behind a named limiter: it counts per shopper (13A, D81)', async () => {
    // No handler: a request would fail the test (src/tests/msw.ts).
    await expect(
      sendFromServer(checkoutRoutes.trackShipment, { params: { awb: 'FX000118IN' } }),
    ).rejects.toThrow('named limiter');
    await expect(
      serverGet(checkoutRoutes.trackShipment, { params: { awb: 'FX000118IN' } }),
    ).rejects.toThrow('named limiter');
    await expect(
      proxyGet('http://127.0.0.1:7999', pricingRoutes.pincode, { pincode: '560001' }),
    ).rejects.toThrow('named limiter');
  });

  it('sends only anonymous headers: never a cookie or Authorization', async () => {
    const seen: Headers[] = [];
    server.use(
      http.get(`${API}/settings/public`, ({ request }) => {
        seen.push(request.headers);
        return ok({ 'site.name': 'ClearWood' });
      }),
    );
    const result = await sendFromServer(systemRoutes.settings);
    expect(result.data).toEqual({ 'site.name': 'ClearWood' });
    const headers = seen[0];
    expect(headers?.get('cookie')).toBeNull();
    expect(headers?.get('authorization')).toBeNull();
    expect(headers?.get('x-csrf-token')).toBeNull();
    expect(headers?.get('x-cw-internal')).toBeNull();
    expect(headers?.get('accept')).toBe('application/json');
    expect(headers?.get('x-request-id')).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it('fills path params once and serializes the query', async () => {
    let url = '';
    server.use(
      http.get(`${API}/catalog/products/:slug`, ({ request }) => {
        url = request.url;
        return ok({ slug: 'x' });
      }),
    );
    await sendFromServer(catalogRoutes.product, {
      params: { slug: 'teak bed/king' },
      query: { include: ['a', 'b'], empty: '' },
    });
    expect(url).toBe(`${API}/catalog/products/teak%20bed%2Fking?include=a%2Cb`);
  });

  it('tells the API the device class through the user agent', async () => {
    const agents: string[] = [];
    server.use(
      http.get(`${API}/content/announcement`, ({ request }) => {
        agents.push(request.headers.get('user-agent') ?? '');
        return ok(null);
      }),
    );
    await sendFromServer(contentRoutes.announcement, { device: 'mobile' });
    await sendFromServer(contentRoutes.announcement, { device: 'desktop' });
    const backendRegex = /mobile|android|iphone|ipad/i;
    expect(backendRegex.test(agents[0] ?? '')).toBe(true);
    expect(backendRegex.test(agents[1] ?? '')).toBe(false);
  });

  it('retries a GET once on 503, with a fresh request id', async () => {
    const ids: string[] = [];
    server.use(
      http.get(`${API}/catalog/categories/tree`, ({ request }) => {
        ids.push(request.headers.get('x-request-id') ?? '');
        return ids.length === 1 ? apiError(503, 'UNAVAILABLE') : ok([]);
      }),
    );
    const result = await sendFromServer(catalogRoutes.tree);
    expect(result.data).toEqual([]);
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it.each([404, 429, 500, 400])('never retries a %i', async (status) => {
    let calls = 0;
    server.use(
      http.get(`${API}/catalog/categories/tree`, () => {
        calls += 1;
        return apiError(status, 'NOPE');
      }),
    );
    await expect(sendFromServer(catalogRoutes.tree)).rejects.toMatchObject({ status });
    expect(calls).toBe(1);
  });

  it('gives up after one retry and reports a typed error', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/catalog/categories/tree`, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );
    const failure = sendFromServer(catalogRoutes.tree);
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(calls).toBe(2);
  });

  describe('timeout', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('aborts after the timeout and does not retry', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      let calls = 0;
      server.use(
        http.get(`${API}/catalog/categories/tree`, async ({ request }) => {
          calls += 1;
          await new Promise((_resolve, reject) => {
            request.signal.addEventListener('abort', () => reject(new Error('aborted')));
          });
          return ok([]);
        }),
      );
      const failure = sendFromServer(catalogRoutes.tree);
      const assertion = expect(failure).rejects.toMatchObject({ status: 0, code: 'TIMEOUT' });
      await vi.advanceTimersByTimeAsync(SERVER_TIMEOUT_MS + 10);
      await assertion;
      expect(calls).toBe(1);
    });
  });

  it('caches reads with the endpoint TTL and filled tags', async () => {
    server.use(http.get(`${API}/navigation/:key`, () => ok({ key: 'MAIN', items: [] })));
    const result = await serverGet(systemRoutes.navigation, { params: { key: 'MAIN' } });
    expect(result.data).toEqual({ key: 'MAIN', items: [] });
    expect(cacheCalls.life).toEqual([{ stale: 300, revalidate: 300, expire: 3600 }]);
    expect(cacheCalls.tags).toEqual([['nav', 'nav:MAIN']]);
  });

  it('turns a 404 into null for optional reads and into an ApiError otherwise', async () => {
    server.use(http.get(`${API}/navigation/:key`, () => apiError(404, 'NOT_FOUND')));
    await expect(
      serverGetOrNull(systemRoutes.navigation, { params: { key: 'MOBILE' } }),
    ).resolves.toBeNull();
    await expect(
      serverGet(systemRoutes.navigation, { params: { key: 'MOBILE' } }),
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  describe('a failed cached read (14A Q6, D88)', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('is kept briefly as a value and thrown only outside the cache', async () => {
      server.use(http.get(`${API}/navigation/:key`, () => apiError(500, 'INTERNAL_ERROR')));
      await expect(
        serverGet(systemRoutes.navigation, { params: { key: 'FAILING' } }),
      ).rejects.toMatchObject({ status: 500, code: 'INTERNAL_ERROR' });
      // Not a missing menu: an optional read still says the API failed.
      await expect(
        serverGetOrNull(systemRoutes.navigation, { params: { key: 'FAILING' } }),
      ).rejects.toMatchObject({ status: 500 });
      expect(cacheCalls.life).toContainEqual(FAILED_READ_LIFE);
    });

    it('serves the last answer instead, within the read’s own expire', async () => {
      let calls = 0;
      server.use(
        http.get(`${API}/navigation/:key`, () => {
          calls += 1;
          return calls === 1 ? ok({ key: 'BLIP', items: [] }) : apiError(503, 'UNAVAILABLE');
        }),
      );
      const options = { params: { key: 'BLIP' } };
      await expect(serverGet(systemRoutes.navigation, options)).resolves.toMatchObject({
        data: { key: 'BLIP' },
      });
      await expect(serverGet(systemRoutes.navigation, options)).resolves.toMatchObject({
        data: { key: 'BLIP' },
      });
      expect(cacheCalls.life.at(-1)).toEqual(FAILED_READ_LIFE);

      // Past the read's expire (3600 s for a 300 s menu), the failure is said, not the old answer.
      const now = performance.now();
      vi.spyOn(performance, 'now').mockReturnValue(now + 3_601_000);
      await expect(serverGet(systemRoutes.navigation, options)).rejects.toMatchObject({
        status: 503,
      });
    });

    it('is not covered by an answer whose tag was revalidated since', async () => {
      let calls = 0;
      server.use(
        http.get(`${API}/navigation/:key`, () => {
          calls += 1;
          return calls === 1 ? ok({ key: 'CHANGED', items: [] }) : apiError(500, 'INTERNAL_ERROR');
        }),
      );
      const options = { params: { key: 'CHANGED' } };
      await serverGet(systemRoutes.navigation, options);
      forgetKeptAnswers(['nav:CHANGED']);
      await expect(serverGet(systemRoutes.navigation, options)).rejects.toMatchObject({
        status: 500,
      });
    });
  });

  it('refuses to read customer data or mutate from the server', async () => {
    const { accountRoutes, cartRoutes } = await import('./endpoints');
    await expect(serverGet(accountRoutes.orders)).rejects.toThrow('never read on the server');
    await expect(serverGet(cartRoutes.addItem)).rejects.toThrow('only reads');
  });
});

describe('internal token', () => {
  it('is sent only when configured', async () => {
    vi.resetModules();
    vi.stubEnv('CLEARWOOD_INTERNAL_TOKEN', 'internal-token-1234567890-abcdefghij');
    const fresh = await import('./server');
    let token: string | null = null;
    server.use(
      http.get(`${API}/settings/public`, ({ request }) => {
        token = request.headers.get('x-cw-internal');
        return ok({});
      }),
    );
    await fresh.sendFromServer(systemRoutes.settings);
    expect(token).toBe('internal-token-1234567890-abcdefghij');
  });
});
