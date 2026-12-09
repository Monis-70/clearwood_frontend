import type { Metadata } from 'next';

import type { OrderAddressDto, OrderDto } from '@shared/types/order';

import { AccountShell, quietLink } from '@/components/account/account-shell';
import { CancelBlocked, CancelOrder } from '@/components/account/cancel-order';
import { formatDate } from '@/components/account/order-card';
import { PageNotice } from '@/components/account/page-notice';
import { AccountMissing, AccountUnavailable, SigningInPage } from '@/components/account/states';
import { SignInFirst } from '@/components/layout/page-message';
import { accountState, resultOf } from '@/lib/account/page';
import { accountOrderTarget } from '@/lib/account/paths';
import {
  cancelBlockedWords,
  cancelUntilWords,
  NOT_CANCELLABLE,
  orderStatusWords,
  shipmentStatusWords,
} from '@/lib/account/words';
import {
  hasTaxInvoice,
  readOrder,
  readShipments,
  readTimeline,
  type OrderShipment,
} from '@/lib/data/account';
import { formatPaise } from '@/lib/format/number';
import { ACCOUNT_PATHS, orderCancelPath, orderPath } from '@/lib/urls';

import Link from 'next/link';

export const instant = false;

const ROBOTS = { index: false, follow: false } as const;

/** The order, or its cancel page (BC-9): one catch-all, because a number carries `/`. */
export async function generateMetadata({
  params,
}: PageProps<'/[device]/account/orders/[...orderNumber]'>): Promise<Metadata> {
  const target = accountOrderTarget((await params).orderNumber);
  return { title: target?.view === 'cancel' ? 'Cancel order' : 'Order', robots: ROBOTS };
}

const missing = (
  <AccountMissing
    heading="We can’t find that order"
    text="It isn’t one of the orders on your account. Check the number, or see all your orders."
    href={ACCOUNT_PATHS.orders}
    action="See your orders"
  />
);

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

/**
 * One shipment as the API sends it (F12, BC-34): the courier, the AWB, the status in words, the
 * estimate and its events. Never a link to a public tracking page (BC-32).
 */
