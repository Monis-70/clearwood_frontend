import { randomUUID } from 'node:crypto';

import type { Metadata } from 'next';
import Link from 'next/link';

import type { OrderAddressDto } from '@shared/types/order';

import { quietLink } from '@/components/account/account-shell';
import { SigningInPage } from '@/components/account/states';
import { AssistedPanel } from '@/components/checkout/assisted';
import { PlaceOrderForm } from '@/components/checkout/place-form';
import { BackToCart, CheckoutUnavailable } from '@/components/checkout/states';
import { CheckoutSteps, MoneySummary, OrderLines } from '@/components/checkout/summary';
import { Container } from '@/components/layout/container';
import { PageMessage, SignInFirst } from '@/components/layout/page-message';
import { buttonClasses } from '@/components/ui/button';
import { loginPath } from '@/lib/account/next';
import { resolveCustomer } from '@/lib/account/session';
import { currentSession } from '@/lib/api/personal';
import { toCartView } from '@/lib/cart/model';
import { buyerCouponWords } from '@/lib/cart/words';
import {
  changedFrom,
  checkoutLines,
  isOpen,
  isPlaced,
  orderMessage,
  paymentChoice,
  priceChange,
  sessionIdOf,
  shownLines,
  type CodRefusal,
} from '@/lib/checkout/model';
import { checkoutResultOf, type CheckoutResult } from '@/lib/checkout/page';
import { etaWords, priceChangeWords } from '@/lib/checkout/words';
import { readCart } from '@/lib/data/cart';
import { readCheckout } from '@/lib/data/checkout';
import { getSettings } from '@/lib/data/settings';
import { formatPaise } from '@/lib/format/number';
import { ACCOUNT_PATHS, CHECKOUT_PATH, TRACK_ORDER_PATH, checkoutPath } from '@/lib/urls';

/** Per request with the shopper's own session (D50, D58): blocks, never streams. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Review your order',
  robots: { index: false, follow: false },
};

const sectionTitle = 'font-display text-h3 text-ink';

/** Problems with their own place on the page (the price banner, the panel) aren't repeated. */
const OWN_PLACE = new Set(['price-changed', 'cod-limit', 'cod-unavailable']);
/** Problems that say what is happening rather than what went wrong. */
const STATUS_ONLY = new Set(['placing', 'in-progress']);

function refusalOf(result: CheckoutResult): CodRefusal | null {
  if (result.problem === 'cod-limit') {
    return { code: 'COD_LIMIT_EXCEEDED', maxPaise: result.maxPaise };
  }
  return result.problem === 'cod-unavailable' ? { code: 'COD_UNAVAILABLE' } : null;
}

function DeliveryAddress({ address }: { address: OrderAddressDto }) {
  return (
    <address className="text-body text-ink not-italic" data-review-address="">
      <span className="block font-medium">{address.fullName}</span>
      <span className="block">
        {[address.line1, address.line2, address.landmark].filter(Boolean).join(', ')}
      </span>
      <span className="block">
        {address.city}, {address.state} {address.pincode}
      </span>
      <span className="block text-ink-soft">{address.phone}</span>
    </address>
  );
}

/**
 * Prompt 11 B2 (decisions 1, 3, 4, 5 and 9; D58–D60): `/checkout/{sessionId}`, review and place.
 * The pieces (names and pictures from the cart), money only from the session's breakdown (D53's
 * rows), the ETA, the address with Change, cash on delivery or the assisted-order panel, and
 * Place order with one key per render. A moved price says old → new and places only at the new
 * total; a session that already made its order never offers Place order again.
 */
