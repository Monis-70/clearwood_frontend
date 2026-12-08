import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { server } from '@/tests/msw';

import {
  awbOf,
  publicTrackingOf,
  shipmentMessage,
  toShipmentView,
  unavailableWords,
  type PublicShipmentTracking,
} from './shipment-words';

vi.mock('next/cache', () => ({ cacheLife: () => undefined, cacheTag: () => undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    getAll: () => [
      { name: 'cw_cus_at', value: 'a.b.c' },
      { name: 'cw_cart', value: 'guest-cart-cookie' },
    ],
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9, 10.0.0.2' }),
}));

const API = 'http://127.0.0.1:7999/api/v1';
const ok = (data: unknown) => HttpResponse.json({ success: true, data, meta: null });
const fail = (status: number, code: string) =>
  HttpResponse.json({ success: false, error: { code, message: 'raw', details: null } }, { status });

const ANSWER: PublicShipmentTracking = {
  awbNumber: 'FX000118IN',
  status: 'IN_TRANSIT',
  courierName: 'Fixture Couriers',
  estimatedDeliveryAt: '2026-11-24T18:00:00.000Z',
  deliveredAt: null,
  timeline: [
    {
      status: 'PICKED_UP',
      description: 'Picked up from our workshop',
      location: 'Jodhpur',
      occurredAt: '2026-11-21T09:00:00.000Z',
    },
    {
      status: 'IN_TRANSIT',
      description: 'Reached the Bengaluru hub',
      location: null,
      occurredAt: '2026-11-22T21:30:00.000Z',
    },
  ],
};

describe('the shipment words (13A, D80)', () => {
  it('asks only for a number the API’s rule allows: 3 to 60 characters, trimmed', () => {
    expect(awbOf('  FX000118IN ')).toBe('FX000118IN');
    expect(awbOf('abc')).toBe('abc');
    expect(awbOf('ab')).toBeNull();
    expect(awbOf('   ')).toBeNull();
    expect(awbOf('x'.repeat(60))).toBe('x'.repeat(60));
    expect(awbOf('x'.repeat(61))).toBeNull();
    expect(awbOf(['FX000118IN'])).toBeNull();
    expect(awbOf(undefined)).toBeNull();
  });

  it('trusts the answer only in its shape; an event without words or a time is left out', () => {
    expect(publicTrackingOf(null)).toBeNull();
    expect(publicTrackingOf({ status: 'IN_TRANSIT' })).toBeNull();
    expect(publicTrackingOf({ timeline: [] })).toBeNull();
    const read = publicTrackingOf({
      ...ANSWER,
      shipmentNumber: 'SHP-1',
      timeline: [...ANSWER.timeline, { description: 'no time' }, { occurredAt: 'x' }, 'junk'],
    });
    expect(read).toEqual(ANSWER);
  });

  it('says the status in D62’s words, the events oldest first, and when it is expected', () => {
    expect(toShipmentView(ANSWER, 'fx000118in')).toEqual({
      awb: 'FX000118IN',
      status: 'On its way',
      courier: 'Fixture Couriers',
      delivered: null,
      expected: '24 Nov 2026',
      events: [
        {
          key: '2026-11-21T09:00:00.000Z-0',
          description: 'Picked up from our workshop',
          place: 'Jodhpur',
          at: '21 Nov 2026',
        },
        {
          key: '2026-11-22T21:30:00.000Z-1',
          description: 'Reached the Bengaluru hub',
          place: null,
          at: '23 Nov 2026',
        },
      ],
    });
    const delivered = toShipmentView(
      { ...ANSWER, status: 'DELIVERED', deliveredAt: '2026-11-23T15:20:00.000Z' },
      'FX',
    );
    expect([delivered.status, delivered.delivered, delivered.expected]).toEqual([
      'Delivered',
      '23 Nov 2026',
      null,
    ]);
    // A cancelled, returning or lost parcel is not "expected".
    for (const status of ['CANCELLED', 'RTO_INITIATED', 'LOST']) {
      expect(toShipmentView({ ...ANSWER, status }, 'FX').expected, status).toBeNull();
    }
    expect(toShipmentView({ ...ANSWER, awbNumber: null }, 'asked-1').awb).toBe('asked-1');
  });

  it('says a wrong number at the field, a limit or a failure above the form', () => {
    expect(shipmentMessage({ kind: 'idle' })).toBeNull();
    expect(shipmentMessage({ kind: 'invalid', awb: 'ab' })).toEqual({
      at: 'field',
      text: 'Please enter the tracking number: 3 to 60 characters.',
    });
    expect(shipmentMessage({ kind: 'missing', awb: 'FX1' })).toEqual({
      at: 'field',
      text: 'We couldn’t find a shipment with that tracking number. Please check it and try again.',
    });
    expect(shipmentMessage({ kind: 'limited', awb: 'FX1' })).toEqual({
      at: 'form',
      text: 'That was a lot of tries in a minute. Please wait a moment and try again.',
    });
    expect(unavailableWords(new Error('boom'))).toBe(
      'Something went wrong on our side. It isn’t you. Please try again in a moment.',
    );
  });
});

