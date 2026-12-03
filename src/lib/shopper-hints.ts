/**
 * Prompt 09 A4: "this browser has a cart / a wishlist" hints (RULES §8 allows exactly these in
 * localStorage). No ids and no contents: only whether to ask the API for badge counts and heart
 * states, so a fresh visitor's pages make no cart or wishlist call at all (lead decision 5).
 * Set when the shopper adds or saves something; cleared when the API says there is nothing.
 * Its own module: the header's lazy wiring, the cart and the wishlist use it, the shell does not.
 */
export const CART_HINT = 'cw:cart';
export const WISHLIST_HINT = 'cw:wishlist';
export type Hint = typeof CART_HINT | typeof WISHLIST_HINT;

/** The in-page event every badge listens to: `detail` is the new count. */
export const COUNT_EVENT = { [CART_HINT]: 'cw:cart-count', [WISHLIST_HINT]: 'cw:wishlist-count' };

export function hasHint(hint: Hint): boolean {
  try {
    return window.localStorage.getItem(hint) === '1';
  } catch {
    return false;
  }
}

/** Records whether there is anything, and tells the page's badges the new count. */
export function setCount(hint: Hint, count: number): void {
  try {
    if (count > 0) window.localStorage.setItem(hint, '1');
    else window.localStorage.removeItem(hint);
  } catch {
    // Storage disabled: the badge simply waits for the next count.
  }
  window.dispatchEvent(new CustomEvent(COUNT_EVENT[hint], { detail: Math.max(0, count) }));
}

/** Prompt 10: the header's wiring reads its counts again when this fires. */
export const HINTS_EVENT = 'cw:hints';

/**
 * After sign-in (D55): the customer may have a cart or a list this browser has never seen, so
 * both hints say "ask", and the badges ask the API now.
 */
export function expectShopperData(): void {
  try {
    window.localStorage.setItem(CART_HINT, '1');
    window.localStorage.setItem(WISHLIST_HINT, '1');
  } catch {
    // Storage disabled: the next page that reads counts says them.
  }
  window.dispatchEvent(new Event(HINTS_EVENT));
}

/** At sign-out (lead decision 8): the customer's counts go; recently viewed stays. */
export function forgetShopperData(): void {
  setCount(CART_HINT, 0);
  setCount(WISHLIST_HINT, 0);
}

/**
 * Prompt 10 (D54): when this browser's customer access cookie expires and when a tab last
 * refreshed it, in ms. Two times, never a token or an identity: the browser session module reads
 * them to refresh only when needed, once across tabs.
 */
export const SESSION_HINT = 'cw:session';

export function readSessionHint(): { expiresAt: number; refreshedAt: number } | null {
  try {
    const [expiresAt, refreshedAt] = (window.localStorage.getItem(SESSION_HINT) ?? '')
      .split(':')
      .map(Number);
    return Number.isFinite(expiresAt) && Number.isFinite(refreshedAt)
      ? { expiresAt: expiresAt as number, refreshedAt: refreshedAt as number }
      : null;
  } catch {
    return null;
  }
}

export function writeSessionHint(expiresAt: number, refreshedAt: number): void {
  try {
    window.localStorage.setItem(
      SESSION_HINT,
      `${Math.round(expiresAt)}:${Math.round(refreshedAt)}`,
    );
  } catch {
    // Storage disabled: the next personal call refreshes first.
  }
}

export function clearSessionHint(): void {
  try {
    window.localStorage.removeItem(SESSION_HINT);
  } catch {
    // Nothing to forget.
  }
}
