import { shipmentStatusWords } from '@/lib/account/words';
import { describeError } from '@/lib/api/errors';

import { dateWords } from './track-view';

/**
 * 13A (D80): the public shipment-tracking page's states and words. `GET /track/shipments/{awb}`
 * (backend `fulfilment.controller.ts` `trackByAwb`, `shipment.service.ts` `toPublicTrackingDto`)
 * answers the tracking number, the status, the courier, the expected and the delivered dates and
 * the customer-visible events, oldest first: no items, no address, no amount, nothing that names
 * the buyer. It has no shared type (its OpenAPI is `anyObject`), so the shape is checked here at
 * the boundary (D13), and the page shows that and nothing more.
 */

/** The API's rule for a tracking number (`fulfilment.routes.ts`: 3 to 60 characters, trimmed). */
export const AWB_MIN = 3;
export const AWB_MAX = 60;

/** The tracking number to ask for, or null when the API's own rule would refuse it. */
export function awbOf(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const awb = value.trim();
  return awb.length >= AWB_MIN && awb.length <= AWB_MAX ? awb : null;
}

export interface PublicShipmentTracking {
  awbNumber: string | null;
  status: string;
  courierName: string | null;
  estimatedDeliveryAt: string | null;
  deliveredAt: string | null;
  timeline: Array<{
    status: string | null;
    description: string;
    location: string | null;
    occurredAt: string;
  }>;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : null);

/** The answer, or null when it is not one (an event without words or a time is left out). */
export function publicTrackingOf(value: unknown): PublicShipmentTracking | null {
  if (!isRecord(value) || typeof value.status !== 'string' || !Array.isArray(value.timeline)) {
    return null;
  }
  return {
    awbNumber: text(value.awbNumber),
    status: value.status,
    courierName: text(value.courierName),
    estimatedDeliveryAt: text(value.estimatedDeliveryAt),
    deliveredAt: text(value.deliveredAt),
    timeline: value.timeline
      .filter(isRecord)
      .filter((event) => typeof event.description === 'string' && text(event.occurredAt))
      .map((event) => ({
        status: text(event.status),
        description: event.description as string,
        location: text(event.location),
        occurredAt: event.occurredAt as string,
      })),
  };
}

/**
 * Shipments still on their way: only these say when they are expected. A delivered one says
 * when it was delivered; a cancelled, returning or lost one says neither.
 */
const ON_ITS_WAY: ReadonlySet<string> = new Set([
  'DRAFT',
  'READY',
  'AWB_ASSIGNED',
  'PICKUP_SCHEDULED',
  'PICKED_UP',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'UNDELIVERED',
]);

/** One shipment in words: D62's status words, the API's own event descriptions. */
export interface ShipmentView {
  awb: string;
  status: string;
  courier: string | null;
  delivered: string | null;
  expected: string | null;
  events: Array<{ key: string; description: string; place: string | null; at: string | null }>;
}

export function toShipmentView(tracking: PublicShipmentTracking, asked: string): ShipmentView {
  const delivered = tracking.status === 'DELIVERED' ? dateWords(tracking.deliveredAt) : null;
  return {
    awb: tracking.awbNumber ?? asked,
    status: shipmentStatusWords(tracking.status),
    courier: tracking.courierName,
    delivered,
    expected:
      !delivered && ON_ITS_WAY.has(tracking.status)
        ? dateWords(tracking.estimatedDeliveryAt)
        : null,
    events: tracking.timeline.map((event, index) => ({
      key: `${event.occurredAt}-${index}`,
      description: event.description,
      place: event.location,
      at: dateWords(event.occurredAt),
    })),
  };
}

export type ShipmentState =
  | { kind: 'idle' }
  | { kind: 'found'; awb: string; view: ShipmentView }
  | { kind: 'invalid' | 'missing' | 'limited'; awb: string }
  | { kind: 'failed'; awb: string; message: string };

export const SHIPMENT_WORDS = {
  invalid: 'Please enter the tracking number: 3 to 60 characters.',
  missing: 'We couldn’t find a shipment with that tracking number. Please check it and try again.',
  // BC-32 (backend `550a715`): the API's 429, in the words its contract row asks for.
  limited: 'That was a lot of tries in a minute. Please wait a moment and try again.',
} as const;

/** The API down, slow or answering something else: the error matrix's own words. */
export function unavailableWords(error: unknown): string {
  const { title, message } = describeError(error);
  return `${title}. ${message}`;
}

/** What the page says, and where: at the field (the number itself) or above the form. */
export function shipmentMessage(
  state: ShipmentState,
): { at: 'field' | 'form'; text: string } | null {
  switch (state.kind) {
    case 'invalid':
    case 'missing':
      return { at: 'field', text: SHIPMENT_WORDS[state.kind] };
    case 'limited':
      return { at: 'form', text: SHIPMENT_WORDS.limited };
    case 'failed':
      return { at: 'form', text: state.message };
    default:
      return null;
  }
}