export default async function ReviewPage({
  params,
  searchParams,
}: PageProps<'/[device]/checkout/[sessionId]'>) {
  const [{ sessionId: raw }, search] = await Promise.all([params, searchParams]);
  const id = sessionIdOf(raw);
  const ended = (
    <PageMessage
      heading="This checkout has ended"
      text="It may have been open for a long time, or it belongs to another device. Your cart is safe."
      href={CHECKOUT_PATH}
      action="Start again"
    />
  );
  if (!id) return ended;
  const path = checkoutPath(id);
  const session = await currentSession();
  if (session.customer.refresh && !session.customer.access) return <SigningInPage next={path} />;
  const [shopper, read, cart, settings] = await Promise.all([
    resolveCustomer(session),
    readCheckout(session, id),
    readCart(),
    getSettings(),
  ]);
  if (shopper.kind === 'refresh') return <SigningInPage next={path} />;
  if (shopper.kind === 'blocked') return <SignInFirst href={loginPath(path, shopper.problem)} />;
  if (shopper.kind === 'failed') return <CheckoutUnavailable retry={path} />;
  if (read.status === 'missing') return ended;
  if (read.status !== 'ok') return <CheckoutUnavailable retry={path} />;
  const checkout = read.data;
  const customer = shopper.kind === 'customer';

  if (isPlaced(checkout)) {
    return (
      <PageMessage
        heading="Your order was placed"
        text={
          customer
            ? 'This checkout already made its order. You’ll find it with your orders.'
            : 'This checkout already made its order. Track it with its number and your email or mobile number.'
        }
        href={customer ? ACCOUNT_PATHS.orders : TRACK_ORDER_PATH}
        action={customer ? 'See your orders' : 'Track your order'}
      />
    );
  }
  if (!isOpen(checkout)) return ended;
  if (checkout.breakdown.lines.length === 0) return <BackToCart />;
  if (!checkout.isCheckoutReady) return <BackToCart issues />;
  if (cart.status === 'failed') return <CheckoutUnavailable retry={path} />;

  const result = checkoutResultOf(search);
  const changed = changedFrom(result.changed, checkout.breakdown);
  const lines = checkoutLines(checkout.breakdown, toCartView(cart.data).lines, changed);
  const change = priceChange(checkout);
  const choice = paymentChoice(checkout, refusalOf(result));
  const eta = etaWords(checkout.etaMinDays, checkout.etaMaxDays);
  const total = checkout.breakdown.grandTotalPaise;
  const notice = result.message && !OWN_PLACE.has(result.problem ?? '') ? result : null;
  // A-005: why the quote left this buyer's coupon out (its row is simply absent from the total).
  const couponNote = checkout.issues.map(buyerCouponWords).find((text) => text !== null) ?? null;
  const changeHref = `${CHECKOUT_PATH}?session=${encodeURIComponent(id)}`;
  const message = orderMessage(
    lines.map((line) => ({ name: line.view?.name ?? 'a piece', qty: line.qty })),
  );

  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <div className="flex flex-col gap-3">
        <h1 className="font-display text-h1 text-ink">Review your order</h1>
        <CheckoutSteps current="review" />
      </div>
      {notice ? (
        <p
          role={STATUS_ONLY.has(notice.problem ?? '') ? 'status' : 'alert'}
          className="mt-6 max-w-2xl rounded-sm border-l-3 border-danger bg-cream px-4 py-3 text-body text-ink"
          data-review-problem={notice.problem ?? ''}
        >
          {notice.message}
        </p>
      ) : null}
      {change ? (
        <div
          role="status"
          className="mt-6 max-w-2xl rounded-sm border-l-3 border-warning bg-cream px-4 py-3"
          data-price-changed=""
        >
          <p className="text-body font-medium text-ink">
            {priceChangeWords(change.fromPaise, change.toPaise)}
          </p>
          <p className="mt-1 text-small text-ink-soft">
            {changed.size > 0
              ? 'The pieces marked below changed. Check them, then place your order at the new total.'
              : 'Check the pieces below, then place your order at the new total.'}
          </p>
        </div>
      ) : null}
      <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <div className="flex min-w-0 flex-col gap-10">
          <section aria-labelledby="review-pieces">
            <h2 id="review-pieces" className={sectionTitle}>
              Your pieces
            </h2>
            <div className="mt-2 border-y border-line">
              <OrderLines lines={lines} />
            </div>
          </section>
          <section aria-labelledby="review-delivery" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h2 id="review-delivery" className={sectionTitle}>
                Delivery
              </h2>
              <Link href={changeHref} prefetch={false} className={quietLink}>
                Change address
              </Link>
            </div>
            {checkout.shippingAddress ? (
              <DeliveryAddress address={checkout.shippingAddress} />
            ) : null}
            {eta ? (
              <p className="text-body text-ink" data-review-eta="">
                {eta}
              </p>
            ) : null}
            {checkout.customerNote?.trim() ? (
              // BC-36 (backend `795eb82`): the note the session holds, which place copies.
              <div data-review-note="">
                <p className="text-small font-medium text-ink">Order note</p>
                <p className="text-body whitespace-pre-line text-ink-soft">
                  {checkout.customerNote.trim()}
                </p>
              </div>
            ) : null}
          </section>
          <section aria-labelledby="review-payment" className="flex flex-col gap-3">
            <h2 id="review-payment" className={sectionTitle}>
              Payment
            </h2>
            {choice.kind === 'cod' ? (
              <div className="rounded-md border border-line p-5" data-payment="cod">
                <p className="text-body font-medium text-ink">Cash on delivery</p>
                <p className="mt-1 text-body text-ink-soft">
                  Pay {formatPaise(total)} when your order is delivered.
                </p>
              </div>
            ) : (
              <AssistedPanel
                reason={choice.reason}
                maxPaise={choice.maxPaise}
                settings={settings}
                message={message}
                changeHref={choice.reason === 'address' ? changeHref : null}
              />
            )}
          </section>
        </div>
        <aside
          aria-labelledby="review-summary-title"
          className="rounded-md bg-cream p-6 lg:sticky lg:top-[calc(var(--cw-header-height,152px)+1rem)]"
          data-checkout-summary=""
        >
          <h2 id="review-summary-title" className={sectionTitle}>
            Order total
          </h2>
          <div className="mt-4">
            <MoneySummary breakdown={checkout.breakdown} />
          </div>
          {couponNote ? (
            <p className="mt-3 text-small text-ink" data-review-coupon="">
              {couponNote}
            </p>
          ) : null}
          <div className="mt-6 border-t border-line pt-5">
            {choice.kind === 'cod' ? (
              <>
                <PlaceOrderForm
                  action={change ? '/_cw/checkout/accept' : '/_cw/checkout/place'}
                  sessionId={checkout.id}
                  placeKey={result.key ?? randomUUID()}
                  shown={shownLines(checkout.breakdown)}
                  label={change ? `Place order at ${formatPaise(total)}` : 'Place order'}
                  buttonClass={buttonClasses({ variant: 'primary', className: 'w-full' })}
                  customer={customer}
                />
                <p className="mt-4 text-small text-ink-soft">
                  You pay {formatPaise(total)} in cash on delivery. Nothing is charged now.
                </p>
              </>
            ) : (
              <p className="text-small text-ink-soft" data-place-unavailable="">
                We can’t take this order by cash on delivery. Talk to us and we’ll complete it with
                you.
              </p>
            )}
          </div>
        </aside>
      </div>
    </Container>
  );
}
