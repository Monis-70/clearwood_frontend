import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/tests/msw';

import { trackInBrowser } from './track-api';

/** 12A A5: `/track-order` with JavaScript asks the API from the browser (D61). */
const TRACK = 'http://localhost:3001/api/v1/orders/track';
const INPUT = { orderNumber: 'CW/2026-27/000123', email: 'asha@example.com' };

describe('tracking from the browser', () => {
  it('sends the number and the contact in the body, and says the answer in words', async () => {
    let body: unknown = null;
    server.use(
      http.post(TRACK, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          success: true,
          data: {
            orderNumber: 'CW/2026-27/000123',
            status: 'DELIVERED',
            placedAt: null,
            estimatedDeliveryMinDays: null,
            estimatedDeliveryMaxDays: null,
            itemCount: 2,
            grandTotalPaise: 4_657_500,
            shippingCity: 'Bengaluru',
            timeline: [],
          },
          meta: null,
        });
      }),
    );
    const state = await trackInBrowser(INPUT);
    expect(body).toEqual(INPUT);
    expect(state).toMatchObject({
      kind: 'found',
      view: { status: 'Delivered', pieces: '2 pieces', total: '₹46,575', eta: null },
    });
  });

  it('a miss, a refusal and the limit each have their state; anything else is a failure', async () => {
    const answers: Array<[Response, string]> = [
      [
        HttpResponse.json({ success: false, error: { code: 'NOT_FOUND' } }, { status: 404 }),
        'missing',
      ],
      [
        HttpResponse.json({ success: false, error: { code: 'VALIDATION_ERROR' } }, { status: 422 }),
        'missing',
      ],
      [
        HttpResponse.json({ success: false, error: { code: 'RATE_LIMITED' } }, { status: 429 }),
        'limited',
      ],
      [HttpResponse.json({ success: true, data: { orderNumber: 7 }, meta: null }), 'failed'],
      [
        HttpResponse.json({ success: false, error: { code: 'INTERNAL_ERROR' } }, { status: 500 }),
        'failed',
      ],
    ];
    for (const [reply, kind] of answers) {
      server.use(http.post(TRACK, () => reply));
      expect((await trackInBrowser(INPUT)).kind).toBe(kind);
    }
  });
});
