import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { buttonClasses } from '@/components/ui/button';
import { CART_PATH } from '@/lib/urls';

/**
 * Prompt 11: checkout's calm states, never a dead end: what happened in one sentence and the one
 * way on (D58). With `refresh` the browser goes there at once: under Cache Components a page
 * resumes a prerendered shell, so `redirect()` can only send Next's error document, which needs
 * JavaScript to move on (probed: 200, no Location, no refresh). A refresh works without it.
 */
export function CheckoutMessage({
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
      <div className="max-w-(--cw-prose)" data-checkout-message={refresh ? 'refresh' : ''}>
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

/** The API could not answer: try the same page again. */
export function CheckoutUnavailable({
  retry,
  heading = 'Checkout',
}: {
  retry: string;
  heading?: string;
}) {
  return (
    <CheckoutMessage
      heading={heading}
      text="We couldn’t load your checkout just now. Your cart is safe; please try again in a moment."
      href={retry}
      action="Try again"
      alert
    />
  );
}

/** Nothing to check out yet: back to the cart, with D53's words when something needs fixing. */
export function BackToCart({ issues = false }: { issues?: boolean }) {
  return (
    <CheckoutMessage
      heading={issues ? 'Your cart needs a look first' : 'Your cart is empty'}
      text={
        issues
          ? 'Some pieces need attention before you can check out. Taking you to your cart…'
          : 'There is nothing to check out yet. Taking you to your cart…'
      }
      href={issues ? `${CART_PATH}?problem=checkout-issues` : CART_PATH}
      action="Go to your cart"
      refresh
    />
  );
}

/** A blocked or locked account: to the sign-in page with its reason (Prompt 10, D54). */
export function SignInFirst({ href }: { href: string }) {
  return (
    <CheckoutMessage
      heading="Please sign in"
      text="We need you to sign in again before you continue. Taking you to sign in…"
      href={href}
      action="Sign in"
      refresh
    />
  );
}
