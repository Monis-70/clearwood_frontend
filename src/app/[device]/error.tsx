'use client';

import { buttonClasses } from '@/components/ui/button';

/**
 * B11 / §8 error boundary: calm copy, a retry, and a reference support can look up. Never the
 * error's own message (it is developer text).
 */
export default function RouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto w-full max-w-(--cw-container) px-(--cw-gutter) py-(--cw-section-hero-y)">
      <div className="max-w-2xl" role="alert">
        <h1 className="font-display text-h1 text-ink">Something went wrong on our side</h1>
        <p className="mt-4 text-body-lg text-ink-soft">
          It isn&rsquo;t you. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={reset}
          className={`${buttonClasses({ variant: 'primary' })} mt-8`}
        >
          Try again
        </button>
        {error.digest ? (
          <p className="mt-6 text-small text-ink-soft">Reference: {error.digest}</p>
        ) : null}
      </div>
    </div>
  );
}
