import type { Metadata } from 'next';
import Link from 'next/link';

import { quietLink } from '@/components/account/account-shell';
import { TrackForm } from '@/components/checkout/track-form';
import { Container } from '@/components/layout/container';
import { buttonClasses } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { resultFor } from '@/lib/checkout/track-results';
import { trackStateOf } from '@/lib/checkout/track-words';
import { ACCOUNT_PATHS, TRACK_ORDER_PATH, TRACK_SHIPMENT_PATH } from '@/lib/urls';

/** Per request (D50, D61): an answer about one order is never cached, nor is the form. */
export const instant = false;

export const metadata: Metadata = {
  title: 'Track an order',
  alternates: { canonical: TRACK_ORDER_PATH },
  robots: { index: false, follow: false },
};

/**
 * Prompt 11 B4 (decision 7, D61): `/track-order`, linked from the seeded navigation (F13). The
 * order number and the email or mobile number it was placed with → its status in words, the
 * customer-visible steps, the estimate, the piece count, the total and the city. Without
 * JavaScript a server action looks it up and 303s back here (`?result=` a random id for the
 * answer's words, or `?problem=` a closed code); with it the browser asks the API. Nothing typed
 * reaches a URL, a cookie, storage or a log.
 */
export default async function TrackOrderPage({ searchParams }: PageProps<'/[device]/track-order'>) {
  const search = await searchParams;
  const initial = trackStateOf(
    search.problem,
    resultFor(search.result),
    search.result !== undefined,
  );
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <div className="max-w-(--cw-prose)">
        <h1 className="font-display text-h1 text-ink">Track an order</h1>
        <p className="mt-3 text-body-lg text-ink-soft">
          Enter your order number and the email address or mobile number you ordered with.
        </p>
      </div>
      <div className="mt-8">
        <TrackForm buttonClass={buttonClasses({ variant: 'primary' })} initial={initial}>
          <TextField
            label="Order number"
            name="orderNumber"
            required
            maxLength={40}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            hint="It’s on your confirmation, like CW/2026-27/000123."
          />
          <TextField
            label="Email or mobile number"
            name="contact"
            required
            maxLength={255}
            autoComplete="email"
            hint="The one you gave when you ordered."
          />
        </TrackForm>
      </div>
      <p className="mt-8 text-small text-ink-soft">
        Have a tracking number from the courier?{' '}
        <Link href={TRACK_SHIPMENT_PATH} prefetch={false} className={quietLink}>
          Track a shipment
        </Link>
        . Ordered with an account?{' '}
        <Link href={ACCOUNT_PATHS.orders} prefetch={false} className={quietLink}>
          See your orders
        </Link>
      </p>
    </Container>
  );
}
