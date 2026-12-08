import { describe, expect, it } from 'vitest';

import { cancelFlags } from '../../e2e/fake-api/account';

/**
 * 13B A1 (backend `d62f98f`, A-037): the fake holds a shopper to the cancellation window as the
 * API does. Its clock is its fixture date (2026-12-04T00:00:00Z), so these answers never drift.
 */
const FIXTURE_DATE = Date.parse('2026-12-04T00:00:00.000Z');
const hoursBefore = (hours: number) => new Date(FIXTURE_DATE - hours * 3_600_000).toISOString();

describe('the fake’s cancellation window', () => {
  it('says until when a confirmed order can be cancelled, 24 hours after it was placed', () => {
    expect(cancelFlags('CONFIRMED', 'UNFULFILLED', hoursBefore(2))).toEqual({
      cancellable: true,
      cancelBlockedReason: null,
      cancellableUntil: '2026-12-04T22:00:00.000Z',
    });
  });

  it('closes the window after 24 hours, with WINDOW_CLOSED and no date', () => {
    expect(cancelFlags('PROCESSING', 'UNFULFILLED', hoursBefore(30))).toEqual({
      cancellable: false,
      cancelBlockedReason: 'WINDOW_CLOSED',
      cancellableUntil: null,
    });
  });

  it('does not bind an order still waiting for payment, nor date a dispatched one', () => {
    expect(cancelFlags('PENDING_PAYMENT', 'UNFULFILLED', hoursBefore(30)).cancellableUntil).toBe(
      null,
    );
    expect(cancelFlags('PENDING_PAYMENT', 'UNFULFILLED', hoursBefore(30)).cancellable).toBe(true);
    expect(cancelFlags('SHIPPED', 'FULFILLED', hoursBefore(2))).toEqual({
      cancellable: false,
      cancelBlockedReason: 'DISPATCHED',
      cancellableUntil: null,
    });
  });
});
