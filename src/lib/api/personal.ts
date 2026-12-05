import 'server-only';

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
 * order tracking (Prompt 11; tracking goes with `anonymousSession`). Never `/auth/refresh` (D6).
 */
export function isPersonalEndpoint(def: EndpointDef): boolean {
  if (def.path === '/auth/refresh') return false;
  if (/^\/(cart|wishlists)(\/|$)/.test(def.path)) return def.auth !== 'pub';
  if (def.path === '/orders/track' || /^\/checkout\//.test(def.path)) return true;
  return /^\/(auth|me)\//.test(def.path);
}

export interface PersonalSession {
  /** The `Cookie` header to send, or null when the shopper has no API session yet. */
  cookie: string | null;
  /** The double-submit value, sent as `X-CSRF-Token` on writes when a customer cookie is there. */
  csrf: string | null;
  /** The proxy chain in front of the storefront (nginx sets it), passed on for per-IP limits. */
  forwardedFor: string | null;
  /** What this request holds of a customer session (the refresh token's value is never read). */
  customer: { access: boolean; refresh: boolean };
  /** The kept cookies by name, for a session the API has just changed (`sessionAfter`). */
  jar: ReadonlyMap<string, string>;
}

function build(
  kept: Map<string, string>,
  refresh: boolean,
  forwardedFor: string | null,
): PersonalSession {
  const access = kept.has(ACCESS_COOKIE);
  // The CSRF cookie alone authenticates nothing: it travels only beside the access cookie.
  const sent = new Map(kept);
  if (!access) sent.delete(CSRF_COOKIE);
  const pairs = [...sent].map(([name, value]) => `${name}=${value}`);
  const chain = forwardedFor?.trim();
  return {
    cookie: pairs.length > 0 ? pairs.join('; ') : null,
    csrf: access ? (sent.get(CSRF_COOKIE) ?? null) : null,
    forwardedFor: chain && /^[0-9a-fA-F.:, ]{1,512}$/.test(chain) ? chain : null,
    customer: { access, refresh },
    jar: kept,
  };
}

/** Picks the API's session cookies out of the request's cookies (pure, unit-tested). */
export function sessionFrom(
  jar: Iterable<{ name: string; value: string }>,
  forwardedFor: string | null = null,
): PersonalSession {
  const kept = new Map<string, string>();
  let refresh = false;
  for (const { name, value } of jar) {
    if (!COOKIE_VALUE.test(value)) continue;
    if ((SESSION_COOKIES as readonly string[]).includes(name)) kept.set(name, value);
    else if (name === REFRESH_COOKIE) refresh = true;
  }
  return build(kept, refresh, forwardedFor);
}

/** The same request with no API session at all (sign-in: no guest cookie, so no silent merge). */
export function anonymousSession(session: PersonalSession): PersonalSession {
  return build(new Map(), false, session.forwardedFor);
}

const expired = (attributes: string[]) =>
  attributes.some((attribute) => {
    const [key = '', value = ''] = attribute.split('=').map((part) => part.trim());
    if (/^max-age$/i.test(key)) return Number(value) <= 0;
    if (/^expires$/i.test(key)) return Date.parse(value) <= Date.now();
    return false;
  });

/**
 * The session as it is once the API has set or cleared cookies (pure, unit-tested): sign-in
 * merges the guest cart with the customer cookies it was just given (D55).
 */
export function sessionAfter(
  session: PersonalSession,
  setCookies: readonly string[],
): PersonalSession {
  const kept = new Map(session.jar);
  let refresh = session.customer.refresh;
  for (const header of setCookies) {
    const [pair = '', ...attributes] = header.split(';');
    const index = pair.indexOf('=');
    if (index < 1) continue;
    const name = pair.slice(0, index).trim();
    const value = pair.slice(index + 1).trim();
    const gone = value === '' || expired(attributes);
    if (name === REFRESH_COOKIE) refresh = !gone;
    if (!(SESSION_COOKIES as readonly string[]).includes(name)) continue;
    if (gone || !COOKIE_VALUE.test(value)) kept.delete(name);
    else kept.set(name, value);
  }
  return build(kept, refresh, session.forwardedFor);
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
    'user-agent': 'ClearWoodStorefront/1.0 (personal)',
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
