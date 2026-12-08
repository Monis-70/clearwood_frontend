import 'server-only';

import type { Search } from '@/lib/account/page';

import { PLACE_KEY } from './model';
import { checkoutProblemText, isCheckoutProblem, type CheckoutProblem } from './words';

const one = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

/** What a 303 brought back to a checkout page: closed codes and ids only, never text (D55). */
export interface CheckoutResult {
  problem: CheckoutProblem | null;
  /** The problem in our words (the COD limit with the API's number). */
  message: string | null;
  /** The field to fix: `pincode`, `billing-line1`, `addressId`… */
  field: string | null;
  /** `COD_LIMIT_EXCEEDED`'s `details.maxPaise`, carried by the place handler. */
  maxPaise: number | null;
  /**
   * The place attempt that may still be running: the review sends it again with the same key
   * (decision 9). Only the handler's "still placing" answer puts one in the address.
   */
  key: string | null;
  /** `?changed=a.b`: the lines whose price moved since the page was shown. */
  changed: string | null;
}

export function checkoutResultOf(search: Search): CheckoutResult {
  const code = one(search.problem);
  const problem = isCheckoutProblem(code) ? code : null;
  const max = Number(one(search.max));
  const maxPaise = problem === 'cod-limit' && Number.isSafeInteger(max) && max > 0 ? max : null;
  // A-195: a text's limit, carried as `max` beside a length problem.
  const limit =
    (problem === 'too-long' || problem === 'too-short') &&
    Number.isInteger(max) &&
    max > 0 &&
    max < 10_000
      ? max
      : null;
  const field = one(search.field);
  const key = one(search.key);
  return {
    problem,
    message: problem ? checkoutProblemText(problem, maxPaise, limit) : null,
    field: field && /^[A-Za-z][A-Za-z0-9-]{0,39}$/.test(field) ? field : null,
    maxPaise,
    key: key && PLACE_KEY.test(key) ? key : null,
    changed: one(search.changed) ?? null,
  };
}

/** The field the 303 named: marked, pointed at the form's message and focused (no JavaScript). */
export function checkoutFlag(result: CheckoutResult, form: string) {
  return (field: string) =>
    result.field === field
      ? ({ 'aria-invalid': true, 'aria-describedby': `${form}-problem`, autoFocus: true } as const)
      : {};
}
