import 'server-only';

import type { ShipmentStatus } from '@shared/enums';
import type { PaginationMeta } from '@shared/types/api';
import type { SessionDto } from '@shared/types/auth';
import type { AddressDto } from '@shared/types/cart';
import type { OrderDocumentDto, ShipmentTrackingDto } from '@shared/types/fulfilment';
import type { OrderDto, OrderSummaryDto, OrderTimelineEntryDto } from '@shared/types/order';

import { accountRoutes, authRoutes } from '@/lib/api/endpoints';
import { personalRequest, type PersonalSession } from '@/lib/api/personal';

/**
 * Prompt 10 B3: the account pages' reads, per request with the customer's own session and never
 * cached (lead decision 9, gate G-D). Each answers its data, "missing" (404) or "failed".
 */
export type AccountRead<T> =
  { status: 'ok'; data: T } | { status: 'missing' } | { status: 'failed' };

async function read<T>(
  work: () => Promise<{ data: unknown }>,
  valid: (value: unknown) => value is T,
): Promise<AccountRead<T>> {
  try {
    const { data } = await work();
    return valid(data) ? { status: 'ok', data } : { status: 'failed' };
  } catch (error) {
    return (error as { status?: number })?.status === 404
      ? { status: 'missing' }
      : { status: 'failed' };
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isOrderSummary = (value: unknown): value is OrderSummaryDto =>
  isRecord(value) && typeof value.orderNumber === 'string' && typeof value.status === 'string';
const isOrder = (value: unknown): value is OrderDto =>
  isOrderSummary(value) && Array.isArray((value as unknown as OrderDto).items);
const isAddress = (value: unknown): value is AddressDto =>
  isRecord(value) && typeof value.id === 'string' && typeof value.pincode === 'string';
const listOf =
  <T>(item: (value: unknown) => value is T) =>
  (value: unknown): value is T[] =>
    Array.isArray(value) && value.every(item);

export const ORDERS_PER_PAGE = 20;

/** One page of the customer's orders, newest first, with the API's paging (`PaginationMeta`). */
export interface OrderPage {
  orders: OrderSummaryDto[];
  page: number;
  totalPages: number;
  hasNext: boolean;
}

const isOrderPage = (value: unknown): value is OrderPage =>
  isRecord(value) && listOf(isOrderSummary)(value.orders);

export const readOrders = (
  session: PersonalSession,
  { page = 1, limit = ORDERS_PER_PAGE }: { page?: number; limit?: number } = {},
) =>
  read(async () => {
    const { data, meta } = await personalRequest(accountRoutes.orders, session, {
      query: { limit, page },
    });
    const paging: Partial<PaginationMeta> = isRecord(meta) ? meta : {};
    return {
      data: {
        orders: data,
        page,
        totalPages: Number.isInteger(paging.totalPages) ? Number(paging.totalPages) : page,
        hasNext: paging.hasNext === true,
      },
    };
  }, isOrderPage);

export const readOrder = (session: PersonalSession, orderNumber: string) =>
  read(() => personalRequest(accountRoutes.order, session, { params: { orderNumber } }), isOrder);

export const readTimeline = (session: PersonalSession, orderNumber: string) =>
  read(
    () => personalRequest(accountRoutes.timeline, session, { params: { orderNumber } }),
    (value: unknown): value is OrderTimelineEntryDto[] => Array.isArray(value),
  );

export const readAddresses = (session: PersonalSession) =>
  read(() => personalRequest(accountRoutes.addresses, session), listOf(isAddress));

/** BC-27: the most sessions "Where you're signed in" lists (the API pages them, newest first). */
export const SESSIONS_SHOWN = 50;

const isSession = (value: unknown): value is SessionDto =>
  isRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.createdAt === 'string' &&
  typeof value.isCurrent === 'boolean';

/** BC-27: where the customer is signed in (`GET /auth/sessions`), latest renewal first. */
export const readSessions = (session: PersonalSession) =>
  read(
    () => personalRequest(authRoutes.sessions, session, { query: { limit: SESSIONS_SHOWN } }),
    listOf(isSession),
  );

export const readAddress = (session: PersonalSession, id: string) =>
  read(() => personalRequest(accountRoutes.address, session, { params: { id } }), isAddress);

/**
 * Prompt 11 decision 8: an order's shipments as the API sends them (backend
 * `shipment.service.ts:159-182`), the shared `ShipmentTrackingDto` since BC-34 (`29227b1`: the
 * type follows the response's `timeline`), still checked here at the boundary.
 */
export type OrderShipment = ShipmentTrackingDto;

const text = (value: unknown) => (typeof value === 'string' ? value : null);

function shipmentOf(value: unknown): OrderShipment | null {
  if (!isRecord(value) || typeof value.shipmentNumber !== 'string') return null;
  const items = Array.isArray(value.items) ? value.items : [];
  const timeline = Array.isArray(value.timeline) ? value.timeline : [];
  return {
    shipmentNumber: value.shipmentNumber,
    // A status this pin does not know (a newer API) still shows, in the words' "In progress".
    status: (text(value.status) ?? '') as ShipmentStatus,
    courierName: text(value.courierName),
    awbNumber: text(value.awbNumber),
    estimatedDeliveryAt: text(value.estimatedDeliveryAt),
    shippedAt: text(value.shippedAt),
    deliveredAt: text(value.deliveredAt),
    items: items.filter(isRecord).map((item) => ({
      qty: typeof item.qty === 'number' ? item.qty : 0,
      sku: text(item.sku) ?? '',
      productName: text(item.productName) ?? '',
      variantName: text(item.variantName),
    })),
    timeline: timeline
      .filter(isRecord)
      .filter((event) => typeof event.description === 'string' && text(event.occurredAt))
      .map((event) => ({
        status: text(event.status) as ShipmentStatus | null,
        description: event.description as string,
        location: text(event.location),
        occurredAt: event.occurredAt as string,
      })),
  };
}

export async function readShipments(
  session: PersonalSession,
  orderNumber: string,
): Promise<AccountRead<OrderShipment[]>> {
  const listed = await read(
    () => personalRequest(accountRoutes.shipments, session, { params: { orderNumber } }),
    (value: unknown): value is unknown[] => Array.isArray(value),
  );
  if (listed.status !== 'ok') return listed;
  return {
    status: 'ok',
    data: listed.data.map(shipmentOf).filter((item): item is OrderShipment => item !== null),
  };
}

/**
 * Whether the order has a tax invoice to download (backend `document.controller.ts:13-33, 122-134`:
 * the shared `OrderDocumentDto` since BC-34, no URL; never `/media/documents/*`, A-009).
 */
export async function hasTaxInvoice(session: PersonalSession, orderNumber: string) {
  const listed = await read(
    () => personalRequest(accountRoutes.documents, session, { params: { orderNumber } }),
    (value: unknown): value is unknown[] => Array.isArray(value),
  );
  if (listed.status !== 'ok') return false;
  const isTaxInvoice = (document: unknown): document is OrderDocumentDto =>
    isRecord(document) && document.type === 'TAX_INVOICE' && Boolean(text(document.documentNumber));
  return listed.data.some(isTaxInvoice);
}