describe('shipmentState: the page’s one read (13A, D80, D81)', () => {
  let seen: Headers[] = [];
  let asked: string[] = [];
  const answer = (reply: () => Response) =>
    server.use(
      http.get(`${API}/track/shipments/:awb`, ({ request, params }) => {
        seen.push(request.headers);
        asked.push(String(params.awb));
        return reply();
      }),
    );

  beforeEach(() => {
    seen = [];
    asked = [];
    vi.resetModules();
  });

  it('says a number the API would refuse at once, without asking it', async () => {
    const { shipmentState } = await import('./shipment');
    // No handler: any request would fail the test (src/tests/msw.ts).
    expect(await shipmentState(undefined)).toEqual({ kind: 'idle' });
    expect(await shipmentState('ab')).toEqual({ kind: 'invalid', awb: 'ab' });
    expect(await shipmentState('  ')).toEqual({ kind: 'invalid', awb: '  ' });
    expect(await shipmentState(['x', 'FX000118IN'])).toEqual({ kind: 'invalid', awb: 'x' });
  });

  it('asks as this shopper: their address chain, no cookie and never the SSR token; then keeps the answer', async () => {
    vi.stubEnv('CLEARWOOD_INTERNAL_TOKEN', 'internal-token-1234567890-abcdefghij');
    const { shipmentState } = await import('./shipment');
    answer(() => ok(ANSWER));
    const found = await shipmentState(' FX000118IN ');
    expect(found).toMatchObject({
      kind: 'found',
      awb: 'FX000118IN',
      view: { status: 'On its way' },
    });
    expect(asked).toEqual(['FX000118IN']);
    expect(seen[0]?.get('x-forwarded-for')).toBe('203.0.113.9, 10.0.0.2');
    expect(seen[0]?.get('x-cw-internal')).toBeNull();
    expect(seen[0]?.get('cookie')).toBeNull();
    // A reload within two minutes costs neither the shopper's budget nor a call.
    expect(await shipmentState('FX000118IN')).toEqual(found);
    expect(asked).toHaveLength(1);
    vi.unstubAllEnvs();
  });

  it('says a miss, the limit (BC-32) and an API that is down, and keeps none of them', async () => {
    const { shipmentState } = await import('./shipment');
    const replies = [
      () => fail(404, 'NOT_FOUND'),
      () => fail(429, 'RATE_LIMITED'),
      () => fail(503, 'SERVICE_UNAVAILABLE'),
      () => HttpResponse.error(),
      () => ok({ unexpected: true }),
    ];
    answer(() => (replies.shift() ?? (() => fail(500, 'X')))());
    expect(await shipmentState('FX404')).toEqual({ kind: 'missing', awb: 'FX404' });
    expect(await shipmentState('FX404')).toEqual({ kind: 'limited', awb: 'FX404' });
    const down = {
      kind: 'failed',
      awb: 'FX404',
      message: 'Something went wrong on our side. It isn’t you. Please try again in a moment.',
    };
    // 774208c: the API's own 503 says its database is briefly out of reach.
    expect(await shipmentState('FX404')).toEqual({
      ...down,
      message: 'We couldn’t reach our shop just now. Please try again in a moment.',
    });
    expect(await shipmentState('FX404')).toEqual(down);
    expect(await shipmentState('FX404')).toEqual(down);
    expect(asked).toHaveLength(5);
  });
});
