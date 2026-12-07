import 'server-only';

import { isIP } from 'node:net';

import { cookies, headers } from 'next/headers';

import { config } from '@/lib/config';
import { isLive } from '@/lib/data/capabilities';

import { recordApiCall, stamp } from './call-log';
import { fillPath, type EndpointDef } from './endpoint';
import { ApiError } from './errors';
import { toQueryString, type QueryParams } from './query';
import { newRequestId, readEnvelope, type ApiResult } from './response';

/**
 * Prompt 09 A1 (reopens D2/D3 for the personal pages; DECISIONS D50): the only server code that
 * reads the shopper's cookies or sends one. `/cart`, `/wishlist`, `/account/*` and their
 * no-JavaScript form handlers render per request with the shopper's own API session, never inside
 * `'use cache'` (gate G-D). Everything else on the server stays anonymous (`server.ts`).
 *
 * Forwarded: the API's own session cookies only (backend `cartIdentity.ts`, `realm.config.ts`).
 * Never the refresh cookie (`cw_cus_rt`): the server never refreshes a session (D6); it only
 * notes that one is there, so a page can tell "signed in, access expired" from "guest" (D54).
 */
export const SESSION_COOKIES = ['cw_cart', 'cw_cus_at', 'cw_cus_csrf'] as const;
export const GUEST_COOKIE = 'cw_cart';
const ACCESS_COOKIE = 'cw_cus_at';
const CSRF_COOKIE = 'cw_cus_csrf';
const REFRESH_COOKIE = 'cw_cus_rt';
/** Cookie values the API mints: base64url and dots (cw_cart), JWTs, CSRF tokens. */
const COOKIE_VALUE = /^[A-Za-z0-9._~%+/=-]{1,4096}$/;
export const PERSONAL_TIMEOUT_MS = 8_000;

/**
 * The endpoints a shopper's session may reach from the server: the cart and wishlists, the
 * sign-in routes, the customer's own `/auth/me` and `/me/*`, the explicit merge, checkout and
 * order tracking (Prompt 11; tracking goes with `anonymousSession`), and a shipment by its
 * tracking number (13A, D80: anonymous too, but the shopper's own budget, BC-32). Never
 * `/auth/refresh` (D6).
 */
