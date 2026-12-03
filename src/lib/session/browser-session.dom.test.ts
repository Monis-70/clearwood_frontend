import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { browserRequest } from '@/lib/api/browser';
import { cartRoutes } from '@/lib/api/endpoints';
import { server } from '@/tests/msw';

import { ensureSession, navigation, noteSignedIn, SESSION_KEY } from './browser-session';

const ORIGIN = 'http://localhost:3001';
const refreshed = () =>
  HttpResponse.json({
    success: true,
    data: { customer: { id: 'c1' }, tokens: { accessToken: 'x', expiresIn: 900 } },
    meta: null,
  });

beforeEach(() => {
  document.cookie = 'cw_cus_csrf=csrf-1; path=/';
});
afterEach(() => {
  document.cookie = 'cw_cus_csrf=; max-age=0; path=/';
  window.localStorage.clear();
});

describe('ensureSession (lead decisions 4 and 5)', () => {
  it('a guest never refreshes; a fresh session does not either', async () => {
    let calls = 0;
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/refresh`, () => {
        calls += 1;
        return refreshed();
      }),
    );
    document.cookie = 'cw_cus_csrf=; max-age=0; path=/';
    expect(await ensureSession()).toBe('guest');
    document.cookie = 'cw_cus_csrf=csrf-1; path=/';
    noteSignedIn(900);
    expect(await ensureSession()).toBe('customer');
    expect(calls).toBe(0);
  });

  it('refreshes once for every caller in the tab, before a personal call goes out', async () => {
    const order: string[] = [];
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/refresh`, async () => {
        order.push('refresh');
        await new Promise((resolve) => setTimeout(resolve, 20));
        return refreshed();
      }),
      http.get(`${ORIGIN}/api/v1/cart/summary`, () => {
        order.push('summary');
        return HttpResponse.json({ success: true, data: { quantityTotal: 2 }, meta: null });
      }),
    );
    await Promise.all([ensureSession(), ensureSession(), browserRequest(cartRoutes.summary)]);
    expect(order).toEqual(['refresh', 'summary']);
    const [expiresAt] = (window.localStorage.getItem(SESSION_KEY) ?? '').split(':').map(Number);
    expect((expiresAt ?? 0) - Date.now()).toBeGreaterThan(800_000);
  });

  it('"Signing you in…" refreshes unless another tab already did after the page began', async () => {
    let calls = 0;
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/refresh`, () => {
        calls += 1;
        return refreshed();
      }),
    );
    const began = Date.now() - 1_000;
    // The stored expiry says fresh, but the server saw no usable access cookie: refresh anyway.
    window.localStorage.setItem(SESSION_KEY, `${Date.now() + 600_000}:${began - 5_000}`);
    expect(await ensureSession({ since: began })).toBe('customer');
    expect(calls).toBe(1);
    // A refresh after `began` (this tab's, or another's) is enough: no second rotation.
    expect(await ensureSession({ since: began })).toBe('customer');
    expect(calls).toBe(1);
  });

  it('TOKEN_REUSE signs this device out: hints cleared, the login says why', async () => {
    const assign = vi.spyOn(navigation, 'assign').mockImplementation(() => undefined);
    window.localStorage.setItem('cw:cart', '1');
    window.localStorage.setItem('cw:wishlist', '1');
    window.history.replaceState(null, '', '/account/orders');
    server.use(
      http.post(`${ORIGIN}/api/v1/auth/refresh`, () =>
        HttpResponse.json(
          { success: false, error: { code: 'TOKEN_REUSE', message: 'x' } },
          { status: 401 },
        ),
      ),
    );
    await expect(ensureSession()).rejects.toThrow('signed-out-safety');
    expect(assign).toHaveBeenCalledWith(
      '/account/login?next=%2Faccount%2Forders&problem=signed-out-safety',
    );
    expect(window.localStorage.getItem('cw:cart')).toBeNull();
    expect(window.localStorage.getItem('cw:wishlist')).toBeNull();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeNull();
    window.history.replaceState(null, '', '/');
  });
});
