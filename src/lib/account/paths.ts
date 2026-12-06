/**
 * Prompt 12A (A1, D65): account addresses whose shape alone says no such record can exist. The
 * proxy answers them with a real 404 before any page renders (a page that streams cannot change
 * its status, D21); the pages read the same rules.
 */

/** The API's id shape (`idSchema`), as an address id in a path. */
export const ADDRESS_ID = /^[A-Za-z0-9_-]{1,64}$/;
/** An order number (`orderNumberParamSchema`): `CW/2026-27/000123`. */
const ORDER_NUMBER = /^[A-Z0-9/-]{4,40}$/;

/**
 * The order number in `/account/orders/{…}`: one segment with its `/` sent as `%2F` (how the
 * storefront links it), or the plain segments a shopper typed; both are the same order (Prompt 10
 * lead decision 9).
 */
export function accountOrderNumber(segments: readonly string[]): string | null {
  let value = segments.join('/');
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  value = value.trim().toUpperCase();
  return ORDER_NUMBER.test(value) ? value : null;
}

/** The last segment of an order's cancel page (BC-9): `/account/orders/{…}/cancel`. */
export const CANCEL_SEGMENT = 'cancel';

/**
 * BC-9: what `/account/orders/{…}` shows: the order, or its cancel page when the last segment is
 * `cancel` (lower case, as the storefront links it; an order number is upper case, so a number
 * typed in any case never ends in it).
 */
export function accountOrderTarget(
  segments: readonly string[],
): { number: string; view: 'order' | 'cancel' } | null {
  const cancel = segments.length > 1 && segments.at(-1) === CANCEL_SEGMENT;
  const number = accountOrderNumber(cancel ? segments.slice(0, -1) : segments);
  return number ? { number, view: cancel ? 'cancel' : 'order' } : null;
}

/** `/account/addresses/{id}` or `/account/orders/{…}` naming something the API never accepts. */
export function malformedAccountPath(segments: readonly string[]): boolean {
  const [root, section, ...rest] = segments;
  if (root !== 'account') return false;
  if (section === 'addresses' && rest.length === 1) {
    const [id = ''] = rest;
    return id !== 'new' && !ADDRESS_ID.test(id);
  }
  if (section === 'orders' && rest.length > 0) return accountOrderTarget(rest) === null;
  return false;
}
