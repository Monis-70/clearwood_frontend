import type { OrderSummaryDto } from '@shared/types/order';

import Link from 'next/link';

import { orderStatusWords } from '@/lib/account/words';
import { formatPaise, plural } from '@/lib/format/number';
import { orderPath } from '@/lib/urls';

const DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});
export const formatDate = (value: string | null) => (value ? DATE.format(new Date(value)) : null);

/** Prompt 10 B3: one order in a list: its number, date, status in words and the API's total. */
export function OrderCard({ order }: { order: OrderSummaryDto }) {
  const placed = formatDate(order.placedAt ?? order.createdAt);
  return (
    <li
      className="flex flex-col gap-1 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      data-order={order.orderNumber}
    >
      <div className="min-w-0">
        <Link
          href={orderPath(order.orderNumber)}
          prefetch={false}
          className="text-body font-medium text-ink underline-offset-4 hover:underline"
        >
          Order {order.orderNumber}
        </Link>
        <p className="text-small text-ink-soft">
          {[
            placed ? `Placed ${placed}` : null,
            order.firstItemName,
            order.itemCount > 1
              ? `${plural(order.itemCount, { one: 'piece', other: 'pieces' })}`
              : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      <div className="flex shrink-0 items-baseline gap-4 sm:flex-col sm:items-end sm:gap-0">
        <p className="text-small font-medium text-ink" data-order-status="">
          {orderStatusWords(order.status)}
        </p>
        <p className="text-body text-ink tabular">{formatPaise(order.grandTotalPaise)}</p>
      </div>
    </li>
  );
}
