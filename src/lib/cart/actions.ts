import type { EndpointDef } from '@/lib/api/endpoint';
import { cartRoutes, wishlistRoutes } from '@/lib/api/endpoints';
import type { QueryParams } from '@/lib/api/query';

import { couponProblem, type DoneCode, type ProblemCode } from './words';

/**
 * Prompt 09 A2: every cart and wishlist action, once. A form's fields (the no-JavaScript route
 * handlers) and the island's clicks both become the same API call through `planAction`. Fields
 * are checked here against the shared schemas' rules (backend `schemas/cart.ts`): ids, a quantity
 * of 0–999, a coupon of 2–40 characters, an Indian pincode, and the cart version a cart write
 * names in `If-Match` (Prompt 10 fix-up 0.2: BC-24 fixed in backend `bf82c0b`, D51).
 */

export const CART_ACTIONS = [
  'quantity',
  'remove',
  'save',
  'restore',
  'wishlist',
  'coupon',
  'coupon-remove',
  'pincode',
  'fix',
] as const;
export const WISHLIST_ACTIONS = ['remove', 'to-cart', 'share', 'unshare'] as const;

export type CartAction = (typeof CART_ACTIONS)[number];
export type WishlistAction = (typeof WISHLIST_ACTIONS)[number];
export type Fields = Readonly<Record<string, string | undefined>>;

export interface Plan {
  def: EndpointDef;
  params?: Record<string, string>;
  query?: QueryParams;
  body?: unknown;
  /** The cart version the page rendered, sent as `If-Match` (BC-24). */
  ifMatch?: number;
  /** What the shopper is told when it worked. */
  done: DoneCode;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const PINCODE = /^[1-9][0-9]{5}$/;

const id = (value: string | undefined) => (value && ID.test(value) ? value : null);

function quantity(value: string | undefined): number | null {
  if (!value || !/^\d{1,3}$/.test(value.trim())) return null;
  return Number(value.trim());
}

/**
 * The API call for a cart action, or the problem with its fields. Every write except "Fix my
 * cart" (`validate`, which takes none) names the version the page rendered (`If-Match`, BC-24):
 * the API refuses a stale one with a 409, so a second tab never overwrites the first.
 */
export function planCartAction(action: string, fields: Fields): Plan | { problem: ProblemCode } {
  const plan = cartPlan(action, fields);
  if ('problem' in plan || action === 'fix' || !fields.version) return plan;
  const version = /^\d{1,9}$/.test(fields.version) ? Number(fields.version) : null;
  return version === null ? { problem: 'invalid' } : { ...plan, ifMatch: version };
}

function cartPlan(action: string, fields: Fields): Plan | { problem: ProblemCode } {
  const line = id(fields.lineId);
  switch (action as CartAction) {
    case 'quantity': {
      const qty = quantity(fields.qty);
      if (!line || qty === null) return { problem: 'invalid' };
      return qty === 0
        ? { def: cartRoutes.removeItem, params: { lineId: line }, done: 'removed' }
        : {
            def: cartRoutes.updateItem,
            params: { lineId: line },
            body: { qty },
            done: 'quantity',
          };
    }
    case 'remove':
      return line
        ? { def: cartRoutes.removeItem, params: { lineId: line }, done: 'removed' }
        : { problem: 'invalid' };
    case 'save':
      return line
        ? { def: cartRoutes.saveForLater, params: { lineId: line }, done: 'saved' }
        : { problem: 'invalid' };
    case 'restore':
      return line
        ? { def: cartRoutes.moveToCart, params: { lineId: line }, done: 'restored' }
        : { problem: 'invalid' };
    case 'wishlist':
      return line
        ? { def: cartRoutes.moveToWishlist, params: { lineId: line }, body: {}, done: 'wishlist' }
        : { problem: 'invalid' };
    case 'coupon': {
      const code = (fields.code ?? '').trim();
      return code.length >= 2 && code.length <= 40
        ? { def: cartRoutes.applyCoupon, body: { code }, done: 'coupon' }
        : { problem: 'invalid' };
    }
    case 'coupon-remove':
      return { def: cartRoutes.removeCoupon, done: 'coupon-removed' };
    case 'pincode': {
      const pincode = (fields.pincode ?? '').trim();
      return PINCODE.test(pincode)
        ? { def: cartRoutes.pincode, body: { pincode }, done: 'pincode' }
        : { problem: 'pincode' };
    }
    case 'fix':
      return { def: cartRoutes.validate, query: { autoFix: true }, done: 'fixed' };
    default:
      return { problem: 'invalid' };
  }
}

/** The API call for a wishlist action, or the problem with its fields. */
export function planWishlistAction(
  action: string,
  fields: Fields,
): Plan | { problem: ProblemCode } {
  const list = id(fields.wishlistId);
  const item = id(fields.itemId);
  switch (action as WishlistAction) {
    case 'remove':
      return list && item
        ? {
            def: wishlistRoutes.removeItem,
            params: { id: list, itemId: item },
            done: 'wishlist-removed',
          }
        : { problem: 'invalid' };
    case 'to-cart':
      return list && item
        ? {
            def: wishlistRoutes.moveItemToCart,
            params: { id: list, itemId: item },
            body: { qty: 1, removeFromList: true },
            done: 'wishlist-to-cart',
          }
        : { problem: 'invalid' };
    case 'share':
      return list
        ? { def: wishlistRoutes.share, params: { id: list }, done: 'shared' }
        : { problem: 'invalid' };
    case 'unshare':
      return list
        ? { def: wishlistRoutes.unshare, params: { id: list }, done: 'unshared' }
        : { problem: 'invalid' };
    default:
      return { problem: 'invalid' };
  }
}

/** A failed call, in one of our problem codes (never the API's text). */
export function problemOf(error: unknown): ProblemCode {
  const { status, code } = (error ?? {}) as { status?: number; code?: string };
  if (status === 409) return 'conflict';
  if (status === 429 || code === 'RATE_LIMITED_PROXY') return 'rate-limited';
  if (code === 'CART_EMPTY') return 'cart-empty';
  if (code === 'VARIANT_OPTIONS_MISMATCH') return 'options';
  if (status === 404) return 'not-found';
  if (status === 400 || status === 422) return 'invalid';
  // Backend `774208c`: the API's database is briefly out of reach.
  if (status === 503 && code === 'SERVICE_UNAVAILABLE') return 'store-unreachable';
  return 'failed';
}

/**
 * The outcome of a call that answered 200: a coupon the API refused rides on the cart's own
 * `coupon` field (backend `cart.controller.ts:155-164`), so it is a problem, not a success. A fix
 * that changed nothing says so: it changed something when `fixes` lists a line or the API names
 * the coupon it dropped (`droppedCoupon`, BC-25 fixed in backend `bf82c0b`).
 */
export function outcomeOf(
  plan: Plan,
  data: unknown,
): { done: DoneCode } | { problem: ProblemCode } {
  if (plan.done === 'coupon') {
    const coupon = (data as { coupon?: { applied?: boolean; rejectionCode?: string | null } })
      ?.coupon;
    if (coupon && coupon.applied === false) return { problem: couponProblem(coupon.rejectionCode) };
  }
  if (plan.done === 'fixed') {
    const { fixes, droppedCoupon } = (data ?? {}) as {
      fixes?: unknown[];
      droppedCoupon?: string | null;
    };
    if (Array.isArray(fixes) && fixes.length === 0 && !droppedCoupon) return { done: 'checked' };
  }
  return { done: plan.done };
}
