import type { CartIssueDto } from '@shared/types/cart';
import type { CouponRejectionCode } from '@shared/enums';

import { formatPaise } from '@/lib/format/number';

/**
 * Prompt 09 A2: every word the cart and wishlist say, in one place. The API's own messages are
 * never shown: issue messages carry stock numbers ("Only 3 of … left", D35), and errors are
 * developer text. Everything here is UI copy keyed by the API's codes.
 */

export type IssueCode = CartIssueDto['code'];

/** What we say for each issue; `null` means the line says it elsewhere (made to order). */
const ISSUE_WORDS: Record<IssueCode, string | null> = {
  OK: null,
  MADE_TO_ORDER: null,
  PRICE_CHANGED: 'The price has changed since you added it.',
  OUT_OF_STOCK: 'Out of stock. Remove it, or fix your cart to take it out.',
  INSUFFICIENT_STOCK: 'We can’t send this many right now. Fix your cart to lower the quantity.',
  BELOW_MIN_QTY: 'This piece is sold in a larger minimum quantity. Fix your cart to raise it.',
  ABOVE_MAX_QTY: 'That is more than one order can take. Fix your cart to lower the quantity.',
  UNAVAILABLE: 'No longer available. Remove it, or fix your cart to take it out.',
  NOT_SERVICEABLE: 'We don’t deliver this to your pincode yet.',
  BELOW_MIN_ORDER_VALUE: 'Your order is below our minimum order value.',
  TOO_MANY_LINES: 'Your cart holds more pieces than one order can take. Remove some to continue.',
  COUPON_INVALID: 'Your coupon no longer applies. Fix your cart to remove it.',
};

/** Issues the API's `autoFix` resolves (backend `cartValidation.service.ts`). */
export const FIXABLE: ReadonlySet<IssueCode> = new Set([
  'OUT_OF_STOCK',
  'UNAVAILABLE',
  'INSUFFICIENT_STOCK',
  'BELOW_MIN_QTY',
  'ABOVE_MAX_QTY',
  'COUPON_INVALID',
]);

export function issueWords(issue: Pick<CartIssueDto, 'code' | 'meta'>): string | null {
  if (issue.code === 'BELOW_MIN_ORDER_VALUE') {
    const minimum = issue.meta?.minOrderValuePaise;
    return typeof minimum === 'number' && Number.isInteger(minimum) && minimum > 0
      ? `Orders start at ${formatPaise(minimum)}. Add a little more to place this order.`
      : ISSUE_WORDS.BELOW_MIN_ORDER_VALUE;
  }
  return buyerCouponWords(issue) ?? ISSUE_WORDS[issue.code] ?? null;
}

const COUPON_WORDS: Record<CouponRejectionCode, string> = {
  COUPON_NOT_FOUND: 'We couldn’t find that coupon code. Please check the spelling.',
  EXPIRED: 'That coupon has expired.',
  NOT_STARTED: 'That coupon isn’t active yet.',
  INACTIVE: 'That coupon isn’t active.',
  USAGE_LIMIT_REACHED: 'That coupon has been fully used.',
  CUSTOMER_LIMIT_REACHED: 'You have already used that coupon as many times as it allows.',
  MIN_SUBTOTAL_NOT_MET: 'Your cart doesn’t reach that coupon’s minimum yet.',
  NOT_APPLICABLE_TO_ITEMS: 'That coupon doesn’t apply to the pieces in your cart.',
  CUSTOMER_GROUP_NOT_ELIGIBLE: 'That coupon isn’t available for your account.',
  FIRST_ORDER_ONLY: 'That coupon is for a first order only.',
  NOT_STACKABLE: 'That coupon can’t be combined with your other discounts.',
};

export function couponWords(code: string | null | undefined): string {
  return (code && COUPON_WORDS[code as CouponRejectionCode]) || 'That coupon can’t be used.';
}

/** A-005 (backend `dcd74fa`): the reasons a quote knows only once it knows the buyer. */
const BUYER_REJECTIONS: ReadonlySet<string> = new Set([
  'FIRST_ORDER_ONLY',
  'CUSTOMER_LIMIT_REACHED',
]);

