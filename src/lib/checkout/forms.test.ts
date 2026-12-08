import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import { handleCheckoutForm } from './forms';
import { checkoutResultOf } from './page';
import { checkoutProblemText } from './words';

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

  it('a saved address we do not serve is said beside it, by the field the API names (b5bd676)', async () => {
    jar = CUSTOMER;
    server.use(
      http.post(`${API}/checkout/init`, () =>
        fail(422, 'NOT_SERVICEABLE', { pincode: '900001', field: 'shippingAddressId' }),
      ),
    );
    const response = await post('details', { addressId: 'addr_1', billingSame: 'on' });
    expect(response.headers.get('location')).toBe(
      '/checkout?problem=not-serviceable&field=addressId',
    );
    expect(checkoutProblemText('not-serviceable')).toBe(
      'We don’t deliver to this pincode yet. Try another address.',
    );
  });

  it('a text the API finds too long is said at its field, with the API’s own limit (A-195)', async () => {
    const issue = (path: string) => ({
      location: 'body',
      path,
      code: 'too_big',
      message: 'raw',
      type: 'string',
      maximum: 191,
      inclusive: true,
    });
    const answers = [
      fail(422, 'VALIDATION_ERROR', [issue('contact.email')]),
      fail(422, 'VALIDATION_ERROR', [issue('billingAddress.line1')]),
    ];
    server.use(http.post(`${API}/checkout/init`, () => answers.shift()));
    const fields = {
      contactEmail: 'a@example.com',
      contactPhone: '9812345678',
      ...ADDRESS,
      billingSame: 'on',
    };
    const plain = await post('details', fields);
    expect(plain.headers.get('location')).toBe(
      '/checkout?problem=too-long&max=191&field=contactEmail',
    );
    expect(
      checkoutResultOf({ problem: 'too-long', max: '191', field: 'contactEmail' }),
    ).toMatchObject({
      message: 'This is too long: at most 191 characters.',
      field: 'contactEmail',
      maxPaise: null,
    });
    const json = await post('details', fields, true);
    expect(await json.json()).toMatchObject({
      problem: 'too-long',
      message: 'This is too long: at most 191 characters.',
      field: 'billing-line1',
    });
    // A field with a digit is kept from the address, too.
    expect(checkoutResultOf({ problem: 'invalid', field: 'billing-line1' }).field).toBe(
      'billing-line1',
    );
  });

  it('a contact email longer than the API’s column never reaches it (2a470a8)', async () => {
    let calls = 0;
    server.use(
      http.post(`${API}/checkout/init`, () => {
        calls += 1;
        return ok({ id: 'sess_x' }, 201);
      }),
    );
    const response = await post('details', {
      contactEmail: `${'a'.repeat(180)}@example.com`,
      contactPhone: '9812345678',
      ...ADDRESS,
      billingSame: 'on',
    });
    expect(response.headers.get('location')).toBe('/checkout?problem=contact&field=contactEmail');
    expect(calls).toBe(0);
  });

  it('a database out of reach is said in one sentence, never waited for here (774208c)', async () => {
    let calls = 0;
    server.use(
      http.post(`${API}/checkout/init`, () => {
        calls += 1;
        return HttpResponse.json(
          { success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'raw' } },
          { status: 503, headers: { 'retry-after': '5' } },
        );
      }),
    );
    const response = await post(
      'details',
      { contactEmail: 'a@example.com', contactPhone: '9812345678', ...ADDRESS, billingSame: 'on' },
      true,
    );
    expect(await response.json()).toMatchObject({
      ok: false,
      problem: 'store-unreachable',
      message: 'We couldn’t reach our shop just now. Please try again in a moment.',
    });
    expect(calls).toBe(1);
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

/* 12A A5: the branches Prompt 11's handlers had no direct test for. */

const GUEST_DETAILS = {
  contactEmail: 'meera@example.com',
  contactPhone: '9812345678',
  ...ADDRESS,
  billingSame: 'on',
};

describe('details back from the review with "Change" (BC-33)', () => {
  it('PATCHes the session it came from, never init; an empty note clears the old one', async () => {
    let patched: Record<string, unknown> | null = null;
    let initCalled = false;
    server.use(
      http.patch(`${API}/checkout/sess_7`, async ({ request }) => {
        patched = (await request.json()) as Record<string, unknown>;
        return ok({ id: 'sess_7' });
      }),
      http.post(`${API}/checkout/init`, () => {
        initCalled = true;
        return ok({ id: 'sess_x' }, 201);
      }),
    );
    const response = await post('details', { ...GUEST_DETAILS, sessionId: 'sess_7', note: '' });
    expect(response.headers.get('location')).toBe('/checkout/sess_7');
    expect(initCalled).toBe(false);
    expect(patched).toMatchObject({
      contact: { email: 'meera@example.com', phone: '9812345678' },
      shippingAddress: { pincode: '560001' },
      sameAsShipping: true,
      customerNote: '',
    });
  });

  it('a pincode the PATCH refuses is said at the pincode field', async () => {
    server.use(
      http.patch(`${API}/checkout/sess_7`, () =>
        fail(422, 'NOT_SERVICEABLE', { pincode: '900001' }),
      ),
    );
    const response = await post('details', {
      ...GUEST_DETAILS,
      pincode: '900001',
      sessionId: 'sess_7',
    });
    expect(response.headers.get('location')).toBe(
      '/checkout?problem=not-serviceable&field=pincode',
    );
  });

  it('a session that ended, or already placed its order, starts again with init', async () => {
    const calls: string[] = [];
    server.use(
      http.patch(`${API}/checkout/:id`, ({ params }) => {
        calls.push(`patch ${String(params.id)}`);
        return params.id === 'sess_gone'
          ? fail(404, 'NOT_FOUND', { sessionId: 'sess_gone' })
          : fail(409, 'CHECKOUT_ALREADY_PLACED');
      }),
      http.post(`${API}/checkout/init`, () => {
        calls.push('init');
        return ok({ id: 'sess_8' }, 201);
      }),
    );
    for (const sessionId of ['sess_gone', 'sess_done']) {
      const response = await post('details', { ...GUEST_DETAILS, sessionId });
      expect(response.headers.get('location')).toBe('/checkout/sess_8');
    }
    expect(calls).toEqual(['patch sess_gone', 'init', 'patch sess_done', 'init']);
  });
});

describe('details: billing, the note and what init answers', () => {
  it('a guest’s own billing address travels as billingAddress; a broken one names its field', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/checkout/init`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return ok({ id: 'sess_3' }, 201);
      }),
    );
    const billing = {
      'billing-fullName': 'Arjun Rao',
      'billing-phone': '',
      'billing-line1': '12 MG Road',
      'billing-city': 'Bengaluru',
      'billing-stateCode': 'KA',
      'billing-pincode': '560001',
    };
    const response = await post('details', { ...GUEST_DETAILS, billingSame: '', ...billing });
    expect(response.headers.get('location')).toBe('/checkout/sess_3');
    expect(body).toMatchObject({
      sameAsShipping: false,
      billingAddress: { fullName: 'Arjun Rao', line1: '12 MG Road', phone: '9812345678' },
    });
    const broken = await post('details', {
      ...GUEST_DETAILS,
      billingSame: '',
      ...billing,
      'billing-line1': '',
    });
    expect(broken.headers.get('location')).toBe('/checkout?problem=invalid&field=billing-line1');
  });

  it('a customer’s billing is an id from the book; a malformed id or a long note never reach the API', async () => {
    jar = CUSTOMER;
    let body: Record<string, unknown> = {};
    server.use(
      http.post(`${API}/checkout/init`, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return ok({ id: 'sess_4' }, 201);
      }),
    );
    const chosen = { addressId: 'addr_1', billingSame: '', billingAddressId: 'addr_2' };
    expect((await post('details', chosen)).headers.get('location')).toBe('/checkout/sess_4');
    expect(body).toEqual({
      shippingAddressId: 'addr_1',
      sameAsShipping: false,
      billingAddressId: 'addr_2',
    });
    const bad = await post('details', { ...chosen, billingAddressId: 'not an id' });
    expect(bad.headers.get('location')).toBe('/checkout?problem=invalid&field=billingAddressId');
    const shipping = await post('details', { ...chosen, addressId: '../x' });
    expect(shipping.headers.get('location')).toBe('/checkout?problem=invalid&field=addressId');
    const note = await post('details', { ...chosen, note: 'x'.repeat(1001) });
    expect(note.headers.get('location')).toBe('/checkout?problem=invalid&field=note');
  });

  it('a serviceability check that fails lets init decide', async () => {
    jar = CUSTOMER;
    server.use(
      http.get(`${API}/shipping/serviceability/560001`, () => HttpResponse.error()),
      http.post(`${API}/me/addresses`, () => ok({ id: 'addr_9' }, 201)),
      http.post(`${API}/checkout/init`, () => ok({ id: 'sess_6' }, 201)),
    );
    const response = await post('details', {
      addressId: 'new',
      ...ADDRESS,
      phone: '9812345678',
      billingSame: 'on',
      key: KEY,
    });
    expect(response.headers.get('location')).toBe('/checkout/sess_6');
    // Without an attempt key a customer's new address is never saved.
    const keyless = await post('details', {
      addressId: 'new',
      ...ADDRESS,
      phone: '9812345678',
      billingSame: 'on',
    });
    expect(keyless.headers.get('location')).toBe('/checkout?problem=failed');
  });

  it.each([
    [fail(422, 'CART_EMPTY'), '/cart'],
    [fail(422, 'CART_NOT_CHECKOUT_READY'), '/cart?problem=checkout-issues'],
    [fail(401, 'NOT_AUTHENTICATED'), '/checkout'],
    [fail(422, 'ADDRESS_LIMIT_REACHED'), '/checkout?problem=address-limit&field=addressId'],
    [fail(404, 'NOT_FOUND'), '/checkout?problem=address-missing&field=addressId'],
    [fail(429, 'RATE_LIMITED'), '/checkout?problem=rate-limited'],
    [
      fail(422, 'CONTACT_REQUIRED', { field: 'contact.email' }),
      '/checkout?problem=contact&field=contactEmail',
    ],
    [
      fail(422, 'VALIDATION_ERROR', [{ path: 'shippingAddress.pincode' }]),
      '/checkout?problem=invalid&field=pincode',
    ],
    [fail(400, 'VALIDATION_ERROR', [{ path: '<script>' }]), '/checkout?problem=invalid'],
    [fail(500, 'INTERNAL_ERROR'), '/checkout?problem=failed'],
  ])('init answering %# goes to %s', async (reply, location) => {
    server.use(http.post(`${API}/checkout/init`, () => reply));
    expect((await post('details', GUEST_DETAILS)).headers.get('location')).toBe(location);
  });
});

describe('place: every answer has its way on', () => {
  it.each([
    [fail(422, 'COD_UNAVAILABLE'), '/checkout/sess_1?problem=cod-unavailable'],
    [fail(409, 'COUPON_EXHAUSTED'), '/cart?problem=checkout-coupon'],
    [
      fail(409, 'COUPON_NOT_ELIGIBLE', { couponId: 'c1', rejectionCode: 'FIRST_ORDER_ONLY' }),
      '/cart?problem=checkout-coupon-ineligible',
    ],
    [
      fail(409, 'COUPON_NOT_ACTIVE', { couponId: 'c1' }),
      '/checkout/sess_1?problem=coupon-inactive',
    ],
    [fail(422, 'CART_NOT_CHECKOUT_READY'), '/cart?problem=checkout-issues'],
    [fail(422, 'ADDRESS_REQUIRED'), '/checkout?problem=invalid'],
    [fail(404, 'NOT_FOUND'), '/checkout?problem=session-ended'],
    [fail(401, 'NOT_AUTHENTICATED'), '/checkout/sess_1'],
    [fail(429, 'RATE_LIMITED'), '/checkout/sess_1?problem=rate-limited'],
    [fail(500, 'INTERNAL_ERROR'), '/checkout/sess_1?problem=failed'],
  ])('place answering %# goes to %s', async (reply, location) => {
    server.use(http.post(`${API}/checkout/sess_1/place`, () => reply));
    expect((await post('place', { sessionId: 'sess_1', key: KEY })).headers.get('location')).toBe(
      location,
    );
  });

  it('no answer at all: tried once more with the same key, then "still placing" keeps it', async () => {
    const keys: Array<string | null> = [];
    server.use(
      http.post(`${API}/checkout/sess_1/place`, ({ request }) => {
        keys.push(request.headers.get('idempotency-key'));
        return HttpResponse.error();
      }),
    );
    const response = await post('place', { sessionId: 'sess_1', key: KEY }, true);
    expect(keys).toEqual([KEY, KEY]);
    expect(await response.json()).toMatchObject({
      problem: 'placing',
      retry: true,
      location: `/checkout/sess_1?problem=placing&key=${KEY}`,
    });
  });

  it('a placement still running elsewhere is said once and never sent again (A-003)', async () => {
    let calls = 0;
    server.use(
      http.post(`${API}/checkout/sess_1/place`, () => {
        calls += 1;
        return fail(409, 'CHECKOUT_PLACEMENT_IN_PROGRESS', { sessionId: 'sess_1' });
      }),
    );
    const response = await post('place', { sessionId: 'sess_1', key: KEY }, true);
    expect(calls).toBe(1);
    expect(await response.json()).toEqual({
      ok: false,
      problem: 'in-progress',
      message:
        'Your order is still being placed. Check your orders in a moment before trying again.',
      field: null,
      location: '/checkout/sess_1?problem=in-progress',
      retry: false,
    });
  });

  it('a form without a session, without a key, or behind the trap never calls the API', async () => {
    let called = false;
    server.use(
      http.post(`${API}/checkout/:id/place`, () => {
        called = true;
        return ok({ orderNumber: 'CW/2026-27/000780' }, 201);
      }),
    );
    expect((await post('place', { key: KEY })).headers.get('location')).toBe(
      '/checkout?problem=failed',
    );
    expect((await post('place', { sessionId: 'sess_1' })).headers.get('location')).toBe(
      '/checkout/sess_1?problem=failed',
    );
    jar = [{ name: 'cw_cus_rt', value: 'refresh-token' }];
    expect((await post('place', { sessionId: 'sess_1', key: KEY })).headers.get('location')).toBe(
      '/checkout/sess_1',
    );
    expect(called).toBe(false);
  });

  it('accept: a session placed already still places (its order); any other refusal is said', async () => {
    server.use(
      http.patch(`${API}/checkout/sess_1`, () => fail(409, 'CHECKOUT_ALREADY_PLACED')),
      http.post(`${API}/checkout/sess_1/place`, () =>
        ok({ orderNumber: 'CW/2026-27/000781' }, 201),
      ),
    );
    expect(
      (await post('accept', { sessionId: 'sess_1', key: KEY })).headers.get('location'),
    ).toContain('000781');
    server.use(http.patch(`${API}/checkout/sess_1`, () => fail(429, 'RATE_LIMITED')));
    expect((await post('accept', { sessionId: 'sess_1', key: KEY })).headers.get('location')).toBe(
      '/checkout/sess_1?problem=rate-limited',
    );
  });

  it('a body that is not a form is "invalid" before anything else', async () => {
    const response = await handleCheckoutForm(
      new Request('http://localhost:3001/_cw/checkout/place', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
        body: '{}',
      }),
      'place',
    );
    expect(response.headers.get('location')).toBe('/checkout?problem=invalid');
  });
});
