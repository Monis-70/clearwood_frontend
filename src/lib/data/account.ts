import 'server-only';

import type { PaginationMeta } from '@shared/types/api';
import type { AddressDto } from '@shared/types/cart';
import type { OrderDto, OrderSummaryDto, OrderTimelineEntryDto } from '@shared/types/order';

import { accountRoutes } from '@/lib/api/endpoints';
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

export const readAddress = (session: PersonalSession, id: string) =>
  read(() => personalRequest(accountRoutes.address, session, { params: { id } }), isAddress);
