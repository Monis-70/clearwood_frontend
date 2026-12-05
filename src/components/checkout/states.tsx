import { PageMessage } from '@/components/layout/page-message';
import { CART_PATH } from '@/lib/urls';

/** The API could not answer: try the same page again. */
export function CheckoutUnavailable({
  retry,
  heading = 'Checkout',
}: {
  retry: string;
  heading?: string;
}) {
  return (
    <PageMessage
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
    <PageMessage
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
