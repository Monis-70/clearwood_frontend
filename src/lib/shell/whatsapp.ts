/**
 * Prompt 12A B (D67): the ONE list of where the floating WhatsApp button never shows. A shopper
 * there is giving an address, signing in, placing or tracking an order; the page has its own way
 * to reach the shop (the assisted-order panel, the account's help, the phone in the header), and a
 * button riding over the form only gets in the way. Each route's layout renders `NoWhatsApp`
 * (`src/components/shell/whatsapp-button.tsx`), which hides the button without JavaScript;
 * `whatsapp.test.ts` holds the list and the layouts to each other.
 *
 * The future pages that cancel an order (BC-9) and close an account (BC-29) live under
 * `/account/…`, so they are covered by `/account`.
 */
export const NO_WHATSAPP_ROUTES = ['/checkout', '/account', '/track-order'] as const;

/** Whether the floating button may show on this pathname (a route and everything under it). */
export function showsWhatsApp(pathname: string): boolean {
  return !NO_WHATSAPP_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}
