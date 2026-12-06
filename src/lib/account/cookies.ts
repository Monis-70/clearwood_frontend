/**
 * Prompt 10 (lead decision 1, D54): the names of the API's customer cookies, for the one question
 * the proxy may ask before a page renders: does this request carry a customer session at all?
 * Presence only, never a value: the personal client (`src/lib/api/personal.ts`) stays the only
 * code that reads a cookie's value or forwards one.
 */
export const CUSTOMER_ACCESS_COOKIE = 'cw_cus_at';
export const CUSTOMER_REFRESH_COOKIE = 'cw_cus_rt';
/** A guest's API session (the cart, the wishlist, a guest's checkout sessions, F2 of Prompt 11). */
export const GUEST_CART_COOKIE = 'cw_cart';

export function mayBeSignedIn(has: (name: string) => boolean): boolean {
  return has(CUSTOMER_ACCESS_COOKIE) || has(CUSTOMER_REFRESH_COOKIE);
}

/**
 * The sign-in pages themselves: open to everyone, never redirected (so there is no loop). With
 * them the page a closed account lands on (BC-29), which has no session to need.
 */
export const SIGN_IN_SEGMENTS: ReadonlySet<string> = new Set([
  'login',
  'register',
  'forgot-password',
  'reset-password',
  'otp',
  'closed',
]);
