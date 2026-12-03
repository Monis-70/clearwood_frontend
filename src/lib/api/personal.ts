import 'server-only';

import { cookies, headers } from 'next/headers';

import { config } from '@/lib/config';

import { recordApiCall, stamp } from './call-log';
import { fillPath, type EndpointDef } from './endpoint';
import { ApiError } from './errors';
import { toQueryString, type QueryParams } from './query';
import { newRequestId, readEnvelope, type ApiResult } from './response';

/**
 * Prompt 09 A1 (reopens D2/D3 for the personal pages; DECISIONS D50): the only server code that
 * reads the shopper's cookies or sends one. `/cart`, `/wishlist` and their no-JavaScript form
 * handlers render per request with the shopper's own API session, never inside `'use cache'`
 * (gate G-D). Everything else on the server stays anonymous (`server.ts`).
 *
 * Forwarded: the API's own session cookies only (backend `cartIdentity.ts`, `realm.config.ts`).
 * Never the refresh cookie (`cw_cus_rt`): the server never refreshes a session (D6).
 */
export const SESSION_COOKIES = ['cw_cart', 'cw_cus_at', 'cw_cus_csrf'] as const;
const ACCESS_COOKIE = 'cw_cus_at';
const CSRF_COOKIE = 'cw_cus_csrf';
/** Cookie values the API mints: base64url and dots (cw_cart), JWTs, CSRF tokens. */
const COOKIE_VALUE = /^[A-Za-z0-9._~%+/=-]{1,4096}$/;
/** The endpoints a shopper's session may reach from the server (cart and wishlists, `opt`). */
const PERSONAL_PATH = /^\/(cart|wishlists)(\/|$)/;
export const PERSONAL_TIMEOUT_MS = 8_000;

export interface PersonalSession {
  /** The `Cookie` header to send, or null when the shopper has no API session yet. */
  cookie: string | null;
  /** The double-submit value, sent as `X-CSRF-Token` on writes when a customer cookie is there. */
  csrf: string | null;
  /** The proxy chain in front of the storefront (nginx sets it), passed on for per-IP limits. */
  forwardedFor: string | null;
}

/** Picks the API's session cookies out of the request's cookies (pure, unit-tested). */
export function sessionFrom(
  jar: Iterable<{ name: string; value: string }>,
  forwardedFor: string | null = null,
): PersonalSession {
  const kept = new Map<string, string>();
  for (const { name, value } of jar) {
    if ((SESSION_COOKIES as readonly string[]).includes(name) && COOKIE_VALUE.test(value)) {
      kept.set(name, value);
    }
  }
  const customer = kept.has(ACCESS_COOKIE);
  // The CSRF cookie alone authenticates nothing: it travels only beside the access cookie.
  if (!customer) kept.delete(CSRF_COOKIE);
  const pairs = [...kept].map(([name, value]) => `${name}=${value}`);
  const chain = forwardedFor?.trim();
  return {
    cookie: pairs.length > 0 ? pairs.join('; ') : null,
    csrf: customer ? (kept.get(CSRF_COOKIE) ?? null) : null,
    forwardedFor: chain && /^[0-9a-fA-F.:, ]{1,512}$/.test(chain) ? chain : null,
  };
}

/** The current request's session (pages and route handlers). */
export async function currentSession(): Promise<PersonalSession> {
  const [jar, list] = await Promise.all([cookies(), headers()]);
  return sessionFrom(jar.getAll(), list.get('x-forwarded-for'));
}

export interface PersonalCallOptions {
  params?: Readonly<Record<string, string | number>>;
  query?: QueryParams;
  body?: unknown;
  /** The cart version the shopper's page showed (`If-Match`; a newer cart answers 409, BC-24). */
  ifMatch?: number;
}

export interface PersonalResult<T> extends ApiResult<T, unknown> {
  /** The API's `Set-Cookie` headers (a minted or refreshed `cw_cart`), for a route handler to relay. */
  setCookies: string[];
}

/**
 * One call to a cart or wishlist endpoint as this shopper: uncached, no retry (a write is never
 * repeated; a failed read shows its own state), the API's envelope or a typed ApiError.
 */
export async function personalRequest<T>(
  def: EndpointDef,
  session: PersonalSession,
  options: PersonalCallOptions = {},
): Promise<PersonalResult<T>> {
  if (def.auth !== 'opt' || !PERSONAL_PATH.test(def.path)) {
    throw new Error(`Not a shopper endpoint: ${def.method} ${def.path}`);
  }
  const requestId = newRequestId();
  const requestHeaders: Record<string, string> = {
    accept: 'application/json',
    'x-request-id': requestId,
    'user-agent': 'ClearWoodStorefront/1.0 (personal)',
  };
  if (session.cookie) requestHeaders.cookie = session.cookie;
  if (session.forwardedFor) requestHeaders['x-forwarded-for'] = session.forwardedFor;
  if (def.csrf && session.csrf) requestHeaders['x-csrf-token'] = session.csrf;
  if (options.body !== undefined) requestHeaders['content-type'] = 'application/json';
  if (options.ifMatch !== undefined) requestHeaders['if-match'] = `"${options.ifMatch}"`;
  const context = { requestId, method: def.method, path: def.path };
  const url = `${config.apiBaseUrl}${fillPath(def.path, options.params)}${toQueryString(options.query)}`;
  const started = performance.now();
  let status = 0;
  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method: def.method,
        headers: requestHeaders,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        cache: 'no-store',
        redirect: 'manual',
        signal: AbortSignal.timeout(PERSONAL_TIMEOUT_MS),
      });
    } catch (error) {
      const timedOut = (error as { name?: string })?.name === 'TimeoutError';
      throw new ApiError({
        status: 0,
        code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
        message: timedOut ? 'The API took too long to answer.' : 'The API could not be reached.',
        ...context,
      });
    }
    status = response.status;
    const setCookies = response.headers.getSetCookie();
    const result = await readEnvelope<T, unknown>(response, context);
    return { ...result, setCookies };
  } finally {
    if (config.previewTools) {
      recordApiCall({
        at: stamp(),
        method: def.method,
        path: def.path,
        status,
        ms: Math.round(performance.now() - started),
        attempt: 1,
      });
    }
  }
}
