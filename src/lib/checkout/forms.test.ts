import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { handleCheckoutForm } from './forms';

const GUEST = 'AbCdEfGhIjKlMnOpQrStUv.1798908102486.c2lnbmF0dXJlLXZhbHVlLXNpZ25lZA';
let jar: Array<{ name: string; value: string }> = [];
vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => jar }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
}));

const API = 'http://127.0.0.1:7999/api/v1';
const KEY = '7f9c2b1e-1111-4a2b-9c3d-123456789abc';
const post = (action: string, fields: Record<string, string>, json = false) =>
  handleCheckoutForm(
    new Request(`http://localhost:3001/_cw/checkout/${action}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'sec-fetch-site': 'same-origin',
        ...(json ? { accept: 'application/json' } : {}),
      },
      body: new URLSearchParams(fields).toString(),
    }),
    action,
  );
const ok = (data: unknown, status = 200) =>
  HttpResponse.json({ success: true, data, meta: null }, { status });
const fail = (status: number, code: string, details: unknown = null) =>
  HttpResponse.json({ success: false, error: { code, message: 'raw', details } }, { status });
const ADDRESS = {
  fullName: 'Meera Iyer',
  phone: '',
  line1: '7 Lavelle Road',
  city: 'Bengaluru',
  stateCode: 'KA',
  pincode: '560001',
};
const CUSTOMER = [
  { name: 'cw_cus_at', value: 'access.token.value' },
  { name: 'cw_cus_csrf', value: 'csrf-token' },
];

beforeEach(() => {
  jar = [{ name: 'cw_cart', value: GUEST }];
});

describe('details (decisions 1 and 2)', () => {
  it('a guest: init with the contact as ten digits, the mobile on the address, then the review', async () => {
    let body: Record<string, unknown> = {};
    let forwarded: string | null = null;
    server.use(
      http.post(`${API}/checkout/init`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        forwarded = request.headers.get('x-forwarded-for');
        return ok({ id: 'sess_1' }, 201);
      }),
    );
    const response = await post('details', {
      contactEmail: ' Meera@Example.com ',
      contactPhone: '+91 98123-45678',
      ...ADDRESS,
      billingSame: 'on',
      note: 'Please call before delivery',
    });
    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe('/checkout/sess_1');
    expect(body.contact).toEqual({ email: 'meera@example.com', phone: '9812345678' });
    expect(body.shippingAddress).toMatchObject({ phone: '9812345678', pincode: '560001' });
    expect(body).toMatchObject({
      sameAsShipping: true,
      customerNote: 'Please call before delivery',
    });
    expect(forwarded).toBe('203.0.113.9');
  });

  it('a customer’s new address joins the book first; init names it, with no contact', async () => {
    jar = CUSTOMER;
    const calls: string[] = [];
    let initBody: Record<string, unknown> = {};
    server.use(
      http.get(`${API}/shipping/serviceability/560001`, () =>
        ok({ pincode: '560001', isServiceable: true, codAvailable: true }),
      ),
      http.post(`${API}/me/addresses`, ({ request }) => {
        calls.push(`address ${request.headers.get('idempotency-key')}`);
        return ok({ id: 'addr_9' }, 201);
      }),
      http.post(`${API}/checkout/init`, async ({ request }) => {
        calls.push(`init ${request.headers.get('x-csrf-token')}`);
        initBody = (await request.json()) as Record<string, unknown>;
        return ok({ id: 'sess_2' }, 201);
      }),
    );
    const response = await post('details', {
      addressId: 'new',
      ...ADDRESS,
      phone: '9812345678',
      billingSame: 'on',
      key: KEY,
    });
    expect(response.headers.get('location')).toBe('/checkout/sess_2');
    expect(calls).toEqual([`address ${KEY}`, 'init csrf-token']);
    expect(initBody).toEqual({ shippingAddressId: 'addr_9', sameAsShipping: true });
  });

  it('a pincode we do not serve is said at the pincode field', async () => {
    server.use(http.post(`${API}/checkout/init`, () => fail(422, 'NOT_SERVICEABLE')));
    const response = await post('details', {
      contactEmail: 'a@example.com',
      contactPhone: '9812345678',
      ...ADDRESS,
      pincode: '900001',
      billingSame: 'on',
    });
    expect(response.headers.get('location')).toBe(
      '/checkout?problem=not-serviceable&field=pincode',
    );
  });

  it('a customer’s new address we cannot deliver to is never added to the book', async () => {
    jar = CUSTOMER;
    let created = false;
    server.use(
      http.get(`${API}/shipping/serviceability/900001`, () =>
        ok({ pincode: '900001', isServiceable: false, codAvailable: false }),
      ),
      http.post(`${API}/me/addresses`, () => {
        created = true;
        return ok({ id: 'addr_9' }, 201);
      }),
    );
    const response = await post('details', {
      addressId: 'new',
      ...ADDRESS,
      pincode: '900001',
      phone: '9812345678',
      billingSame: 'on',
      key: KEY,
    });
    expect(response.headers.get('location')).toBe(
      '/checkout?problem=not-serviceable&field=pincode',
    );
    expect(created).toBe(false);
  });

  it('a missing contact never reaches the API', async () => {
    let called = false;
    server.use(
      http.post(`${API}/checkout/init`, () => {
        called = true;
        return ok({ id: 'x' }, 201);
      }),
    );
    const response = await post('details', { contactEmail: 'a@example.com', ...ADDRESS }, true);
    expect(await response.json()).toMatchObject({
      ok: false,
      problem: 'contact',
      field: 'contactPhone',
    });
    expect(called).toBe(false);
  });

  it('the trap: a refresh cookie without an access cookie never calls the API as a guest', async () => {
    jar = [{ name: 'cw_cus_rt', value: 'refresh-token' }];
    let called = false;
    server.use(
      http.post(`${API}/checkout/init`, () => {
        called = true;
        return ok({ id: 'x' }, 201);
      }),
    );
    const response = await post('details', { ...ADDRESS, billingSame: 'on' }, true);
    expect(await response.json()).toMatchObject({
      problem: 'session-ended',
      location: '/checkout',
    });
    expect(called).toBe(false);
  });
});

describe('place (decisions 3, 4 and 9)', () => {
  it('names cash on delivery and nothing else, with the attempt’s key; then the confirmation', async () => {
    let body: unknown = null;
    let key: string | null = null;
    server.use(
      http.post(`${API}/checkout/sess_1/place`, async ({ request }) => {
        body = await request.json();
        key = request.headers.get('idempotency-key');
        return ok({ orderNumber: 'CW/2026-27/000777', requiresPayment: true }, 201);
      }),
    );
    const response = await post('place', { sessionId: 'sess_1', key: KEY });
    expect(response.headers.get('location')).toBe(
      '/checkout/sess_1/placed?order=CW%2F2026-27%2F000777',
    );
    expect(body).toEqual({ paymentProvider: 'COD' });
    expect(key).toBe(KEY);
  });

  it('a busy twin is asked again with the same key', async () => {
    const keys: Array<string | null> = [];
    server.use(
      http.post(`${API}/checkout/sess_1/place`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return keys.length === 1
          ? fail(409, 'IDEMPOTENCY_IN_PROGRESS')
          : ok({ orderNumber: 'CW/2026-27/000778' }, 201);
      }),
    );
    const response = await post('place', { sessionId: 'sess_1', key: KEY });
    expect(response.headers.get('location')).toContain('000778');
    expect(keys).toEqual([KEY, KEY]);
  });

  it('a double submit runs one place at a time and lands both on the one order', async () => {
    let inFlight = 0;
    let most = 0;
    let orders = 0;
    let placed: string | null = null;
    server.use(
      http.post(`${API}/checkout/sess_5/place`, async () => {
        inFlight += 1;
        most = Math.max(most, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 20));
        // The session makes one order; asking again answers with it (F8).
        placed ??= `CW/2026-27/00090${(orders += 1)}`;
        inFlight -= 1;
        return ok({ orderNumber: placed }, 201);
      }),
    );
    const [first, second] = await Promise.all([
      post('place', { sessionId: 'sess_5', key: KEY }),
      post('place', { sessionId: 'sess_5', key: KEY }),
    ]);
    expect(most).toBe(1);
    expect(orders).toBe(1);
    expect(first.headers.get('location')).toBe(second.headers.get('location'));
  });

  it('a changed price goes back to the review with the lines that differ from what it showed', async () => {
    server.use(
      http.post(`${API}/checkout/sess_1/place`, () =>
        fail(409, 'PRICE_CHANGED', {
          previousTotalPaise: 100,
          currentTotalPaise: 150,
          breakdown: {
            lines: [
              { lineId: 'l1', totalPaise: 100 },
              { lineId: 'l2', totalPaise: 50 },
            ],
          },
        }),
      ),
    );
    const response = await post('place', { sessionId: 'sess_1', key: KEY, shown: 'l1:100,l2:20' });
    expect(response.headers.get('location')).toBe(
      '/checkout/sess_1?problem=price-changed&changed=l2',
    );
  });

  it('the COD limit comes from the error; stock gone goes back to the cart', async () => {
    server.use(
      http.post(`${API}/checkout/sess_1/place`, () =>
        fail(422, 'COD_LIMIT_EXCEEDED', { maxPaise: 5_000_000, amountPaise: 7_450_000 }),
      ),
    );
    const limit = await post('place', { sessionId: 'sess_1', key: KEY }, true);
    expect(await limit.json()).toMatchObject({
      problem: 'cod-limit',
      message: 'This order is above the cash-on-delivery limit of ₹50,000.',
      location: '/checkout/sess_1?problem=cod-limit&max=5000000',
    });
    server.use(http.post(`${API}/checkout/sess_1/place`, () => fail(409, 'INSUFFICIENT_STOCK')));
    const stock = await post('place', { sessionId: 'sess_1', key: KEY });
    expect(stock.headers.get('location')).toBe('/cart?problem=checkout-stock');
  });

  it('accepting a new total re-quotes the session, then places', async () => {
    const calls: string[] = [];
    server.use(
      http.patch(`${API}/checkout/sess_1`, async ({ request }) => {
        calls.push(`patch ${JSON.stringify(await request.json())}`);
        return ok({ id: 'sess_1' });
      }),
      http.post(`${API}/checkout/sess_1/place`, () => {
        calls.push('place');
        return ok({ orderNumber: 'CW/2026-27/000779' }, 201);
      }),
    );
    const response = await post('accept', { sessionId: 'sess_1', key: KEY });
    expect(calls).toEqual(['patch {}', 'place']);
    expect(response.headers.get('location')).toContain('000779');
  });

  it('refuses a form from another site and an unknown action', async () => {
    const response = await handleCheckoutForm(
      new Request('http://localhost:3001/_cw/checkout/place', {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'sec-fetch-site': 'cross-site',
        },
        body: 'sessionId=sess_1',
      }),
      'place',
    );
    expect(response.status).toBe(403);
    expect((await post('verify', {})).status).toBe(404);
  });
});
