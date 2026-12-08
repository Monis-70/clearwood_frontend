import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { addressBody, handleAccountForm } from './forms';
import { resultOf } from './page';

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
const loginAnswer = (extra: Record<string, unknown> = {}, cookies: string[] = []) => {
  const headers = new Headers();
  for (const cookie of [...SIGNED_IN, ...cookies]) headers.append('set-cookie', cookie);
  return HttpResponse.json(
    {
      success: true,
      data: { customer: { id: 'c1' }, tokens: { accessToken: 'x', expiresIn: 900 }, ...extra },
      meta: null,
    },
    { headers },
  );
};

beforeEach(() => {
  jar = [];
});

describe('sign-in (lead decisions 3, 6, 7)', () => {
  it('signs in with the guest cookie and says what the merge in its answer did (BC-26)', async () => {
    jar = [
      { name: 'cw_cart', value: GUEST },
      { name: 'cw_cus_at', value: 'stale.access.token' },
    ];
    const seen: Record<string, Headers> = {};
    let loginBody: unknown = null;
    let mergeCalled = false;
    const cleared = 'cw_cart=; Path=/never; Expires=Thu, 01 Jan 1970 00:00:00 GMT';
    server.use(
      http.post(`${API}/auth/login`, async ({ request }) => {
        seen.login = request.headers;
        loginBody = await request.json();
        return loginAnswer(
          {
            mergeReport: {
              merged: true,
              added: 1,
              incremented: 1,
              clamped: [{ lineKey: 'k', requestedQty: 5, finalQty: 2, reason: 'STOCK' }],
              skipped: [],
              couponOutcome: 'NONE',
              wishlistItemsMoved: 2,
              recentlyViewedMerged: 0,
            },
          },
          [cleared],
        );
      }),
      http.post(`${API}/cart/merge`, () => {
        mergeCalled = true;
        return ok({});
      }),
    );
    const response = await handleAccountForm(
      post({ identifier: 'asha@example.com', password: SECRET, next: '/cart' }),
      'auth',
      'login',
    );
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/cart?welcome=added.lowered.saved');
    // Only the guest cart travels with the sign-in, never a customer cookie.
    expect(seen.login?.get('cookie')).toBe(`cw_cart=${GUEST}`);
    expect(seen.login?.get('x-csrf-token')).toBeNull();
    expect(loginBody).toEqual({ identifier: 'asha@example.com', password: SECRET });
    expect(mergeCalled).toBe(false);
    expect(response.headers.getSetCookie()).toEqual([...SIGNED_IN, cleared]);
  });

  it('a sign-in whose answer reports no merge welcomes with no merge words (BC-26)', async () => {
    jar = [{ name: 'cw_cart', value: GUEST }];
    server.use(http.post(`${API}/auth/login`, () => loginAnswer({ mergeReport: null })));
    const response = await handleAccountForm(
      post({ identifier: 'asha@example.com', password: SECRET, next: '/cart' }),
      'auth',
      'login',
    );
    expect(response.headers.get('location')).toBe('/cart?welcome=1');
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

  it('a text the API finds too long is said beside its field, with the API’s own limit (A-195)', async () => {
    const tooLong = () =>
      fail(422, 'VALIDATION_ERROR', [
        {
          location: 'body',
          path: 'email',
          code: 'too_big',
          message: 'raw',
          type: 'string',
          maximum: 191,
          inclusive: true,
        },
      ]);
    const answers = [tooLong(), tooLong()];
    server.use(http.post(`${API}/auth/register`, () => answers.shift()));
    const fields = { name: 'Asha Rao', email: 'asha@example.com', password: SECRET };
    const plain = await handleAccountForm(post(fields), 'auth', 'register');
    expect(plain.headers.get('location')).toBe(
      '/account/register?problem=too-long&max=191&field=email',
    );
    expect(resultOf({ problem: 'too-long', max: '191', field: 'email' })).toMatchObject({
      message: 'This is too long: at most 191 characters.',
      field: 'email',
    });
    const json = await handleAccountForm(post(fields, { json: true }), 'auth', 'register');
    expect(await json.json()).toMatchObject({
      ok: false,
      problem: 'too-long',
      message: 'This is too long: at most 191 characters.',
      field: 'email',
    });
    // A field with a digit (the address's first line) is kept too.
    expect(resultOf({ problem: 'invalid', field: 'line1' }).field).toBe('line1');
  });

  it('an email longer than the API’s column never reaches it (2a470a8)', async () => {
    let calls = 0;
    server.use(
      http.post(`${API}/auth/register`, () => {
        calls += 1;
        return ok({});
      }),
    );
    const long = `${'a'.repeat(180)}@example.com`;
    const fields = { name: 'Asha Rao', email: long, password: SECRET };
    const refused = await handleAccountForm(post(fields), 'auth', 'register');
    expect(refused.headers.get('location')).toBe('/account/register?problem=invalid&field=email');
    expect(calls).toBe(0);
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

  it('sets a first password with no current one; one set meanwhile is an address to follow (BC-43)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const bodies: unknown[] = [];
    const answers = [ok({ changed: true }), fail(401, 'INVALID_CREDENTIALS')];
    server.use(
      http.post(`${API}/auth/change-password`, async ({ request }) => {
        bodies.push(await request.json());
        return answers.shift();
      }),
    );
    // The API's schema asks for a `currentPassword`; it reads none for an account without one.
    const fields = { mode: 'set', currentPassword: 'typed anyway', newPassword: SECRET };
    const set = await handleAccountForm(post(fields), 'account', 'password');
    expect(set.headers.get('location')).toBe('/account/security?done=password-set');
    expect(bodies[0]).toEqual({ currentPassword: 'none', newPassword: SECRET });
    // Another tab set one first: followed with JavaScript too, so the page asks for it.
    const meanwhile = await handleAccountForm(post(fields, { json: true }), 'account', 'password');
    expect(await meanwhile.json()).toEqual({
      ok: true,
      location: '/account/security?problem=password-exists',
      expiresIn: null,
    });
  });

  it('cancels with the typed confirmation; the API’s refusal reloads the cancel page (BC-9)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const bodies: unknown[] = [];
    const answers = [
      ok({ orderNumber: 'CW/2026-27/000777', status: 'CANCELLED' }),
      fail(409, 'ORDER_NOT_CANCELLABLE', { status: 'SHIPPED', reason: 'DISPATCHED' }),
      fail(409, 'ORDER_CHANGED', { actual: 'CONFIRMED' }),
      fail(429, 'RATE_LIMITED'),
      ok({ orderNumber: 'CW/2026-27/000777', status: 'CANCELLED' }),
    ];
    const paths: string[] = [];
    server.use(
      http.post(`${API}/me/orders/:number/cancel`, async ({ request }) => {
        paths.push(new URL(request.url).pathname);
        bodies.push(await request.json());
        return answers.shift();
      }),
    );
    const page = '/account/orders/CW%2F2026-27%2F000777/cancel';
    const fields = { order: 'CW/2026-27/000777', confirm: '  cancel ', note: 'Bought twice' };
    // Nothing reaches the API without the word, or with a note longer than the API takes.
    const untyped = await handleAccountForm(
      post({ ...fields, confirm: 'yes' }),
      'account',
      'cancel',
    );
    expect(untyped.headers.get('location')).toBe(`${page}?problem=cancel-confirm&field=confirm`);
    const long = await handleAccountForm(
      post({ ...fields, note: 'x'.repeat(501) }),
      'account',
      'cancel',
    );
    expect(long.headers.get('location')).toBe(`${page}?problem=invalid&field=note`);
    expect(bodies).toEqual([]);

    const cancelled = await handleAccountForm(post(fields), 'account', 'cancel');
    expect(cancelled.headers.get('location')).toBe(
      '/account/orders/CW%2F2026-27%2F000777?done=cancelled',
    );
    expect(paths).toEqual(['/api/v1/me/orders/CW%2F2026-27%2F000777/cancel']);
    expect(bodies).toEqual([{ reason: 'CUSTOMER_REQUEST', note: 'Bought twice' }]);
    // A refusal, or a payment that came first, is an address to follow, with JavaScript too.
    const refused = await handleAccountForm(post(fields, { json: true }), 'account', 'cancel');
    expect(await refused.json()).toEqual({
      ok: true,
      location: `${page}?problem=not-cancellable`,
      expiresIn: null,
    });
    const paid = await handleAccountForm(post(fields), 'account', 'cancel');
    expect(paid.headers.get('location')).toBe(`${page}?problem=payment-arrived`);
    const limited = await handleAccountForm(post(fields, { json: true }), 'account', 'cancel');
    expect(await limited.json()).toMatchObject({ ok: false, problem: 'rate-limited' });
    // No note: none is sent.
    await handleAccountForm(post({ ...fields, note: '   ' }), 'account', 'cancel');
    expect(bodies.at(-1)).toEqual({ reason: 'CUSTOMER_REQUEST' });
    const unknown = await handleAccountForm(post({ ...fields, order: 'x' }), 'account', 'cancel');
    expect(unknown.headers.get('location')).toBe('/account/orders?problem=not-found');
  });

  it('signs one other device out, or every other one; a row that already ended is not a problem (BC-27)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const calls: string[] = [];
    const ended = [fail(404, 'NOT_FOUND'), ok({ revoked: true })];
    const others = [ok({ sessionsRevoked: 2 }), fail(429, 'RATE_LIMITED')];
    server.use(
      http.delete(`${API}/auth/sessions/:id`, ({ request, params }) => {
        calls.push(`DELETE ${String(params.id)} ${request.headers.get('x-csrf-token')}`);
        return ended.shift();
      }),
      http.post(`${API}/auth/sessions/revoke-others`, ({ request }) => {
        calls.push(`POST others ${request.headers.get('x-csrf-token')}`);
        return others.shift();
      }),
    );
    const gone = await handleAccountForm(post({ id: 'fam_gone' }), 'account', 'session-end');
    expect(gone.headers.get('location')).toBe('/account/security?done=session-ended');
    const one = await handleAccountForm(post({ id: 'fam_2' }), 'account', 'session-end');
    expect(one.headers.get('location')).toBe('/account/security?done=session-ended');
    const all = await handleAccountForm(post({}), 'account', 'sessions-end-others');
    expect(all.headers.get('location')).toBe('/account/security?done=others-signed-out');
    // Without JavaScript the problem names its form, so the page says it in its notice.
    const limited = await handleAccountForm(post({}), 'account', 'sessions-end-others');
    expect(limited.headers.get('location')).toBe(
      '/account/security?problem=rate-limited&form=sessions',
    );
    const bad = await handleAccountForm(post({ id: 'no spaces!' }), 'account', 'session-end');
    expect(bad.headers.get('location')).toBe('/account/security?problem=invalid&form=sessions');
    expect(calls).toEqual([
      'DELETE fam_gone tok',
      'DELETE fam_2 tok',
      'POST others tok',
      'POST others tok',
    ]);
  });

  it('closes the account with the typed words and the password; its refusals keep their words (BC-29)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const bodies: unknown[] = [];
    const cleared = new Headers();
    cleared.append('set-cookie', 'cw_cus_at=; Path=/never; Max-Age=0; HttpOnly; SameSite=Lax');
    let otp = 'log';
    const answers = [
      fail(401, 'INVALID_CREDENTIALS'),
      fail(422, 'VALIDATION_ERROR', { field: 'password' }),
      fail(422, 'VALIDATION_ERROR', { field: 'password' }),
      fail(429, 'RATE_LIMITED'),
      HttpResponse.json(
        { success: true, data: { closed: true }, meta: null },
        { headers: cleared },
      ),
    ];
    server.use(
      http.get(`${API}/version`, () => ok({ drivers: { mail: 'log', otp } })),
      http.post(`${API}/auth/me/close`, async ({ request }) => {
        bodies.push(await request.json());
        return answers.shift();
      }),
    );
    const page = '/account/security/close';
    const fields = { confirm: ' close  my Account ', password: SECRET };
    const untyped = await handleAccountForm(
      post({ ...fields, confirm: 'close' }),
      'account',
      'close',
    );
    expect(untyped.headers.get('location')).toBe(`${page}?problem=close-confirm&field=confirm`);
    expect(bodies).toEqual([]);
    const wrong = await handleAccountForm(post(fields), 'account', 'close');
    expect(wrong.headers.get('location')).toBe(`${page}?problem=current-password&field=password`);
    // An account with no password: online only with a code, so only while codes are live.
    const off = await handleAccountForm(post(fields), 'account', 'close');
    expect(off.headers.get('location')).toBe(`${page}?problem=unavailable`);
    otp = 'sms';
    const none = await handleAccountForm(post(fields), 'account', 'close');
    expect(none.headers.get('location')).toBe(`${page}?problem=no-password&field=password`);
    const limited = await handleAccountForm(post(fields, { json: true }), 'account', 'close');
    expect(await limited.json()).toMatchObject({ ok: false, problem: 'rate-limited' });
    const closed = await handleAccountForm(post(fields, { json: true }), 'account', 'close');
    expect(await closed.json()).toEqual({ ok: true, location: '/account/closed', expiresIn: null });
    expect(closed.headers.getSetCookie()).toEqual([
      'cw_cus_at=; Path=/never; Max-Age=0; HttpOnly; SameSite=Lax',
    ]);
    // The API's own words for the confirmation, whatever the case and spaces typed.
    expect(bodies.at(-1)).toEqual({ confirm: 'CLOSE MY ACCOUNT', password: SECRET });
  });

  it('closes with a code sent to the account’s own phone, else its email (BC-29)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const requests: unknown[] = [];
    const closes: unknown[] = [];
    const codes = [fail(400, 'OTP_INVALID'), fail(429, 'OTP_ATTEMPTS_EXCEEDED')];
    server.use(
      http.get(`${API}/version`, () => ok({ drivers: { mail: 'log', otp: 'sms' } })),
      http.post(`${API}/auth/otp/request`, async ({ request }) => {
        requests.push(await request.json());
        return ok({ destination: '91•••10', channel: 'SMS', expiresInSeconds: 600 });
      }),
      http.post(`${API}/auth/me/close`, async ({ request }) => {
        closes.push(await request.json());
        return codes.shift();
      }),
    );
    const sent = await handleAccountForm(
      post({ destination: '919876543210' }),
      'account',
      'close-code',
    );
    expect(sent.headers.get('location')).toBe('/account/security/close?step=code&done=close-code');
    await handleAccountForm(post({ destination: 'Asha@Example.com' }), 'account', 'close-code');
    expect(requests).toEqual([
      { phone: '919876543210', purpose: 'ACCOUNT_CLOSE' },
      { email: 'asha@example.com', purpose: 'ACCOUNT_CLOSE' },
    ]);
    const step = '/account/security/close?step=code';
    const fields = {
      confirm: 'CLOSE MY ACCOUNT',
      via: 'code',
      destination: '919876543210',
      code: '123456',
    };
    const wrong = await handleAccountForm(post(fields), 'account', 'close');
    expect(wrong.headers.get('location')).toBe(`${step}&problem=otp-code&field=code`);
    const burnt = await handleAccountForm(post(fields), 'account', 'close');
    expect(burnt.headers.get('location')).toBe(`${step}&problem=otp-attempts&field=code`);
    expect(closes[0]).toEqual({
      confirm: 'CLOSE MY ACCOUNT',
      destination: '919876543210',
      code: '123456',
    });
    const blank = await handleAccountForm(post({ ...fields, code: '' }), 'account', 'close');
    expect(blank.headers.get('location')).toBe(`${step}&problem=otp-code&field=code`);
    expect(closes).toHaveLength(2);
  });

  it('keeps the code step without JavaScript: a code already out, or a refused new one (BC-29)', async () => {
    jar = [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cus_csrf', value: 'tok' },
    ];
    const answers = [
      fail(429, 'OTP_RESEND_TOO_SOON', { resendAfterSeconds: 31 }),
      fail(429, 'OTP_RATE_LIMITED'),
      fail(429, 'OTP_RATE_LIMITED'),
    ];
    server.use(
      http.get(`${API}/version`, () => ok({ drivers: { mail: 'log', otp: 'sms' } })),
      http.post(`${API}/auth/otp/request`, () => answers.shift()),
    );
    // The code sent a moment ago still stands (backend `otp.service.ts`): the step opens.
    const again = await handleAccountForm(
      post({ destination: '919876543210' }),
      'account',
      'close-code',
    );
    expect(again.headers.get('location')).toBe('/account/security/close?step=code&done=close-code');
    // "Send me a new code" from the code step: refused, and the code field stays.
    const fromStep = await handleAccountForm(
      post({ destination: '919876543210', step: 'code' }),
      'account',
      'close-code',
    );
    expect(fromStep.headers.get('location')).toBe(
      '/account/security/close?step=code&problem=otp-requests',
    );
    // From the password form, a refusal stays there.
    const fromPassword = await handleAccountForm(
      post({ destination: '919876543210' }),
      'account',
      'close-code',
    );
    expect(fromPassword.headers.get('location')).toBe(
      '/account/security/close?problem=otp-requests',
    );
  });
});

