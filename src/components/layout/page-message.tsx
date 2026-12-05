import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { buttonClasses } from '@/components/ui/button';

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
        <Link
          href={href}
          prefetch={false}
          className={buttonClasses({ variant: alert ? 'secondary' : 'primary', className: 'mt-6' })}
        >
          {action}
        </Link>
        {children}
      </div>
    </Container>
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
