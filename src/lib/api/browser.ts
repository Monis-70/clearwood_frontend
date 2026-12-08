import { fillPath, type EndpointDef } from './endpoint';
import { ApiError, isAbortError, isApiError } from './errors';
import { API_PREFIX } from './prefix';
import { toQueryString, type QueryParams } from './query';
import {
  isRetryable,
  newRequestId,
  readEnvelope,
  retryDelayMs,
  unreachableWaitMs,
  type ApiResult,
} from './response';

/** The customer realm's double-submit cookie (backend realm.config.ts) and its echo header. */
export const CSRF_COOKIE = 'cw_cus_csrf';
const CSRF_HEADER = 'x-csrf-token';
export const BROWSER_TIMEOUT_MS = 15_000;

export interface RateLimitInfo {
  limit: number | null;
  remaining: number | null;
  resetSeconds: number | null;
}

export interface BrowserCallOptions {
  params?: Readonly<Record<string, string | number>>;
  query?: QueryParams;
  body?: unknown;
  signal?: AbortSignal;
  /**
   * Required by endpoints marked `idempotent`. Create it with `newIdempotencyKey()` when the
   * shopper acts, and pass the same key again when retrying that same action.
   */
  idempotencyKey?: string;
  /** The cart version this write was decided on (`If-Match`; a newer cart answers 409, BC-24). */
  ifMatch?: number;
  /** Sign-out itself: no refresh first (the refresh cookie is what it revokes). */
  skipSession?: boolean;
}

export interface BrowserResult<T, M> extends ApiResult<T, M> {
  rateLimit: RateLimitInfo | null;
}

/** One key per logical action (8–200 characters on the backend). */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

export function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const pair of document.cookie.split(';')) {
    const index = pair.indexOf('=');
    if (index < 0) continue;
    if (pair.slice(0, index).trim() === name)
      return decodeURIComponent(pair.slice(index + 1).trim());
  }
  return null;
}

const toNumber = (value: string | null | undefined): number | null => {
  if (value === null || value === undefined || value.trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

/** `RateLimit: limit=100, remaining=99, reset=60` (draft-7) or the `RateLimit-*` trio (draft-6). */
export function parseRateLimit(headers: Headers): RateLimitInfo | null {
  const combined = headers.get('ratelimit');
  if (combined) {
    const parts = new Map(
      combined.split(',').map((part) => {
        const [key = '', value = ''] = part.split('=');
        return [key.trim().toLowerCase(), value.trim()] as const;
      }),
    );
    return {
      limit: toNumber(parts.get('limit')),
      remaining: toNumber(parts.get('remaining')),
      resetSeconds: toNumber(parts.get('reset')),
    };
  }
  const limit = toNumber(headers.get('ratelimit-limit'));
  const remaining = toNumber(headers.get('ratelimit-remaining'));
  const resetSeconds = toNumber(headers.get('ratelimit-reset'));
  if (limit === null && remaining === null && resetSeconds === null) return null;
  return { limit, remaining, resetSeconds };
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * The browser's only way to call the API: same-origin `/api/v1` through the storefront's rewrite,
 * so cookies are first-party and there is no CORS. Retries a GET once on a network error or
 * 502/503/504; never retries a mutation (the caller retries with the same idempotency key), except
 * a write carrying its key after the API's own short wait (`774208c`).
 */
export async function browserRequest<T, M = Record<string, unknown> | null>(
  def: EndpointDef,
  options: BrowserCallOptions = {},
): Promise<BrowserResult<T, M>> {
  if (def.idempotent && !options.idempotencyKey) {
    throw new Error(`${def.method} ${def.path} needs an idempotency key`);
  }
  // A signed-in shopper's personal call never goes out on an expired access cookie: the API
  // would answer as a guest without saying so (D54). Guests never load the session module.
  if (def.auth !== 'pub' && !options.skipSession && readCookie(CSRF_COOKIE)) {
    const { ensureSession } = await import('@/lib/session/browser-session');
    await ensureSession();
  }
  const base = def.base === 'root' ? '' : API_PREFIX;
  const url = `${base}${fillPath(def.path, options.params)}${toQueryString(options.query)}`;

  const attemptOnce = async (): Promise<BrowserResult<T, M>> => {
    const requestId = newRequestId();
    const headers: Record<string, string> = {
      accept: 'application/json',
      'x-request-id': requestId,
    };
    if (options.body !== undefined) headers['content-type'] = 'application/json';
    if (def.csrf) {
      const token = readCookie(CSRF_COOKIE);
      if (token) headers[CSRF_HEADER] = token;
    }
    if (def.idempotent && options.idempotencyKey)
      headers['idempotency-key'] = options.idempotencyKey;
    if (options.ifMatch !== undefined) headers['if-match'] = `"${options.ifMatch}"`;
    const context = { requestId, method: def.method, path: def.path };

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, BROWSER_TIMEOUT_MS);
    const forwardAbort = () => controller.abort();
    options.signal?.addEventListener('abort', forwardAbort, { once: true });
    try {
      let response: Response;
      try {
        response = await fetch(url, {
          method: def.method,
          headers,
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });
      } catch (error) {
        if (options.signal?.aborted || (isAbortError(error) && !timedOut)) throw error;
        const code = timedOut ? 'TIMEOUT' : isOffline() ? 'OFFLINE' : 'NETWORK_ERROR';
        throw new ApiError({
          status: 0,
          code,
          message: `The request failed (${code}).`,
          ...context,
        });
      }
      const rateLimit = parseRateLimit(response.headers);
      const result = await readEnvelope<T, M>(response, context);
      return { ...result, rateLimit };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', forwardAbort);
    }
  };

  try {
    return await attemptOnce();
  } catch (error) {
    if (!isApiError(error)) throw error;
    // Backend `774208c`: the API asked for a short wait. Its one retry is the shopper's own
    // action again: a read, or a write with its idempotency key (the same key, so never twice).
    const wait = unreachableWaitMs(error);
    if (wait !== null && (def.method === 'GET' || (def.idempotent && options.idempotencyKey))) {
      await new Promise((resolve) => setTimeout(resolve, wait));
      if (options.signal?.aborted) throw error;
      return attemptOnce();
    }
    if (def.method !== 'GET' || !isRetryable(error)) throw error;
    if (error.code === 'OFFLINE') throw error;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs()));
    return attemptOnce();
  }
}