/**
 * A-005: a COUPON_INVALID issue naming this buyer's reason (a returning guest, a once-per-customer
 * coupon already used) in the coupon's own rejection words; `null` for any other issue.
 */
export function buyerCouponWords(issue: Pick<CartIssueDto, 'code' | 'meta'>): string | null {
  const reason = issue.code === 'COUPON_INVALID' ? issue.meta?.rejectionCode : undefined;
  return typeof reason === 'string' && BUYER_REJECTIONS.has(reason) ? couponWords(reason) : null;
}

/** A refused coupon as a problem code; a rejection code we do not know is just "invalid". */
export function couponProblem(code: string | null | undefined): ProblemCode {
  return code && Object.hasOwn(COUPON_WORDS, code) ? (`coupon-${code}` as ProblemCode) : 'invalid';
}

/** Results of an action, shown after it (and after a no-JavaScript form's 303). */
export const DONE_WORDS = {
  quantity: 'Quantity updated.',
  removed: 'Removed from your cart.',
  saved: 'Saved for later.',
  restored: 'Moved back to your cart.',
  wishlist: 'Moved to your wishlist.',
  coupon: 'Coupon applied.',
  'coupon-removed': 'Coupon removed.',
  pincode: 'Delivery checked for your pincode.',
  fixed: 'We updated your cart so it can be ordered.',
  checked: 'Your cart is up to date.',
  'wishlist-removed': 'Removed from your wishlist.',
  'wishlist-to-cart': 'Moved to your cart.',
  shared: 'Anyone with the link can now see this list.',
  unshared: 'This list is private again. The old link no longer works.',
} as const;
export type DoneCode = keyof typeof DONE_WORDS;

/** Problems, by a small closed set of codes (never an arbitrary string from a URL). */
export const PROBLEM_WORDS = {
  conflict: 'Your cart changed in another tab. Here it is as it is now.',
  'rate-limited': 'That was a lot of tries in a minute. Please wait a moment and try again.',
  invalid: 'That didn’t look right. Please check it and try again.',
  pincode: 'Please enter a six-digit pincode that doesn’t start with 0.',
  'not-found': 'That piece is no longer here. Here is your list as it is now.',
  'cart-empty': 'Add something to your cart before using a coupon.',
  unavailable: 'That piece can’t be added right now.',
  // A-006 (backend `dcd74fa`): an option the chosen piece doesn't carry (we add by slug today).
  options: 'That option isn’t available for this piece. Please choose again.',
  // Backend `774208c`: the API's database briefly out of reach (503 SERVICE_UNAVAILABLE). The
  // error map's sentence (`STORE_UNREACHABLE`), written out so the cart's island stays without
  // the error map; a test keeps the two the same.
  'store-unreachable': 'We couldn’t reach our shop just now. Please try again in a moment.',
  failed: 'We couldn’t do that just now. Please try again.',
  // Prompt 11: back from checkout (decisions 1 and 4).
  'checkout-issues':
    'Some pieces need attention before you can check out. Fix my cart sorts them out.',
  'checkout-stock':
    'Some pieces sold out while you were checking out. Fix my cart updates your cart to what we have.',
  'checkout-coupon':
    'Your coupon has been fully claimed, so it no longer applies. Your cart shows the new total.',
  // A-005 (backend `dcd74fa`): placement found the coupon isn't this buyer's; removed here.
  'checkout-coupon-ineligible':
    'This coupon can’t be used on this order. Please remove it and place your order again.',
} as const;
export type ProblemCode = keyof typeof PROBLEM_WORDS | `coupon-${CouponRejectionCode}`;

export function isDoneCode(value: unknown): value is DoneCode {
  return typeof value === 'string' && Object.hasOwn(DONE_WORDS, value);
}

export function problemWords(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (value.startsWith('coupon-')) {
    const code = value.slice('coupon-'.length);
    return Object.hasOwn(COUPON_WORDS, code) ? couponWords(code) : null;
  }
  return Object.hasOwn(PROBLEM_WORDS, value)
    ? PROBLEM_WORDS[value as keyof typeof PROBLEM_WORDS]
    : null;
}
