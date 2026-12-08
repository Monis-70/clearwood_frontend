import 'server-only';

import { loginPath } from './next';
import { resolveCustomer, type CustomerState } from './session';
import {
  ACCOUNT_DONE,
  isAccountDone,
  isAccountProblem,
  parseMergeCodes,
  problemText,
  welcomeWords,
  type AccountProblem,
} from './words';

export type Search = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : undefined;

export interface PageResult {
  /** The one-time notice (a done code or the sign-in welcome), in our words. */
  text: string | null;
  signedIn: boolean;
  /** A form's problem, for its own message. */
  problem: AccountProblem | null;
  /** That problem in words (with the API's number: the address limit, a code's wait). */
  message: string | null;
  field: string | null;
  max: number | null;
}

/**
 * A field the 303 named as the one to fix (no JavaScript): marked, pointed at the form's message
 * and focused, so the keyboard lands on it.
 */
export function flagged(result: PageResult, form: string, field: string) {
  if (result.field !== field) return {};
  return { 'aria-invalid': true, 'aria-describedby': `${form}-problem`, autoFocus: true } as const;
}

/** What a 303 brought back to a page: closed codes only, never text from the address (D55). */
export function resultOf(search: Search): PageResult {
  const welcome = one(search.welcome);
  const codes = parseMergeCodes(welcome);
  const tokens = (welcome ?? '').split('.');
  const done = one(search.done);
  const problem = one(search.problem);
  const field = one(search.field);
  const max = Number(one(search.max));
  const limit = Number.isInteger(max) && max > 0 && max < 10_000 ? max : null;
  // 13A (D82): the seconds until a new code may be asked for.
  const seconds = Number(one(search.wait));
  const wait = Number.isInteger(seconds) && seconds > 0 && seconds <= 3600 ? seconds : null;
  return {
    text: codes
      ? welcomeWords(codes, tokens.includes('new'), tokens.includes('claimed'))
      : isAccountDone(done)
        ? ACCOUNT_DONE[done]
        : null,
    signedIn: codes !== null,
    problem: isAccountProblem(problem) ? problem : null,
    message: isAccountProblem(problem)
      ? problemText(problem, problem === 'otp-resend' ? wait : limit)
      : null,
    field: field && /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(field) ? field : null,
    max: limit,
  };
}

/** An account page's shopper, or where they must sign in first (with this page as `next`). */
export type AccountState =
  | Exclude<CustomerState, { kind: 'guest' } | { kind: 'blocked' }>
  | { kind: 'sign-in'; href: string };

/**
 * An account page's shopper (lead decisions 1 and 4): a guest goes to the login with this page as
 * `next`; a blocked or locked account goes there with its reason; "refresh" renders "Signing you
 * in…"; the rest is the customer (or a failure the page says calmly). The page renders the way to
 * the login (`SignInFirst`, a 0-second refresh): a `redirect()` thrown while it streams would only
 * send Next's error document, blank without JavaScript (12A A1, D65). A request with no customer
 * cookie at all never gets here: the proxy answers it with a real 307.
 */
export async function accountState(path: string): Promise<AccountState> {
  const state = await resolveCustomer();
  if (state.kind === 'guest') return { kind: 'sign-in', href: loginPath(path) };
  if (state.kind === 'blocked') return { kind: 'sign-in', href: loginPath(path, state.problem) };
  return state;
}