function Shipment({ shipment }: { shipment: OrderShipment }) {
  const facts = [
    shipment.courierName ? ['Courier', shipment.courierName] : null,
    shipment.awbNumber ? ['Tracking number', shipment.awbNumber] : null,
    shipment.shippedAt ? ['Shipped', formatDate(shipment.shippedAt)] : null,
    shipment.deliveredAt
      ? ['Delivered', formatDate(shipment.deliveredAt)]
      : shipment.estimatedDeliveryAt
        ? ['Expected', formatDate(shipment.estimatedDeliveryAt)]
        : null,
  ].filter((fact): fact is [string, string] => fact !== null && fact[1] !== null);
  return (
    <li className="py-4" data-shipment={shipment.shipmentNumber}>
      <p className="text-body font-medium text-ink">
        {shipmentStatusWords(shipment.status)}{' '}
        <span className="ml-1 text-small font-normal text-ink-soft">
          · Shipment {shipment.shipmentNumber}
        </span>
      </p>
      {facts.length > 0 ? (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-small">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-soft">{term}</dt>
              <dd className="text-ink tabular">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {shipment.items.length > 0 ? (
        <p className="mt-2 text-small text-ink-soft">
          {shipment.items
            .map(
              (item) =>
                `${item.qty} × ${item.productName}${item.variantName ? ` (${item.variantName})` : ''}`,
            )
            .join(', ')}
        </p>
      ) : null}
      {shipment.timeline.length > 0 ? (
        <ol className="mt-3 flex flex-col gap-1 border-l border-line pl-4" data-shipment-events="">
          {shipment.timeline.map((event, index) => (
            <li key={`${event.occurredAt}-${index}`} className="text-small text-ink-soft">
              <span className="text-ink">{event.description}</span>
              {[event.location, formatDate(event.occurredAt)].filter(Boolean).length > 0
                ? ` · ${[event.location, formatDate(event.occurredAt)].filter(Boolean).join(' · ')}`
                : ''}
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}

/** Prompt 10 B3: one order: its status, timeline, pieces, addresses and the API's totals. */
export default async function OrderPage({
  params,
  searchParams,
}: PageProps<'/[device]/account/orders/[...orderNumber]'>) {
  const [{ orderNumber: segments }, search] = await Promise.all([params, searchParams]);
  const target = accountOrderTarget(segments);
  // The proxy answers a malformed number with a real 404 (D65); this only guards the reads below.
  if (!target) return missing;
  const { number } = target;
  const cancelling = target.view === 'cancel';
  const path = cancelling ? orderCancelPath(number) : orderPath(number);
  const state = await accountState(path);
  if (state.kind === 'refresh') return <SigningInPage next={path} />;
  if (state.kind === 'sign-in') return <SignInFirst href={state.href} />;
  if (state.kind === 'failed')
    return <AccountUnavailable retry={path} heading={`Order ${number}`} />;
  const result = resultOf(search);
  if (cancelling) {
    // BC-9: the cancel page reads the order alone (its timeline, shipments and invoice are not
    // shown there).
    const order = await readOrder(state.session, number);
    if (order.status === 'missing') return missing;
    if (order.status === 'failed')
      return <AccountUnavailable retry={path} heading={`Order ${number}`} />;
    return (
      <CancelOrder
        order={order.data}
        result={result}
        refused={search.problem === NOT_CANCELLABLE}
      />
    );
  }
  // Prompt 11 decision 8 (D62): its shipments, and whether an invoice is there to download.
  const [order, timeline, shipments, invoice] = await Promise.all([
    readOrder(state.session, number),
    readTimeline(state.session, number),
    readShipments(state.session, number),
    hasTaxInvoice(state.session, number),
  ]);
  if (order.status === 'missing') return missing;
  if (order.status === 'failed')
    return <AccountUnavailable retry={path} heading={`Order ${number}`} />;
  const data = order.data;
  const placed = formatDate(data.placedAt ?? data.createdAt);
  const steps =
    timeline.status === 'ok' ? timeline.data.filter((entry) => entry.isCustomerVisible) : [];
  const sent = shipments.status === 'ok' ? shipments.data : [];
  // BC-9: "Cancel order" only while the API says it can be, with until when (A-037); otherwise
  // why not, where it helps.
  const blocked = data.cancellable ? null : cancelBlockedWords(data.cancelBlockedReason, 'order');
  const until = cancelUntilWords(data);
  const invoiceProblem = result.problem === 'invoice';
  return (
    <AccountShell
      current="orders"
      heading={
        <>
          Order <span className="whitespace-nowrap">{data.orderNumber}</span>
        </>
      }
      notice={
        <PageNotice
          text={invoiceProblem ? result.message : result.text}
          tone={invoiceProblem ? 'problem' : 'done'}
          signedIn={result.signedIn}
        />
      }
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
          {data.cancellable ? (
            <p className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <Link
                href={orderCancelPath(data.orderNumber)}
                prefetch={false}
                className={quietLink}
                data-cancel-link=""
                aria-describedby={until ? 'cancel-until' : undefined}
              >
                Cancel order
              </Link>
              {until ? (
                <span id="cancel-until" className="text-small text-ink-soft" data-cancel-until="">
                  {until}
                </span>
              ) : null}
            </p>
          ) : blocked ? (
            <CancelBlocked
              reason={data.cancelBlockedReason}
              className="mt-3 max-w-xl text-body text-ink-soft"
            >
              {blocked}
            </CancelBlocked>
          ) : null}
          {steps.length > 0 ? (
            <ol className="cw-timeline mt-5" data-order-timeline="">
              {steps.map((entry, index) => (
                <li
                  key={entry.id}
                  data-current={index === steps.length - 1 ? '' : undefined}
                  className="flex flex-col text-small"
                >
                  <span
                    className={
                      index === steps.length - 1
                        ? 'text-body font-medium text-ink'
                        : 'font-medium text-ink'
                    }
                  >
                    {orderStatusWords(entry.toStatus)}
                  </span>
                  {formatDate(entry.createdAt) ? (
                    <span className="text-ink-soft tabular">{formatDate(entry.createdAt)}</span>
                  ) : null}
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
        {sent.length > 0 ? (
          <section aria-labelledby="order-shipments">
            <h2 id="order-shipments" className="font-display text-h3 text-ink">
              Delivery
            </h2>
            <ul className="mt-3 divide-y divide-line border-y border-line" data-order-shipments="">
              {sent.map((shipment) => (
                <Shipment key={shipment.shipmentNumber} shipment={shipment} />
              ))}
            </ul>
          </section>
        ) : null}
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
        {invoice ? (
          <p>
            {/* A file, not a page: a plain link, never prefetched (A-009: never /media). */}
            <a
              href={`/_cw/account/invoice?order=${encodeURIComponent(data.orderNumber)}`}
              className={quietLink}
              data-invoice-link=""
            >
              Download invoice
            </a>
          </p>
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
