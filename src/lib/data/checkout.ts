import 'server-only';

import type { CheckoutSessionDto, OrderTrackingDto } from '@shared/types/order';

import { checkoutRoutes } from '@/lib/api/endpoints';
import { anonymousSession, personalRequest, type PersonalSession } from '@/lib/api/personal';
import { publicTrackingOf, type PublicShipmentTracking } from '@/lib/checkout/shipment-words';
import { isTracking } from '@/lib/checkout/track-view';

/**
 * Prompt 11 A1 (D58, D61): checkout's reads, per request with the shopper's own session and never
 * cached (gate G-D). Each answers its data, "missing" (the API's 404: not this shopper's, or
 * gone), "limited" (429) or "failed".
 */
export type CheckoutRead<T> =
  { status: 'ok'; data: T } | { status: 'missing' } | { status: 'limited' } | { status: 'failed' };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function failure(error: unknown): CheckoutRead<never> {
  const status = (error as { status?: number })?.status;
  if (status === 404) return { status: 'missing' };
  if (status === 429) return { status: 'limited' };
  return { status: 'failed' };
}

/** The boundary check (D13): what the review reads, or nothing is trusted. */
export function isCheckoutSession(value: unknown): value is CheckoutSessionDto {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.status !== 'string') {
    return false;
  }
  const money = value.breakdown;
  return (
    Array.isArray(value.methods) &&
    isRecord(money) &&
    Array.isArray(money.lines) &&
    typeof money.grandTotalPaise === 'number' &&
    typeof value.quotedTotalPaise === 'number'
  );
}

export async function readCheckout(
  session: PersonalSession,
  sessionId: string,
): Promise<CheckoutRead<CheckoutSessionDto>> {
  try {
    const { data } = await personalRequest<unknown>(checkoutRoutes.get, session, {
      params: { sessionId },
    });
    return isCheckoutSession(data) ? { status: 'ok', data } : { status: 'failed' };
  } catch (error) {
    return failure(error);
  }
}

/**
 * `POST /orders/track` from the server (the confirmation, and tracking without JavaScript): no
 * cookie travels, the shopper's address chain does (`X-Forwarded-For`, limited per IP, BC-5).
 * The contact is only ever in this request's body.
 */
export async function trackOrder(
  session: PersonalSession,
  input: { orderNumber: string; email?: string; phone?: string },
): Promise<CheckoutRead<OrderTrackingDto>> {
  try {
    const { data } = await personalRequest<unknown>(
      checkoutRoutes.track,
      anonymousSession(session),
      { body: input },
    );
    return isTracking(data) ? { status: 'ok', data } : { status: 'failed' };
  } catch (error) {
    // The API's own check of a number or contact it can't match is the same miss, in one sentence.
    const status = (error as { status?: number })?.status;
    return status === 400 || status === 422 ? { status: 'missing' } : failure(error);
  }
}

export type ShipmentRead =
  | { status: 'ok'; data: PublicShipmentTracking }
  | { status: 'missing' | 'limited' | 'invalid' }
  | { status: 'failed'; error: unknown };

/**
 * 13A (D80, D81): `GET /track/shipments/{awb}` from the server (the page renders the answer, with
 * JavaScript or without). No cookie travels; the shopper's address chain does: the API's
 * `shipment-track` limiter counts per client (BC-32), and the SSR token never exempts a named
 * limiter, so without it every shopper would share this server's one budget.
 */
export async function trackShipment(session: PersonalSession, awb: string): Promise<ShipmentRead> {
  try {
    const { data } = await personalRequest<unknown>(
      checkoutRoutes.trackShipment,
      anonymousSession(session),
      { params: { awb } },
    );
    const tracking = publicTrackingOf(data);
    return tracking ? { status: 'ok', data: tracking } : { status: 'failed', error: null };
  } catch (error) {
    const status = (error as { status?: number })?.status;
    if (status === 404) return { status: 'missing' };
    if (status === 429) return { status: 'limited' };
    if (status === 400 || status === 422) return { status: 'invalid' };
    return { status: 'failed', error };
  }
}