export function isPersonalEndpoint(def: EndpointDef): boolean {
  if (def.path === '/auth/refresh') return false;
  if (/^\/(cart|wishlists)(\/|$)/.test(def.path)) return def.auth !== 'pub';
  if (def.path === '/orders/track' || /^\/checkout\//.test(def.path)) return true;
  if (def.path === '/track/shipments/{awb}') return true;
  return /^\/(auth|me)\//.test(def.path);
}

export interface PersonalSession {
  /** The `Cookie` header to send, or null when the shopper has no API session yet. */
  cookie: string | null;
  /** The double-submit value, sent as `X-CSRF-Token` on writes when a customer cookie is there. */
  csrf: string | null;
  /** The proxy chain in front of the storefront (nginx sets it), passed on for per-IP limits. */
  forwardedFor: string | null;
  /** The shopper's browser (`User-Agent`), kept for a sign-in; never sent otherwise. */
  browser: string | null;
  /**
   * BC-27: the `User-Agent` this session sends in place of the storefront's own: the browser's,
   * only for a sign-in (`guestSession`), so the API records the device the new session is on.
   */
  userAgent: string | null;
  /** What this request holds of a customer session (the refresh token's value is never read). */
  customer: { access: boolean; refresh: boolean };
  /** The kept cookies by name (a sign-in reads the guest cart cookie from it, BC-26). */
  jar: ReadonlyMap<string, string>;
}

/** A browser's `User-Agent` worth passing on: printable, and no longer than a real one gets. */
const USER_AGENT = /^[\x20-\x7E]{1,512}$/;
/** The nearest hops of `X-Forwarded-For` that travel on (the API reads the chain from its right). */
const MOST_HOPS = 10;

/**
 * 13A (D81): the shopper's address chain, entry by entry. nginx appends the real client to
 * whatever the client sent (`$proxy_add_x_forwarded_for`), and the API (`TRUST_PROXY=loopback`)
 * takes the nearest address it does not trust, from the right. So what a client writes on the
 * left must never cost the chain (a proxy's `unknown`, a port, a very long header): only
 * addresses are kept, the nearest ten. Without one, the API would count this shopper in the
 * storefront's own bucket, shared by everyone in the same case.
 */
export function forwardedChain(value: string | null | undefined): string | null {
  if (!value) return null;
  const hops = value
    .split(',')
    .map((hop) => hop.trim())
    .filter((hop) => isIP(hop) !== 0);
  return hops.length > 0 ? hops.slice(-MOST_HOPS).join(', ') : null;
}

function build(
  kept: Map<string, string>,
  refresh: boolean,
  forwardedFor: string | null,
  browser: string | null = null,
  sendBrowser = false,
): PersonalSession {
  const access = kept.has(ACCESS_COOKIE);
  // The CSRF cookie alone authenticates nothing: it travels only beside the access cookie.
  const sent = new Map(kept);
  if (!access) sent.delete(CSRF_COOKIE);
  const pairs = [...sent].map(([name, value]) => `${name}=${value}`);
  const agent = browser?.trim();
  const known = agent && USER_AGENT.test(agent) ? agent : null;
  return {
    cookie: pairs.length > 0 ? pairs.join('; ') : null,
    csrf: access ? (sent.get(CSRF_COOKIE) ?? null) : null,
    forwardedFor: forwardedChain(forwardedFor),
    browser: known,
    userAgent: sendBrowser ? known : null,
    customer: { access, refresh },
    jar: kept,
  };
}

/** Picks the API's session cookies out of the request's cookies (pure, unit-tested). */
export function sessionFrom(
  jar: Iterable<{ name: string; value: string }>,
  forwardedFor: string | null = null,
  browser: string | null = null,
): PersonalSession {
  const kept = new Map<string, string>();
  let refresh = false;
  for (const { name, value } of jar) {
    if (!COOKIE_VALUE.test(value)) continue;
    if ((SESSION_COOKIES as readonly string[]).includes(name)) kept.set(name, value);
    else if (name === REFRESH_COOKIE) refresh = true;
  }
  return build(kept, refresh, forwardedFor, browser);
}

/** The same request with no API session at all (tracking, reset, one-time codes). */
export function anonymousSession(session: PersonalSession): PersonalSession {
  return build(new Map(), false, session.forwardedFor);
}

/**
 * The same request with only the guest cart cookie (BC-26): sign-in merges that cart and says
 * what it did in its own answer (`mergeReport`). No customer cookie travels with it; the browser's
 * `User-Agent` does (BC-27), so "Where you're signed in" can name the device.
 */
export function guestSession(session: PersonalSession): PersonalSession {
  const guest = session.jar.get(GUEST_COOKIE);
  return build(
    new Map(guest ? [[GUEST_COOKIE, guest]] : []),
    false,
    session.forwardedFor,
    session.browser,
    true,
  );
}

/** The current request's session (pages and route handlers). */
export async function currentSession(): Promise<PersonalSession> {
  const [jar, list] = await Promise.all([cookies(), headers()]);
  return sessionFrom(jar.getAll(), list.get('x-forwarded-for'), list.get('user-agent'));
}

export interface PersonalCallOptions {
  params?: Readonly<Record<string, string | number>>;
  query?: QueryParams;
  body?: unknown;
  /** The cart version the shopper's page showed (`If-Match`; a newer cart answers 409, BC-24). */
  ifMatch?: number;
  /** Required by endpoints marked `idempotent` (one key per submitted form). */
  idempotencyKey?: string;
  /** Overrides `PERSONAL_TIMEOUT_MS` (placing an order waits longer). */
  timeoutMs?: number;
}

export interface PersonalResult<T> extends ApiResult<T, unknown> {
  /** The API's `Set-Cookie` headers (a minted `cw_cart`, sign-in cookies), for a handler to relay. */
  setCookies: string[];
}

/**
 * One call as this shopper: uncached, no retry (a write is never repeated; a failed read shows
 * its own state), the API's envelope or a typed ApiError. A capability-gated endpoint is called
 * only while `/version` reports it live (RULES §3.5).
 */
export async function personalRequest<T>(
  def: EndpointDef,
  session: PersonalSession,
  options: PersonalCallOptions = {},
): Promise<PersonalResult<T>> {
  const { url, init, context } = await prepare(def, session, options);
  const started = performance.now();
  let status = 0;
  try {
    const response = await send(url, init, context);
    status = response.status;
    const setCookies = response.headers.getSetCookie();
    const result = await readEnvelope<T, unknown>(response, context);
    return { ...result, setCookies };
  } finally {
    record(def, status, started);
  }
}

/**
 * The API's own answer, unread (Prompt 11: the invoice PDF streams through a handler, decision 8).
 * Same rules as `personalRequest`; the caller reads the status, the headers and the body.
 */
export async function personalResponse(
  def: EndpointDef,
  session: PersonalSession,
  options: PersonalCallOptions = {},
): Promise<Response> {
  const { url, init, context } = await prepare(def, session, options);
  const started = performance.now();
  let status = 0;
  try {
    const response = await send(url, init, context);
    status = response.status;
    return response;
  } finally {
    record(def, status, started);
  }
}

interface Prepared {
  url: string;
  init: RequestInit;
  context: { requestId: string; method: string; path: string };
}

async function prepare(
  def: EndpointDef,
  session: PersonalSession,
  options: PersonalCallOptions,
): Promise<Prepared> {
  if (!isPersonalEndpoint(def)) {
    throw new Error(`Not a shopper endpoint: ${def.method} ${def.path}`);
  }
  if (def.idempotent && !options.idempotencyKey) {
    throw new Error(`${def.method} ${def.path} needs an idempotency key`);
  }
  const requestId = newRequestId();
  const context = { requestId, method: def.method, path: def.path };
  if (def.gate && !(await isLive(def.gate))) {
    throw new ApiError({
      status: 0,
      code: 'CAPABILITY_OFF',
      message: `The ${def.gate} capability is not live.`,
      ...context,
    });
  }
  const requestHeaders: Record<string, string> = {
    accept: 'application/json',
    'x-request-id': requestId,
    'user-agent': session.userAgent ?? 'ClearWoodStorefront/1.0 (personal)',
  };
  if (session.cookie) requestHeaders.cookie = session.cookie;
  if (session.forwardedFor) requestHeaders['x-forwarded-for'] = session.forwardedFor;
  if (def.csrf && session.csrf) requestHeaders['x-csrf-token'] = session.csrf;
  if (options.body !== undefined) requestHeaders['content-type'] = 'application/json';
  if (options.ifMatch !== undefined) requestHeaders['if-match'] = `"${options.ifMatch}"`;
  if (def.idempotent && options.idempotencyKey) {
    requestHeaders['idempotency-key'] = options.idempotencyKey;
  }
  return {
    url: `${config.apiBaseUrl}${fillPath(def.path, options.params)}${toQueryString(options.query)}`,
    init: {
      method: def.method,
      headers: requestHeaders,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs ?? PERSONAL_TIMEOUT_MS),
    },
    context,
  };
}

async function send(url: string, init: RequestInit, context: Prepared['context']) {
  try {
    return await fetch(url, init);
  } catch (error) {
    const timedOut = (error as { name?: string })?.name === 'TimeoutError';
    throw new ApiError({
      status: 0,
      code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
      message: timedOut ? 'The API took too long to answer.' : 'The API could not be reached.',
      ...context,
    });
  }
}

function record(def: EndpointDef, status: number, started: number) {
  if (!config.previewTools) return;
  recordApiCall({
    at: stamp(),
    method: def.method,
    path: def.path,
    status,
    ms: Math.round(performance.now() - started),
    attempt: 1,
  });
}
