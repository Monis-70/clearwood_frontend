import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { addressBody, handleAccountForm } from './forms';

const GUEST = 'AbCdEfGhIjKlMnOpQrStUv.1798908102486.c2lnbmF0dXJlLXZhbHVlLXNpZ25lZA';
let jar: Array<{ name: string; value: string }> = [];
vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => jar }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
}));

const API = 'http://127.0.0.1:7999/api/v1';
const SECRET = 'correct horse battery staple';
const post = (fields: Record<string, string>, options: { json?: boolean; site?: string } = {}) =>
  new Request('http://localhost:3001/_cw/auth/x', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'sec-fetch-site': options.site ?? 'same-origin',
      ...(options.json ? { accept: 'application/json' } : {}),
    },
    body: new URLSearchParams(fields).toString(),
  });
const ok = (data: unknown, init?: ResponseInit) =>
  HttpResponse.json({ success: true, data, meta: null }, init);
const fail = (status: number, code: string, details: unknown = null) =>
  HttpResponse.json({ success: false, error: { code, message: 'raw', details } }, { status });
const SIGNED_IN = [
  'cw_cus_at=new.access.token; Path=/never; Max-Age=900; HttpOnly; SameSite=Lax',
  'cw_cus_rt=new-refresh; Path=/never; Expires=Sat, 02 Jan 2100 00:00:00 GMT; HttpOnly; SameSite=Lax',
  'cw_cus_csrf=new-csrf; Path=/never; Expires=Sat, 02 Jan 2100 00:00:00 GMT; SameSite=Lax',
];
const loginAnswer = () => {
  const headers = new Headers();
  for (const cookie of SIGNED_IN) headers.append('set-cookie', cookie);
  return HttpResponse.json(
    {
      success: true,
      data: { customer: { id: 'c1' }, tokens: { accessToken: 'x', expiresIn: 900 } },
      meta: null,
    },
    { headers },
  );
};

beforeEach(() => {
  jar = [];
});

describe('sign-in (lead decisions 3, 6, 7)', () => {
  it('signs in without the guest cookie, then merges with the new cookies and says what happened', async () => {
    jar = [{ name: 'cw_cart', value: GUEST }];
    const seen: Record<string, Headers> = {};
    let loginBody: unknown = null;
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        seen.login = request.headers;
        loginBody = await request.json();
        return loginAnswer();
      }),
      http.post(`${API}/cart/merge`, ({ request }) => {
        seen.merge = request.headers;
        return ok(
          {
            merged: true,
            added: 1,
            incremented: 1,
            clamped: [{ lineKey: 'k', requestedQty: 5, finalQty: 2, reason: 'STOCK' }],
            skipped: [],
            couponOutcome: 'NONE',
            wishlistItemsMoved: 2,
            recentlyViewedMerged: 0,
          },
          {
            headers: {
              'set-cookie': 'cw_cart=; Path=/never; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
            },
          },
        );
      }),
    );
    const response = await handleAccountForm(
      post({ identifier: 'asha@example.com', password: SECRET, next: '/cart' }),
      'auth',
      'login',
    );
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/cart?welcome=added.lowered.saved');
    expect(seen.login?.get('cookie')).toBeNull();
    expect(loginBody).toEqual({ identifier: 'asha@example.com', password: SECRET });
    expect(seen.merge?.get('cookie')).toBe(
      `cw_cart=${GUEST}; cw_cus_at=new.access.token; cw_cus_csrf=new-csrf`,
    );
    expect(seen.merge?.get('x-csrf-token')).toBe('new-csrf');
    const relayed = response.headers.getSetCookie();
    expect(relayed).toEqual([
      ...SIGNED_IN,
      'cw_cart=; Path=/never; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    ]);
  });

  it('a failure says the same thing for any account and never puts the password in the address', async () => {
    const answers = [
      fail(401, 'INVALID_CREDENTIALS'),
      fail(403, 'ACCOUNT_DISABLED'),
      fail(401, 'ACCOUNT_LOCKED'),
      fail(429, 'RATE_LIMITED'),
    ];
    server.use(http.post(`${API}/auth/login`, () => answers.shift()));
    const locations: string[] = [];
    for (let index = 0; index < 4; index += 1) {
      const response = await handleAccountForm(
        post({ identifier: 'nobody@example.com', password: SECRET, next: '/wishlist' }),
        'auth',
        'login',
      );
      locations.push(response.headers.get('location') ?? '');
    }
    expect(locations).toEqual([
      '/account/login?problem=credentials&next=%2Fwishlist',
      '/account/login?problem=disabled&next=%2Fwishlist',
      '/account/login?problem=locked&next=%2Fwishlist',
      '/account/login?problem=rate-limited&next=%2Fwishlist',
    ]);
    for (const location of locations) {
      expect(location).not.toContain('horse');
      expect(location).not.toContain('nobody');
    }
  });

  it('answers JSON for the island, and refuses a cross-site post or an unknown action', async () => {
    server.use(http.post(`${API}/auth/login`, () => loginAnswer()));
    const response = await handleAccountForm(
      post(
        { identifier: 'asha@example.com', password: SECRET, next: '//evil.example' },
        { json: true },
      ),
      'auth',
      'login',
    );
    expect(await response.json()).toEqual({
      ok: true,
      location: '/account?welcome=1',
      expiresIn: 900,
    });
    expect(response.headers.getSetCookie()).toHaveLength(3);
    const crossSite = await handleAccountForm(
      post({ identifier: 'a@b.co', password: SECRET }, { site: 'cross-site' }),
      'auth',
      'login',
    );
    expect(crossSite.status).toBe(403);
    expect((await handleAccountForm(post({}), 'auth', 'refresh')).status).toBe(404);
  });

  it('register: an existing account in our words; a weak password names its field', async () => {
    const answers = [
      fail(409, 'CONFLICT'),
      fail(422, 'VALIDATION_ERROR', { field: 'password', issues: ['is too common'] }),
    ];
    server.use(http.post(`${API}/auth/register`, () => answers.shift()));
    const fields = { name: 'Asha Rao', email: 'asha@example.com', password: SECRET };
    const taken = await handleAccountForm(post(fields), 'auth', 'register');
    expect(taken.headers.get('location')).toBe('/account/register?problem=exists');
    const weak = await handleAccountForm(post(fields, { json: true }), 'auth', 'register');
    expect(await weak.json()).toMatchObject({
      ok: false,
      problem: 'password-weak',
      field: 'password',
    });
  });

  it('forgot password gives one answer, whatever the API knows; only when mail is live', async () => {
    let calls = 0;
    server.use(
      http.get(`${API}/version`, () => ok({ drivers: { mail: 'smtp', otp: 'log' } })),
      http.post(`${API}/auth/forgot-password`, () => {
        calls += 1;
        return ok({ sent: true });
      }),
    );
    const sent = await handleAccountForm(post({ email: 'nobody@example.com' }), 'auth', 'forgot');
    expect(sent.headers.get('location')).toBe('/account/forgot-password?done=reset-sent');
    expect(calls).toBe(1);
  });

  it('sign-out relays the API’s cleared cookies and goes home', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
      { name: 'cw_cus_rt', value: 'never-forwarded' },
    ];
    let cookie: string | null = null;
    server.use(
      http.post(`${API}/auth/logout`, ({ request }) => {
        cookie = request.headers.get('cookie');
        return ok(
          { loggedOut: true },
          { headers: { 'set-cookie': 'cw_cus_rt=; Path=/never; Max-Age=0' } },
        );
      }),
    );
    const response = await handleAccountForm(post({}), 'auth', 'logout');
    expect(response.headers.get('location')).toBe('/');
    expect(cookie).toBe('cw_cus_at=a.b.c; cw_cus_csrf=tok');
    expect(response.headers.getSetCookie()).toEqual(['cw_cus_rt=; Path=/never; Max-Age=0']);
  });
});

