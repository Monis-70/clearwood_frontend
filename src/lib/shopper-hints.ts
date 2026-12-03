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
