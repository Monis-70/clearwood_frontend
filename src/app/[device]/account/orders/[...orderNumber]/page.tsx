import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import type { OrderAddressDto, OrderDto } from '@shared/types/order';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { formatDate } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { AccountUnavailable, SigningInPage } from '@/components/account/states';
import { accountState } from '@/lib/account/page';
import { orderStatusWords } from '@/lib/account/words';
import { readOrder, readTimeline } from '@/lib/data/account';
import { formatPaise } from '@/lib/format/number';
import { ACCOUNT_PATHS, orderPath } from '@/lib/urls';

import Link from 'next/link';

export const instant = false;

export const metadata: Metadata = {
  title: 'Order',
  robots: { index: false, follow: false },
};

const ORDER_NUMBER = /^[A-Z0-9/-]{4,40}$/;

/**
 * The order number from the address: one segment with its `/` sent as `%2F` (how the storefront
 * links it), or the plain segments a shopper typed; both are the same order (lead decision 9).
 */
function orderNumberOf(segments: string[]): string | null {
  let value = segments.join('/');
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  value = value.trim().toUpperCase();
  return ORDER_NUMBER.test(value) ? value : null;
}

function AddressBlock({ title, address }: { title: string; address: OrderAddressDto }) {
  return (
    <div>
      <h3 className="text-small font-medium text-ink">{title}</h3>
      <address className="mt-1 text-small text-ink-soft not-italic">
        <span className="block">{address.fullName}</span>
        <span className="block">{address.line1}</span>
        {address.line2 ? <span className="block">{address.line2}</span> : null}
        <span className="block">
          {address.city}, {address.state} {address.pincode}
        </span>
      </address>
    </div>
  );
}

/**
 * Rows of money from the order itself (frozen at placement), each only when it has one. GST is a
 * row only when it was added on top; when prices included it, it is a note under the total (as on
 * the cart, D53), so the rows always add up to the API's total.
 */
function totals(order: OrderDto) {
  const taxIncluded = order.breakdown?.pricesIncludeTax === true;
  return [
    { key: 'subtotal', label: 'Subtotal', paise: order.subtotalPaise, sign: '', show: true },
    {
      key: 'discount',
      label: order.couponCode ? `Discount (${order.couponCode})` : 'Discount',
      paise: order.discountPaise,
      sign: '−',
      show: order.discountPaise > 0,
    },
    { key: 'shipping', label: 'Delivery', paise: order.shippingPaise, sign: '', show: true },
    {
      key: 'tax',
      label: 'GST',
      paise: order.taxPaise,
      sign: '',
      show: order.taxPaise > 0 && !taxIncluded,
    },
    {
      key: 'rounding',
      label: 'Rounding',
      paise: order.roundingPaise,
      sign: '',
      show: order.roundingPaise !== 0,
    },
  ].filter((row) => row.show);
}

/** Prompt 10 B3: one order: its status, timeline, pieces, addresses and the API's totals. */
export default async function OrderPage({
  params,
}: PageProps<'/[device]/account/orders/[...orderNumber]'>) {
  const { orderNumber: segments } = await params;
  const number = orderNumberOf(segments);
  if (!number) notFound();
  const path = orderPath(number);
  const state = await accountState(path);
  if (state.kind === 'refresh') return <SigningInPage next={path} />;
  if (state.kind === 'failed')
    return <AccountUnavailable retry={path} heading={`Order ${number}`} />;
  const [order, timeline] = await Promise.all([
    readOrder(state.session, number),
    readTimeline(state.session, number),
  ]);
  if (order.status === 'missing') notFound();
  if (order.status === 'failed')
    return <AccountUnavailable retry={path} heading={`Order ${number}`} />;
  const data = order.data;
  const placed = formatDate(data.placedAt ?? data.createdAt);
  const steps =
    timeline.status === 'ok' ? timeline.data.filter((entry) => entry.isCustomerVisible) : [];
  return (
    <AccountShell
      current="orders"
      heading={
        <>
          Order <span className="whitespace-nowrap">{data.orderNumber}</span>
        </>
      }
      notice={<PageNotice text={null} tone="done" />}
    >
      <div className="flex flex-col gap-10" data-order-detail={data.orderNumber}>
        <section aria-labelledby="order-status">
          <h2 id="order-status" className="sr-only">
            Status
          </h2>
          <p className="text-h4 font-medium text-ink" data-order-status="">
            {orderStatusWords(data.status)}
          </p>
          {placed ? <p className="text-small text-ink-soft">Placed {placed}</p> : null}
          {steps.length > 0 ? (
            <ol
              className="mt-4 flex flex-col gap-2 border-l border-line pl-4"
              data-order-timeline=""
            >
              {steps.map((entry) => (
                <li key={entry.id} className="text-small text-ink-soft">
                  <span className="font-medium text-ink">{orderStatusWords(entry.toStatus)}</span>
                  {formatDate(entry.createdAt) ? ` · ${formatDate(entry.createdAt)}` : ''}
                </li>
              ))}
            </ol>
          ) : null}
        </section>
        <section aria-labelledby="order-pieces">
          <h2 id="order-pieces" className="font-display text-h3 text-ink">
            Pieces
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {data.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="text-body font-medium text-ink">{item.productName}</p>
                  <p className="text-small text-ink-soft">
                    {[
                      item.variantName,
                      ...item.optionLabels.map((option) => `${option.label}: ${option.value}`),
                      `Quantity ${item.qty}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <p className="shrink-0 text-body text-ink tabular">
                  {formatPaise(item.lineTotalPaise)}
                </p>
              </li>
            ))}
          </ul>
          <dl className="mt-4 ml-auto flex max-w-sm flex-col gap-2 text-body">
            {totals(data).map((row) => (
              <div key={row.key} className="flex justify-between gap-4" data-order-row={row.key}>
                <dt className="text-ink-soft">{row.label}</dt>
                <dd className="text-ink tabular">
                  {row.sign}
                  {formatPaise(row.paise)}
                </dd>
              </div>
            ))}
            <div
              className="flex justify-between gap-4 border-t border-line pt-2"
              data-order-row="total"
            >
              <dt className="font-medium text-ink">Total</dt>
              <dd className="font-medium text-ink tabular">{formatPaise(data.grandTotalPaise)}</dd>
            </div>
          </dl>
          {data.breakdown?.pricesIncludeTax === true && data.taxPaise > 0 ? (
            <p className="mt-1 ml-auto max-w-sm text-right text-small text-ink-soft">
              Includes {formatPaise(data.taxPaise)} GST
            </p>
          ) : null}
        </section>
        {data.shippingAddress || data.billingAddress ? (
          <section aria-labelledby="order-addresses" className="grid gap-6 sm:grid-cols-2">
            <h2 id="order-addresses" className="sr-only">
              Addresses
            </h2>
            {data.shippingAddress ? (
              <AddressBlock title="Delivering to" address={data.shippingAddress} />
            ) : null}
            {data.billingAddress ? (
              <AddressBlock title="Billing" address={data.billingAddress} />
            ) : null}
          </section>
        ) : null}
        <p>
          <Link href={ACCOUNT_PATHS.orders} prefetch={false} className={quietLink}>
            All orders
          </Link>
        </p>
      </div>
    </AccountShell>
  );
}
