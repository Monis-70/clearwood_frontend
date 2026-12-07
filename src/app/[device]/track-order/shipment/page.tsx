import type { Metadata } from 'next';
import Link from 'next/link';

import { quietLink } from '@/components/account/account-shell';
import { Container } from '@/components/layout/container';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { shipmentState } from '@/lib/checkout/shipment';
import { AWB_MAX, shipmentMessage, type ShipmentView } from '@/lib/checkout/shipment-words';
import { ACCOUNT_PATHS, TRACK_ORDER_PATH, TRACK_SHIPMENT_PATH } from '@/lib/urls';

/** Per request (D50, D61): an answer about one parcel is never cached, nor is the form. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Track a shipment',
  alternates: { canonical: TRACK_SHIPMENT_PATH },
  robots: { index: false, follow: false },
};

function ShipmentResult({ view }: { view: ShipmentView }) {
  const facts = [
    view.courier ? ['Courier', view.courier] : null,
    view.delivered
      ? ['Delivered', view.delivered]
      : view.expected
        ? ['Expected', view.expected]
        : null,
  ].filter((fact): fact is string[] => fact !== null);
  return (
    <section
      aria-labelledby="shipment-result-title"
      className="mt-10 max-w-xl rounded-md bg-cream p-6"
      data-shipment-result={view.awb}
    >
      <h2 id="shipment-result-title" className="font-display text-h3 text-ink">
        Tracking number <span className="break-all">{view.awb}</span>
      </h2>
      <p className="mt-1 text-h4 font-medium text-ink" data-shipment-status="">
        {view.status}
      </p>
      {facts.length > 0 ? (
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-body">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-ink-soft">{term}</dt>
              <dd className="text-ink tabular">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {view.events.length > 0 ? (
        <ol className="mt-5 flex flex-col gap-2 border-l border-line pl-4" data-shipment-events="">
          {view.events.map((event) => (
            <li key={event.key} className="text-small text-ink-soft">
              <span className="font-medium text-ink">{event.description}</span>
              {[event.place, event.at].filter(Boolean).length > 0
                ? ` · ${[event.place, event.at].filter(Boolean).join(' · ')}`
                : ''}
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/**
 * 13A (D80): a parcel by its tracking number (`GET /track/shipments/{awb}`, BC-32). A GET form and
 * a server-rendered answer, the same with JavaScript or without and no script of its own: the
 * number is in the address (`?awb=`), which a shopper may keep or share like the courier's own
 * link. noindex, never cached. The lookup counts against the shopper's own budget (D81).
 */
export default async function TrackShipmentPage({
  searchParams,
}: PageProps<'/[device]/track-order/shipment'>) {
  const { awb } = await searchParams;
  const state = await shipmentState(awb);
  const said = shipmentMessage(state);
  const atField = said?.at === 'field' ? said.text : undefined;
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <div className="max-w-(--cw-prose)">
        <h1 className="font-display text-h1 text-ink">Track a shipment</h1>
        <p className="mt-3 text-body-lg text-ink-soft">
          Enter your parcel’s tracking number, also called the AWB, to see where it is.
        </p>
      </div>
      <form
        method="get"
        action={TRACK_SHIPMENT_PATH}
        aria-label="Track a shipment"
        className="mt-8 flex max-w-xl flex-col gap-5"
        data-shipment-form=""
      >
        {said?.at === 'form' ? (
          <p
            id="shipment-problem"
            role="alert"
            data-shipment-problem={state.kind}
            className="rounded-sm border-l-3 border-danger bg-cream px-4 py-3 text-body text-ink"
          >
            {said.text}
          </p>
        ) : null}
        <TextField
          label="Tracking number"
          name="awb"
          required
          maxLength={AWB_MAX}
          defaultValue={state.kind === 'idle' ? undefined : state.awb}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          hint="With an account, it’s on your order’s page once the parcel has left us."
          error={atField}
          autoFocus={atField ? true : undefined}
        />
        <div>
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Track shipment
          </button>
        </div>
      </form>
      {state.kind === 'found' ? <ShipmentResult view={state.view} /> : null}
      <p className="mt-8 text-small text-ink-soft">
        Have an order number instead?{' '}
        <Link href={TRACK_ORDER_PATH} prefetch={false} className={quietLink}>
          Track an order
        </Link>
        . Ordered with an account?{' '}
        <Link href={ACCOUNT_PATHS.orders} prefetch={false} className={quietLink}>
          See your orders
        </Link>
      </p>
    </Container>
  );
}
