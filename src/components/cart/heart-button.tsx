/**
 * Prompt 09 B4 (D52): the wishlist heart, server HTML only. Hidden without JavaScript (globals.css,
 * `html.js`), it works once the header's lazy wiring (`shell/shopper.tsx`) has loaded: guests can
 * save (the API keeps guest wishlists on the `cw_cart` session). A toggle button: its name stays
 * "Save {name}" and `aria-pressed` says whether it is saved (APG). The wiring paints that state
 * outside React, possibly before a streamed part of the page has hydrated: React is told so.
 */
export function HeartButton({
  productId,
  name,
  variant = 'card',
}: {
  productId: string;
  name: string;
  variant?: 'card' | 'pdp';
}) {
  return (
    <button
      type="button"
      data-heart={productId}
      aria-pressed="false"
      aria-label={`Save ${name}`}
      className={variant === 'card' ? 'cw-heart' : 'cw-heart-pdp'}
      suppressHydrationWarning
    />
  );
}
