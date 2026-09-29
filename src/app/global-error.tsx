'use client';

import './globals.css';

/** Last-resort boundary (the root layout itself failed): no shell, the same calm copy. */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en-IN">
      <body className="flex min-h-dvh items-center bg-ivory px-6">
        <div className="mx-auto max-w-xl" role="alert">
          <h1 className="font-display text-h1 text-ink">Something went wrong on our side</h1>
          <p className="mt-4 text-body-lg text-ink-soft">
            It isn&rsquo;t you. Please try again in a moment.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-8 inline-flex min-h-13 items-center rounded-pill bg-action px-6 font-medium text-on-action hover:bg-action-hover"
          >
            Try again
          </button>
          {error.digest ? (
            <p className="mt-6 text-small text-ink-soft">Reference: {error.digest}</p>
          ) : null}
        </div>
      </body>
    </html>
  );
}
