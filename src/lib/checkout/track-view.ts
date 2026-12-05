import type { OrderTrackingDto } from '@shared/types/order';

import { orderStatusWords } from '@/lib/account/words';
import { formatPaise, plural } from '@/lib/format/number';

import type { TrackView } from './track-words';
import { etaDays } from './words';

const DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export function dateWords(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : DATE.format(date);
}

/** Orders still on their way to the shopper: only these carry a delivery estimate. */
export const ON_ITS_WAY: ReadonlySet<string> = new Set([
  'CONFIRMED',
  'PROCESSING',
  'READY_TO_SHIP',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
]);

/** The API's estimate counts days from the order, so a later visit says so. */
export function estimateWords(min: number | null, max: number | null): string | null {
  const days = etaDays(min, max);
  return days ? `${days} after the order` : null;
}

/** `POST /orders/track`'s answer in words (the server action, and the browser's lazy chunk). */
export function toTrackView(order: OrderTrackingDto): TrackView {
  return {
    orderNumber: order.orderNumber,
    status: orderStatusWords(order.status),
    placed: dateWords(order.placedAt),
    eta: ON_ITS_WAY.has(order.status)
      ? estimateWords(order.estimatedDeliveryMinDays, order.estimatedDeliveryMaxDays)
      : null,
    pieces: plural(order.itemCount, { one: 'piece', other: 'pieces' }),
    total: formatPaise(order.grandTotalPaise),
    city: order.shippingCity,
    steps: order.timeline
      .filter((entry) => entry.isCustomerVisible !== false)
      .map((entry) => ({
        key: entry.id,
        status: orderStatusWords(entry.toStatus),
        at: dateWords(entry.createdAt),
      })),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The boundary check (D13). */
export const isTracking = (value: unknown): value is OrderTrackingDto =>
  isRecord(value) &&
  typeof value.orderNumber === 'string' &&
  typeof value.status === 'string' &&
  typeof value.grandTotalPaise === 'number' &&
  Array.isArray(value.timeline);