describe('the backend’s Phase 1 answers (Prompt 12B-1: A-001, A-002)', () => {
  const live = () => ok({ drivers: { mail: 'log', otp: 'sms' } });
  const signedInJar = () => [
    { name: 'cw_cus_at', value: 'a.b.c' },
    { name: 'cw_cus_csrf', value: 'tok' },
  ];
  const current = {
    id: 'c1',
    name: 'Asha Rao',
    email: 'asha@example.com',
    phone: '919876543210',
    marketingOptIn: false,
    acceptsWhatsapp: true,
  };
  const profile = { name: 'Asha R', phone: '919876543210', acceptsWhatsapp: 'on' };
  const step = '/account/profile?confirm=email&email=new%40example.com';

  it('a code sign-in that claimed its account says so; one that made an account welcomes it', async () => {
    const answers = [
      loginAnswer({ claimed: true, isNewAccount: false }),
      loginAnswer({ claimed: false, isNewAccount: true }),
    ];
    server.use(
      http.get(`${API}/version`, live),
      http.post(`${API}/auth/otp/verify`, () => answers.shift()),
    );
    const fields = { destination: 'meera@example.com', code: '246810' };
    const claimed = await handleAccountForm(post(fields), 'auth', 'otp-verify');
    expect(claimed.headers.get('location')).toBe('/account?welcome=claimed');
    const made = await handleAccountForm(post(fields), 'auth', 'otp-verify');
    expect(made.headers.get('location')).toBe('/account?welcome=new');
  });

  it('register without a password (never from our form) names the password', async () => {
    server.use(http.post(`${API}/auth/register`, () => fail(422, 'PASSWORD_REQUIRED')));
    const response = await handleAccountForm(
      post({ name: 'Asha Rao', email: 'asha@example.com', password: SECRET }),
      'auth',
      'register',
    );
    expect(response.headers.get('location')).toBe(
      '/account/register?problem=password-required&field=password',
    );
  });

  it('a new email: the rest is saved, a code goes to the new address, the page asks for it', async () => {
    jar = signedInJar();
    const patches: unknown[] = [];
    const requests: Array<{ body: unknown; cookie: string | null }> = [];
    server.use(
      http.get(`${API}/version`, live),
      http.get(`${API}/auth/me`, () => ok({ customer: current })),
      http.patch(`${API}/auth/me`, async ({ request }) => {
        patches.push(await request.json());
        return patches.length === 1
          ? fail(422, 'CONTACT_VERIFICATION_REQUIRED', {
              field: 'email',
              purpose: 'CONTACT_CHANGE',
            })
          : ok({ customer: current });
      }),
      http.post(`${API}/auth/otp/request`, async ({ request }) => {
        requests.push({ body: await request.json(), cookie: request.headers.get('cookie') });
        return ok({ destination: 'ne•••om', channel: 'EMAIL', expiresInSeconds: 300 });
      }),
    );
    const response = await handleAccountForm(
      post({ ...profile, email: 'New@Example.com' }, { json: true }),
      'account',
      'profile',
    );
    expect(await response.json()).toEqual({ ok: true, location: step, expiresIn: null });
    expect(patches).toEqual([
      {
        name: 'Asha R',
        email: 'new@example.com',
        phone: '919876543210',
        marketingOptIn: false,
        acceptsWhatsapp: true,
      },
      { name: 'Asha R', marketingOptIn: false, acceptsWhatsapp: true },
    ]);
    expect(requests).toEqual([
      { body: { email: 'new@example.com', purpose: 'CONTACT_CHANGE' }, cookie: null },
    ]);
  });

  it('while one-time codes are off, a new email is refused in words and nothing is asked', async () => {
    jar = signedInJar();
    let patches = 0;
    server.use(
      http.get(`${API}/version`, () => ok({ drivers: { mail: 'log', otp: 'log' } })),
      http.get(`${API}/auth/me`, () => ok({ customer: { ...current, name: 'Asha R' } })),
      http.patch(`${API}/auth/me`, () => {
        patches += 1;
        return fail(422, 'CONTACT_VERIFICATION_REQUIRED', { field: 'email' });
      }),
    );
    const response = await handleAccountForm(
      post({ ...profile, email: 'new@example.com' }),
      'account',
      'profile',
    );
    expect(response.headers.get('location')).toBe(
      '/account/profile?problem=contact-change-off&field=email',
    );
    // Nothing else changed, so nothing else was saved; no code was asked for (no handler).
    expect(patches).toBe(1);
  });

  it('the code step: a missing or wrong code names its field, the last guess is said, the right one saves', async () => {
    jar = signedInJar();
    const bodies: unknown[] = [];
    const answers = [
      fail(400, 'OTP_INVALID', { attemptsRemaining: 4 }),
      fail(429, 'OTP_ATTEMPTS_EXCEEDED'),
      ok({ customer: current }),
    ];
    server.use(
      http.patch(`${API}/auth/me`, async ({ request }) => {
        bodies.push(await request.json());
        return answers.shift();
      }),
    );
    const send = (code: string) =>
      handleAccountForm(post({ email: 'new@example.com', emailCode: code }), 'account', 'contact');
    expect((await send('')).headers.get('location')).toBe(
      `${step}&problem=otp-code&field=emailCode`,
    );
    expect((await send('000000')).headers.get('location')).toBe(
      `${step}&problem=otp-code&field=emailCode`,
    );
    expect((await send('111111')).headers.get('location')).toBe(`${step}&problem=otp-attempts`);
    expect((await send('246810')).headers.get('location')).toBe('/account/profile?done=profile');
    expect(bodies).toHaveLength(3);
    expect(bodies[2]).toEqual({ email: 'new@example.com', emailCode: '246810' });
    const forged = await handleAccountForm(
      post({ email: 'not an email', emailCode: '246810' }),
      'account',
      'contact',
    );
    expect(forged.headers.get('location')).toBe('/account/profile?problem=invalid');
  });

  it('a refusal about one field is said beside the field the API names (c2ec7b5)', async () => {
    jar = signedInJar();
    const answers = [
      fail(400, 'OTP_INVALID', { field: 'phoneCode', attemptsRemaining: 4 }),
      fail(409, 'CONFLICT', { field: 'phone' }),
    ];
    server.use(
      http.patch(`${API}/auth/me`, () => answers.shift()),
      http.post(`${API}/auth/register`, () => fail(409, 'CONFLICT', { field: 'phone' })),
    );
    // Both codes asked for: the API says which was wrong.
    const both = await handleAccountForm(
      post({
        email: 'new@example.com',
        phone: '9123456789',
        emailCode: '246810',
        phoneCode: '000000',
      }),
      'account',
      'contact',
    );
    expect(both.headers.get('location')).toMatch(/[?&]problem=otp-code&field=phoneCode$/);
    // A mobile number another account holds: beside the number, in our words (decision 6).
    const taken = await handleAccountForm(post(profile), 'account', 'profile');
    expect(taken.headers.get('location')).toBe(
      '/account/profile?problem=contact-taken&field=phone',
    );
    const signUp = await handleAccountForm(
      post({ name: 'Asha Rao', email: 'asha@example.com', phone: '9123456789', password: SECRET }),
      'auth',
      'register',
    );
    expect(signUp.headers.get('location')).toBe('/account/register?problem=exists&field=phone');
  });

  it('sends a new code; one sent a moment ago still stands; too many codes are said', async () => {
    jar = signedInJar();
    const answers = [
      ok({ destination: 'ne•••om', channel: 'EMAIL' }),
      fail(429, 'OTP_RESEND_TOO_SOON', { resendAfterSeconds: 30 }),
      fail(429, 'OTP_RATE_LIMITED'),
    ];
    server.use(
      http.get(`${API}/version`, live),
      http.post(`${API}/auth/otp/request`, () => answers.shift()),
    );
    const resend = () =>
      handleAccountForm(post({ email: 'new@example.com' }), 'account', 'contact-code');
    expect((await resend()).headers.get('location')).toBe(`${step}&done=contact-code-sent`);
    expect((await resend()).headers.get('location')).toBe(`${step}&done=contact-code-sent`);
    expect((await resend()).headers.get('location')).toBe(`${step}&problem=otp-requests`);
  });

  it('a sign-in code asked again too soon says how long to wait (13A, D82)', async () => {
    const answers = [
      fail(429, 'OTP_RESEND_TOO_SOON', { resendAfterSeconds: 31 }),
      fail(429, 'OTP_RESEND_TOO_SOON', { resendAfterSeconds: 29 }),
      fail(429, 'OTP_RESEND_TOO_SOON', { resendAfterSeconds: 'soon' }),
    ];
    server.use(
      http.get(`${API}/version`, live),
      http.post(`${API}/auth/otp/request`, () => answers.shift()),
    );
    const asked = { destination: 'asha@example.com' };
    const without = await handleAccountForm(post(asked), 'auth', 'otp-request');
    expect(without.headers.get('location')).toBe('/account/otp?problem=otp-resend&wait=31');
    const island = await handleAccountForm(post(asked, { json: true }), 'auth', 'otp-request');
    expect(await island.json()).toMatchObject({
      ok: false,
      problem: 'otp-resend',
      message: 'Please wait 29 seconds before asking for another code.',
    });
    const vague = await handleAccountForm(post(asked), 'auth', 'otp-request');
    expect(vague.headers.get('location')).toBe('/account/otp?problem=otp-resend');
  });
});
