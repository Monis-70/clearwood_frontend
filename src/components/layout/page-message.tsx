import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/**
 * A calm page-level state (Prompt 11 D58, shared by every page in 12A D65): what happened in one
 * sentence and the one way on, never a dead end. With `refresh` the browser goes there at once:
 * under Cache Components a page resumes a prerendered shell, so a `redirect()` or `notFound()`
 * thrown there can only send Next's error document, which is blank without JavaScript (probed).
 * A 0-second refresh works without it, and the link stays for a browser that ignores it.
 */
export function PageMessage({
  heading,
  text,
  href,
  action,
  alert = false,
  refresh = false,
  children,
}: {
  heading: string;
  text: string;
  href: string;
  action: string;
  /** The page could not load (said as an alert), rather than a state the shopper reached. */
  alert?: boolean;
  /** Go to `href` straight away (a page-level redirect that works without JavaScript). */
  refresh?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      {refresh ? <meta httpEquiv="refresh" content={`0;url=${href}`} /> : null}
      <div className="max-w-(--cw-prose)" data-page-message={refresh ? 'refresh' : ''}>
        <h1 className="font-display text-h1 text-ink">{heading}</h1>
        <p role={alert ? 'alert' : undefined} className="mt-4 text-body-lg text-ink-soft">
          {text}
        </p>
        {alert ? (
          // A full load asks the server again; a client navigation could reuse the router's copy.
          <a href={href} className={buttonClasses({ variant: 'secondary', className: 'mt-6' })}>
            {action}
          </a>
        ) : (
          <Link
            href={href}
            prefetch={false}
            className={buttonClasses({ variant: 'primary', className: 'mt-6' })}
          >
            {action}
          </Link>
        )}
        {children}
      </div>
    </Container>
  );
}

/**
 * 14A Q6 (D88): a public page whose own content the API could not give says so where that
 * content goes, in the glossary's words, with a way to try again; the page keeps its frame. Server
 * rendered, so it works without JavaScript (a thrown error shows only Next's error document,
 * blank without it: probed). The listing's alert since Prompt 05, now shared.
 */
export function LoadProblem({
  what,
  retry,
  className,
}: {
  /** "these products", "this piece", "the help centre"… */
  what: string;
  retry: string;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-start gap-4 rounded-md bg-cream p-8', className)}
    >
      <p className="font-display text-h3 text-ink">We couldn’t load {what}</p>
      <p className="text-body text-ink-soft">Please try again in a moment.</p>
      <a href={retry} className={buttonClasses({ size: 'compact' })}>
        Try again
      </a>
    </div>
  );
}

/**
 * D88: the same, as a whole page: under the page's own heading when it is known ("Help centre"),
 * else the problem is the heading (a piece, a category: its name is what failed to load).
 */
export function PageUnavailable({
  heading,
  what,
  retry,
}: {
  heading?: string;
  what: string;
  retry: string;
}) {
  if (heading) {
    return (
      <Container width="wide" className="py-(--cw-section-y)">
        <h1 className="font-display text-h1 text-ink">{heading}</h1>
        <LoadProblem what={what} retry={retry} className="mt-6 max-w-(--cw-prose)" />
      </Container>
    );
  }
  return (
    <PageMessage
      heading={`We couldn’t load ${what}`}
      text="Please try again in a moment."
      href={retry}
      action="Try again"
      alert
    />
  );
}

/**
 * A session that ended, or an account that can't be used: on to the sign-in page, whose address
 * carries this page as `next` and the reason (Prompt 10, D54).
 */
export function SignInFirst({ href }: { href: string }) {
  return (
    <PageMessage
      heading="Please sign in"
      text="We need you to sign in again before you continue. Taking you to sign in…"
      href={href}
      action="Sign in"
      refresh
    />
  );
}
