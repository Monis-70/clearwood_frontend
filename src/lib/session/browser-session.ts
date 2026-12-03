import type { CustomerLoginResponse } from '@shared/types/auth';

import { loginPath } from '@/lib/account/next';
import { browserRequest, CSRF_COOKIE, readCookie } from '@/lib/api/browser';
import { authRoutes } from '@/lib/api/endpoints';
import { isApiError } from '@/lib/api/errors';
import {
  clearSessionHint,
  forgetShopperData,
  readSessionHint,
  SESSION_HINT,
  writeSessionHint,
} from '@/lib/shopper-hints';

/**
 * Prompt 10 A4 (lead decisions 4 and 5, D54): the only code that refreshes a customer session,
 * in the browser, never on the server (D6). Loaded only when the readable CSRF cookie says a
 * customer is signed in (a guest never downloads it).
 *
 * The API rotates the refresh token on every refresh with no grace window: presenting a rotated
 * token again is reuse and signs the shopper out everywhere (backend `token.service.ts:179-248`).
 * So a refresh is single-flight in this tab (one promise) and across tabs (`navigator.locks`);
 * inside the lock a tab first checks whether another tab already refreshed, and if so uses the
 * cookies that refresh left in the shared jar. The times it checks are the session hint
 * (`cw:session`, `shopper-hints.ts`): no token, no identity.
 */
export const SESSION_KEY = SESSION_HINT;
export const REFRESH_LOCK = 'cw-customer-refresh';
/** Refresh this long before the access cookie expires (the cookie's own lifetime, 15 min). */
const MARGIN_MS = 60_000;

type Stamp = ReturnType<typeof readSessionHint>;
const readStamp = readSessionHint;

/** Records a fresh access cookie (after a refresh, or a sign-in the island saw). */
export function noteSignedIn(expiresInSeconds: number | null | undefined): void {
  const now = Date.now();
  const seconds = Number.isFinite(expiresInSeconds) ? Number(expiresInSeconds) : 0;
  writeSessionHint(now + seconds * 1000, now);
}

/** Forgets the session's times and the customer's counts (recently viewed stays). */
export function noteSignedOut(): void {
  clearSessionHint();
  forgetShopperData();
}

const fresh = (stamp: Stamp) => stamp !== null && stamp.expiresAt - MARGIN_MS > Date.now();

export type SessionState = 'customer' | 'guest';

/** Thrown after a refresh the API refused: the page is already on its way to the login. */
export class SignedOutError extends Error {
  override readonly name = 'SignedOutError';
}

function here(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/** Where a refused refresh sends the shopper (replaceable in unit tests: jsdom cannot navigate). */
export const navigation = { assign: (url: string) => window.location.assign(url) };

async function refreshUnlessDone(since: number | undefined): Promise<SessionState> {
  const stamp = readStamp();
  // Another tab refreshed while this one waited for the lock: its cookies are already ours.
  if (since === undefined ? fresh(stamp) : stamp !== null && stamp.refreshedAt > since) {
    return 'customer';
  }
  try {
    const { data } = await browserRequest<CustomerLoginResponse>(authRoutes.refresh);
    noteSignedIn(data?.tokens?.expiresIn);
    return 'customer';
  } catch (error) {
    // Only the API's 401 means the session is over (reuse, expired, revoked, blocked).
    if (isApiError(error) && error.status === 401) {
      noteSignedOut();
      const problem =
        error.code === 'TOKEN_REUSE'
          ? 'signed-out-safety'
          : error.code === 'ACCOUNT_DISABLED'
            ? 'disabled'
            : 'session-ended';
      navigation.assign(loginPath(here(), problem));
      throw new SignedOutError(problem);
    }
    throw error;
  }
}

let inflight: Promise<SessionState> | null = null;

/**
 * Makes sure a signed-in shopper's access cookie is usable before a personal call. `since` (the
 * "Signing you in…" page) refreshes unless some tab refreshed after that moment, whatever the
 * stored expiry says: the server has just seen no usable access cookie.
 */
export function ensureSession(options: { since?: number } = {}): Promise<SessionState> {
  if (!readCookie(CSRF_COOKIE)) return Promise.resolve('guest');
  if (options.since === undefined && fresh(readStamp())) return Promise.resolve('customer');
  inflight ??= (async () => {
    try {
      const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
      return locks
        ? await locks.request(REFRESH_LOCK, () => refreshUnlessDone(options.since))
        : await refreshUnlessDone(options.since);
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/**
 * Sign-out from the browser (lead decision 8, D56): the refresh cookie travels with this call, so
 * the API ends this device's whole session family; then the counts go and the shopper goes home.
 */
export async function signOut(): Promise<void> {
  try {
    await browserRequest(authRoutes.logout, { skipSession: true });
  } finally {
    noteSignedOut();
  }
}
