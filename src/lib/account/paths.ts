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

/** `/account/addresses/{id}` or `/account/orders/{…}` naming something the API never accepts. */
export function malformedAccountPath(segments: readonly string[]): boolean {
  const [root, section, ...rest] = segments;
  if (root !== 'account') return false;
  if (section === 'addresses' && rest.length === 1) {
    const [id = ''] = rest;
    return id !== 'new' && !ADDRESS_ID.test(id);
  }
  if (section === 'orders' && rest.length > 0) return accountOrderNumber(rest) === null;
  return false;
}
