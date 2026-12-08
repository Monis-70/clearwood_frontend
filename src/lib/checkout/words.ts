import { STORE_UNREACHABLE, textLimitWords } from '@/lib/api/errors';
import { formatPaise } from '@/lib/format/number';

import type { PanelReason } from './model';

/**
 * Prompt 11 (D58–D60): every checkout result and problem in our words, by closed codes only
 * (never text from an address or the API). Server-side: the island gets the words with the
 * handler's answer (`message`), as the account forms do (D55).
 */
export const CHECKOUT_PROBLEM = {
  invalid: 'Please check the details below and try again.',
  // A-195 (backend `d4b5daa`): with the API's own limit in the address (`max`),
  // `checkoutProblemText` says it ("This is too long: at most 191 characters.").
  'too-long': 'This is too long.',
  'too-short': 'This is too short.',
  contact:
    'Please give an email and a 10-digit mobile number, so we can reach you about your order.',
  // b5bd676: beside the address it names; the panel below it offers to take the order with us.
  'not-serviceable': 'We don’t deliver to this pincode yet. Try another address.',
  'address-missing': 'That address is no longer in your address book. Please choose another.',
  'address-limit':
    'Your address book is full. Please choose a saved address, or remove one in your account.',
  'session-ended': 'This checkout has ended. Please start again from your details.',
  'price-changed': 'The total changed. Please check it before you place your order.',
  placing: 'Still placing your order… This can take a moment. Please keep this page open.',
  // A-003 (backend `dcd74fa`): another submit is still placing this checkout; never resent.
  'in-progress':
    'Your order is still being placed. Check your orders in a moment before trying again.',
  // A-004 (backend `dcd74fa`): switched off or out of its window since the quote; the next quote
  // leaves it out, so the page shows the total without it.
  'coupon-inactive':
    'This coupon can’t be used any more. Please check your total and place the order again.',
  'cod-limit': 'This order is above the cash-on-delivery limit.',
  'cod-unavailable': 'Cash on delivery isn’t available for this order.',
  'rate-limited': 'That was a lot of tries in a minute. Please wait a moment and try again.',
  // Backend `774208c`: the API's database briefly out of reach (503 SERVICE_UNAVAILABLE).
  'store-unreachable': STORE_UNREACHABLE,
  failed: 'We couldn’t do that just now. Please try again.',
} as const;
export type CheckoutProblem = keyof typeof CHECKOUT_PROBLEM;

export const isCheckoutProblem = (value: unknown): value is CheckoutProblem =>
  typeof value === 'string' && Object.hasOwn(CHECKOUT_PROBLEM, value);

/**
 * A problem in words; the COD limit with the API's own number, when an error gave one, and a
 * text too long or too short with the API's limit (A-195).
 */
export function checkoutProblemText(
  problem: CheckoutProblem,
  maxPaise?: number | null,
  limit?: number | null,
): string {
  if (problem === 'cod-limit' && maxPaise) {
    return `This order is above the cash-on-delivery limit of ${formatPaise(maxPaise)}.`;
  }
  if ((problem === 'too-long' || problem === 'too-short') && limit) {
    return (
      textLimitWords(problem === 'too-long' ? 'too_big' : 'too_small', limit) ??
      CHECKOUT_PROBLEM[problem]
    );
  }
  return CHECKOUT_PROBLEM[problem];
}

/** The assisted-order panel (decision 5): what stands in the way, from facts only. */
export function panelWords(
  reason: PanelReason | 'not-serviceable',
  maxPaise: number | null,
): { heading: string; body: string } {
  const help = 'Talk to us and we’ll complete your order with you.';
  switch (reason) {
    case 'address':
      return { heading: 'Cash on delivery isn’t offered for this address', body: help };
    case 'limit':
      return {
        heading: maxPaise
          ? `This order is above the cash-on-delivery limit of ${formatPaise(maxPaise)}`
          : 'This order is above the cash-on-delivery limit',
        body: help,
      };
    case 'not-serviceable':
      return { heading: 'We don’t deliver to this pincode yet', body: help };
    default:
      return { heading: 'We can’t take this order by cash on delivery right now', body: help };
  }
}

/** Decision 4: the change in the API's numbers; equal totals still say that prices moved. */
export function priceChangeWords(fromPaise: number, toPaise: number): string {
  return fromPaise === toPaise
    ? 'Some prices in your order changed since you started. Please check them before you place your order.'
    : `The total changed from ${formatPaise(fromPaise)} to ${formatPaise(toPaise)}.`;
}

/** The API's delivery estimate in days ("3–6 days", "1 day"), when it gave one. */
export function etaDays(min: number | null, max: number | null): string | null {
  if (!min && !max) return null;
  if (min && max && min !== max) return `${min}–${max} days`;
  const days = max ?? min ?? 0;
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

/** The delivery estimate in days, when the API gave one. */
export function etaWords(min: number | null, max: number | null): string | null {
  const days = etaDays(min, max);
  return days ? `Delivery in ${days}` : null;
}

/**
 * BC-38: the shop's typical estimate (`shipping.typical_eta_days`), said on the product page and
 * the cart until a pincode gives the exact one ("Usually delivered in 3–6 days", "… in 1 day").
 */
export function typicalEtaWords(eta: { min: number; max: number } | null): string | null {
  const days = eta ? etaDays(eta.min, eta.max) : null;
  return days ? `Usually delivered in ${days}` : null;
}
