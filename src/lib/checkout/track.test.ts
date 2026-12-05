import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resultFor } from './track-results';

/**
 * 12A A5: `/track-order` without JavaScript (D61): the server action answers with a 303 (Next's
 * `redirect()` in an action) to a closed code or a two-minute answer id, never to what was typed.
 */
const mocks = vi.hoisted(() => ({ trackOrder: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`303 ${url}`);
  },
}));
vi.mock('@/lib/api/personal', () => ({ currentSession: async () => ({ customer: {} }) }));
vi.mock('@/lib/data/checkout', () => ({ trackOrder: mocks.trackOrder }));

const { trackAction } = await import('./track');

const form = (orderNumber: string, contact: string) => {
  const data = new FormData();
  data.set('orderNumber', orderNumber);
  data.set('contact', contact);
  return data;
};
const locationOf = async (data: FormData) =>
  (await trackAction(data).then(
    () => 'no redirect',
    (error: Error) => error.message,
  )) as string;

beforeEach(() => {
  mocks.trackOrder.mockReset();
});

describe('tracking without JavaScript', () => {
  it('a number or a contact it cannot use is a closed code; the API is never asked', async () => {
    expect(await locationOf(form('nonsense!', 'asha@example.com'))).toBe(
      '303 /track-order?problem=orderNumber',
    );
    expect(await locationOf(form('CW/2026-27/000123', '98'))).toBe(
      '303 /track-order?problem=contact',
    );
    expect(mocks.trackOrder).not.toHaveBeenCalled();
  });

  it('a miss or a refusal is its code; an answer is kept under an id, never the contact', async () => {
    mocks.trackOrder.mockResolvedValueOnce({ status: 'limited' });
    expect(await locationOf(form('CW/2026-27/000123', 'asha@example.com'))).toBe(
      '303 /track-order?problem=limited',
    );
    mocks.trackOrder.mockResolvedValueOnce({
      status: 'ok',
      data: {
        orderNumber: 'CW/2026-27/000123',
        status: 'CONFIRMED',
        placedAt: null,
        estimatedDeliveryMinDays: 3,
        estimatedDeliveryMaxDays: 6,
        itemCount: 1,
        grandTotalPaise: 999_900,
        shippingCity: 'Bengaluru',
        timeline: [],
      },
    });
    const location = await locationOf(form(' cw/2026-27/000123 ', '+91 98765-43210'));
    expect(mocks.trackOrder).toHaveBeenLastCalledWith(expect.anything(), {
      orderNumber: 'CW/2026-27/000123',
      phone: '9876543210',
    });
    const id = /^303 \/track-order\?result=([\w-]{22})$/.exec(location)?.[1];
    expect(location).not.toContain('9876543210');
    expect(resultFor(id)).toMatchObject({ status: 'Confirmed', eta: '3–6 days after the order' });
  });
});
