import type { Metadata } from 'next';
import Link from 'next/link';

import type { OrderDto } from '@shared/types/order';

import { quietLink } from '@/components/account/account-shell';
import { SigningInPage } from '@/components/account/states';
import { ClearCartHint } from '@/components/checkout/clear-cart-hint';
import { CheckoutUnavailable } from '@/components/checkout/states';
import { Container } from '@/components/layout/container';
import { PageMessage, SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { loginPath } from '@/lib/account/next';
import { resolveCustomer } from '@/lib/account/session';
import { orderStatusWords } from '@/lib/account/words';
import { currentSession } from '@/lib/api/personal';
import { isPlaced, orderNumberOf, sessionIdOf } from '@/lib/checkout/model';
import { ON_ITS_WAY, dateWords, toTrackView } from '@/lib/checkout/track-view';
import type { TrackView } from '@/lib/checkout/track-words';
import { etaDays } from '@/lib/checkout/words';
import { readOrder } from '@/lib/data/account';
import { readCheckout, trackOrder } from '@/lib/data/checkout';
import { formatPaise, plural } from '@/lib/format/number';
import { ACCOUNT_PATHS, TRACK_ORDER_PATH, orderPath, placedPath } from '@/lib/urls';

/** Per request (D50); the site's Referrer-Policy is strict-origin-when-cross-origin (decision 6). */
export const instant = false;

export const metadata: Metadata = {
  title: 'Order placed',
  robots: { index: false, follow: false },
};

interface Placed {
  view: TrackView;
  /** What is left to pay on delivery, when the order is still on its way. */
  duePaise: number | null;
}

/** A customer's own order (owner-checked by `/me/orders/{n}`) in the confirmation's words. */
function fromOrder(order: OrderDto): Placed {
  const open = ON_ITS_WAY.has(order.status);
  return {
    view: {
      orderNumber: order.orderNumber,
      status: orderStatusWords(order.status),
      placed: dateWords(order.placedAt ?? order.createdAt),
      eta: open ? etaDays(order.estimatedDeliveryMinDays, order.estimatedDeliveryMaxDays) : null,
      pieces: plural(
        order.items.reduce((sum, item) => sum + item.qty, 0),
        { one: 'piece', other: 'pieces' },
      ),
      total: formatPaise(order.grandTotalPaise),
      city: order.shippingAddress?.city ?? null,
      steps: [],
    },
    duePaise: open && order.duePaise > 0 ? order.duePaise : null,
  };
}

/**
 * Prompt 11 B3 (decision 6, D61): the confirmation. BC-30 (backend `bc5b092`): the order is the one
 * the checkout session says it placed (`orderNumber`), never only the number in the address: an
 * address without one still works, and one whose number differs says "we can’t show this order
 * here". A customer's order then comes from their own orders (read beside the session, so no
 * waterfall); a guest's through `POST /orders/track` with the session's own contact. The number,
 * the status in words, the total, the pieces, the estimate, the city and what is due in cash; the
 * cart badge clears.
 */
export default async function PlacedPage({
  params,
  searchParams,
}: PageProps<'/[device]/checkout/[sessionId]/placed'>) {
  const [{ sessionId: raw }, search] = await Promise.all([params, searchParams]);
  const id = sessionIdOf(raw);
  const asked = search.order === undefined ? null : orderNumberOf(search.order);
  const elsewhere = (
    <PageMessage
      heading="We can’t show this order here"
      text="If you placed it, it’s safe: find it on Track an order with its number and your email or mobile number."
      href={TRACK_ORDER_PATH}
      action="Track an order"
    />
  );
  if (!id || (search.order !== undefined && !asked)) return elsewhere;
  const path = placedPath(id, asked);
  const session = await currentSession();
  if (session.customer.refresh && !session.customer.access) return <SigningInPage next={path} />;
  const shopper = await resolveCustomer(session);
  if (shopper.kind === 'refresh') return <SigningInPage next={path} />;
  if (shopper.kind === 'blocked') return <SignInFirst href={loginPath(path, shopper.problem)} />;
  if (shopper.kind === 'failed') return <CheckoutUnavailable retry={path} heading="Your order" />;
  const customer = shopper.kind === 'customer';

  const [checkout, early] = await Promise.all([
    readCheckout(shopper.session, id),
    customer && asked ? readOrder(shopper.session, asked) : null,
  ]);
  if (checkout.status === 'missing') return elsewhere;
  if (checkout.status !== 'ok') return <CheckoutUnavailable retry={path} heading="Your order" />;
  const number = checkout.data.orderNumber;
  if (!isPlaced(checkout.data) || !number || (asked !== null && asked !== number)) return elsewhere;

  let placed: Placed;
  if (customer) {
    const order = early ?? (await readOrder(shopper.session, number));
    if (order.status === 'missing') return elsewhere;
    if (order.status !== 'ok') return <CheckoutUnavailable retry={path} heading="Your order" />;
    placed = fromOrder(order.data);
  } else {
    const { contactEmail, contactPhone } = checkout.data;
    if (!contactEmail && !contactPhone) return elsewhere;
    const tracked = await trackOrder(shopper.session, {
      orderNumber: number,
      ...(contactEmail ? { email: contactEmail } : { phone: contactPhone ?? '' }),
    });
    if (tracked.status === 'missing') return elsewhere;
    if (tracked.status !== 'ok') return <CheckoutUnavailable retry={path} heading="Your order" />;
    // Every storefront order is cash on delivery (decision 3): the total is what is due.
    const open = ON_ITS_WAY.has(tracked.data.status);
    placed = {
      view: {
        ...toTrackView(tracked.data),
        eta: open
          ? etaDays(tracked.data.estimatedDeliveryMinDays, tracked.data.estimatedDeliveryMaxDays)
          : null,
      },
      duePaise: open ? tracked.data.grandTotalPaise : null,
    };
  }

  const { view, duePaise } = placed;
  const facts = [
    ['Status', view.status],
    ['Total', view.total],
    ['Pieces', view.pieces],
    view.eta ? ['Estimated delivery', view.eta] : null,
    view.city ? ['Delivering to', view.city] : null,
  ].filter((fact): fact is string[] => fact !== null);

  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <ClearCartHint />
      <div className="max-w-2xl" data-order-placed={view.orderNumber}>
        <p className="eyebrow">Thank you</p>
        <h1 className="mt-2 font-display text-h1 text-ink">Your order is placed</h1>
        <p className="mt-3 text-body-lg text-ink">
          Order number{' '}
          <strong className="whitespace-nowrap" data-order-number="">
            {view.orderNumber}
          </strong>
        </p>
        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-md bg-cream p-6 text-body">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-soft">{term}</dt>
              <dd className="text-ink tabular">{value}</dd>
            </div>
          ))}
        </dl>
        {duePaise ? (
          <p className="mt-4 text-body-lg font-medium text-ink" data-order-due="">
            Pay {formatPaise(duePaise)} in cash on delivery.
          </p>
        ) : null}
        <section aria-labelledby="next-title" className="mt-10">
          <h2 id="next-title" className="font-display text-h3 text-ink">
            What happens next
          </h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-body text-ink-soft">
            <li>We prepare your pieces and arrange the delivery.</li>
            {duePaise ? <li>You pay in cash when your order arrives.</li> : null}
            <li>
              {customer
                ? 'Your order is in your account, with its progress as it moves.'
                : 'Keep your order number: with your email or mobile number it finds your order on Track an order.'}
            </li>
          </ul>
        </section>
        <div className="mt-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <Link
            href={customer ? orderPath(view.orderNumber) : TRACK_ORDER_PATH}
            prefetch={false}
            className={buttonClasses({ variant: 'primary' })}
          >
            {customer ? 'See your order' : 'Track your order'}
          </Link>
          <Link href="/" prefetch={false} className={quietLink}>
            Continue shopping
          </Link>
        </div>
        {customer ? (
          <p className="mt-6 text-small text-ink-soft">
            All your orders are in{' '}
            <Link href={ACCOUNT_PATHS.orders} prefetch={false} className={quietLink}>
              Your orders
            </Link>
            .
          </p>
        ) : null}
      </div>
    </Container>
  );
}