describe('the account forms', () => {
  const address = {
    fullName: 'Asha Rao',
    phone: '9876543210',
    line1: '12 Lake Road',
    pincode: '560001',
    city: 'Bengaluru',
    stateCode: 'KA',
  };

  it('builds the API’s address from the form, or names the field to fix', () => {
    expect(addressBody(address)).toEqual({
      body: expect.objectContaining({
        state: 'Karnataka',
        stateCode: 'KA',
        country: 'IN',
        type: 'HOME',
        altPhone: null,
      }),
    });
    expect(addressBody({ ...address, pincode: '012345' })).toEqual({ field: 'pincode' });
    expect(addressBody({ ...address, stateCode: 'XX' })).toEqual({ field: 'stateCode' });
    expect(addressBody({ ...address, phone: '12345' })).toEqual({ field: 'phone' });
  });

  it('adds an address once per key; the limit carries the API’s own number', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const keys: Array<string | null> = [];
    const answers = [
      ok({ id: 'a1' }, { status: 201 }),
      fail(422, 'ADDRESS_LIMIT_REACHED', { max: 20 }),
    ];
    server.use(
      http.post(`${API}/me/addresses`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return answers.shift();
      }),
    );
    const first = await handleAccountForm(
      post({ ...address, key: 'form-key-0001' }),
      'account',
      'address-create',
    );
    expect(first.headers.get('location')).toBe('/account/addresses?done=address-added');
    const full = await handleAccountForm(
      post({ ...address, key: 'form-key-0002' }),
      'account',
      'address-create',
    );
    expect(full.headers.get('location')).toBe(
      '/account/addresses/new?problem=address-limit&max=20',
    );
    expect(keys).toEqual(['form-key-0001', 'form-key-0002']);
  });

  it('a wrong current password names its field; an ended session goes back to the page', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const answers = [fail(401, 'INVALID_CREDENTIALS'), fail(401, 'TOKEN_EXPIRED')];
    server.use(http.post(`${API}/auth/change-password`, () => answers.shift()));
    const fields = { currentPassword: 'wrong-one', newPassword: SECRET };
    const wrong = await handleAccountForm(post(fields), 'account', 'password');
    expect(wrong.headers.get('location')).toBe(
      '/account/security?problem=current-password&field=currentPassword',
    );
    const ended = await handleAccountForm(post(fields), 'account', 'password');
    expect(ended.headers.get('location')).toBe('/account/security');
  });
});
