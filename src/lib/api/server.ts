import 'server-only';

import { cacheLife, cacheTag } from 'next/cache';
import { cache } from 'react';

import { config } from '@/lib/config';

import { recordApiCall, recordRender, stamp } from './call-log';
import { fillPath, fillTags, type EndpointDef } from './endpoint';
import { ApiError, isApiError } from './errors';
import { toQueryString, type QueryParams } from './query';
import { isRetryable, newRequestId, readEnvelope, retryDelayMs, type ApiResult } from './response';

/** The device class a page was rendered for (from the proxy's rewrite; never from a cookie). */
export type DeviceClass = 'desktop' | 'mobile';

export interface ServerCallOptions {
  params?: Readonly<Record<string, string | number>>;
  query?: QueryParams;
  /** Selects the user agent the API sees, for endpoints that read the device from it. */
  device?: DeviceClass;
}

export const SERVER_TIMEOUT_MS = 8_000;

/** The backend classifies `/mobile|android|iphone|ipad/i` as MOBILE (cms.controller.ts:49). */
const USER_AGENT: Record<DeviceClass, string> = {
  desktop: 'ClearWoodStorefront/1.0 (server render; desktop)',
  mobile: 'ClearWoodStorefront/1.0 (server render; mobile)',
};

function urlFor(def: EndpointDef, options: ServerCallOptions): string {
  const base = def.base === 'root' ? config.apiOrigin : config.apiBaseUrl;
  return `${base}${fillPath(def.path, options.params)}${toQueryString(options.query)}`;
}

/**
 * 13A (D81): a route behind a named limiter counts per client, and the SSR token never exempts
 * it (backend `authRateLimit.ts`). Sent from here, with no shopper's address, every shopper would
 * count in this server's one bucket, and the first to spend it would lock out the rest. Those
 * routes go as the shopper (`personalRequest`, with the address chain) or from the browser.
 */
export function refuseNamedLimiter(def: EndpointDef): void {
  if (def.rateLimit) {
    throw new Error(
      `A named limiter counts per shopper; ask as the shopper: ${def.method} ${def.path}`,
    );
  }
}

/**
 * The only function that sends a request from the server. It never sends cookies, credentials or
 * Authorization (RULES D3): server renders are anonymous, so a shared cache can never hold one
 * shopper's data. One retry with jitter for GETs on network errors and 502/503/504; never for
 * 4xx, 429 or a timeout.
 */
export async function sendFromServer<T, M>(
  def: EndpointDef,
  options: ServerCallOptions = {},
): Promise<ApiResult<T, M>> {
  refuseNamedLimiter(def);
  const url = urlFor(def, options);
  const attemptOnce = async (attempt: number): Promise<ApiResult<T, M>> => {
    const requestId = newRequestId();
    const headers: Record<string, string> = {
      accept: 'application/json',
      'x-request-id': requestId,
      'user-agent': USER_AGENT[options.device ?? 'desktop'],
    };
    if (config.internalToken) headers['x-cw-internal'] = config.internalToken;
    const context = { requestId, method: def.method, path: def.path };
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, SERVER_TIMEOUT_MS);
    const started = performance.now();
    let status = 0;
    try {
      let response: Response;
      try {
        response = await fetch(url, {
          method: def.method,
          headers,
          cache: 'no-store',
          redirect: 'manual',
          signal: controller.signal,
        });
      } catch {
        throw new ApiError({
          status: 0,
          code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: timedOut ? 'The API took too long to answer.' : 'The API could not be reached.',
          ...context,
        });
      }
      status = response.status;
      return await readEnvelope<T, M>(response, context);
    } finally {
      clearTimeout(timer);
      if (config.previewTools) {
        recordApiCall({
          at: stamp(),
          method: def.method,
          path: def.path,
          status,
          ms: Math.round(performance.now() - started),
          attempt,
        });
      }
    }
  };

  try {
    return await attemptOnce(1);
  } catch (error) {
    if (def.method !== 'GET' || !isApiError(error) || !isRetryable(error)) throw error;
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs()));
    return attemptOnce(2);
  }
}

type Answer<T, M> = { ok: true; data: T; meta: M } | { ok: false; status: 404; code: string };
/** A cached read the API did not answer (anything but a 404), carried as a value (D88). */
interface Failed {
  ok: false;
  failed: true;
  status: number;
  code: string;
  retryAfterSeconds: number | null;
}
type Settled<T, M> = Answer<T, M> | Failed;

const isFailed = (result: { ok: boolean }): result is Failed => 'failed' in result;

/**
 * 14A Q6 (D88): how long a failed read is kept. Short, so the API is asked again soon (and not on
 * every request during an outage); `expire` is Next's minimum for an entry a static page may
 * still be prerendered from (MIN_PRERENDERABLE_EXPIRE, 300 s).
 */
export const FAILED_READ_LIFE = { revalidate: 15, expire: 300 } as const;

/**
 * The last answer this server got for each cached read (bounded, oldest out first), served
 * when a refresh fails within the read's own `expire`: a blip during a background refresh then
 * re-renders the page as it was, never as an error. Public data only (`cachedRead` sends no
 * cookie or Authorization), the same data Next's own cache holds. An answer whose tag is
 * revalidated is forgotten with it (`forgetKeptAnswers`): the admin changed that content, so the
 * old answer no longer stands in for it. Kept on `globalThis`: a production server loads this
 * module once per route bundle (as `serverWarnOnce` notes).
 */
const KEPT_ANSWERS = 500;
const KEPT = Symbol.for('clearwood.keptAnswers');

interface KeptAnswer {
  at: number;
  tags: readonly string[];
  answer: Answer<unknown, unknown>;
}

function keptAnswers(): Map<string, KeptAnswer> {
  const store = globalThis as typeof globalThis & { [KEPT]?: Map<string, KeptAnswer> };
  store[KEPT] ??= new Map();
  return store[KEPT];
}

function keep(key: string, tags: readonly string[], answer: Answer<unknown, unknown>): void {
  const kept = keptAnswers();
  kept.delete(key);
  kept.set(key, { at: performance.now(), tags, answer });
  if (kept.size > KEPT_ANSWERS) {
    const oldest = kept.keys().next();
    if (!oldest.done) kept.delete(oldest.value);
  }
}

function keptAnswer(key: string, expireSeconds: number): Answer<unknown, unknown> | null {
  const kept = keptAnswers();
  const entry = kept.get(key);
  if (!entry) return null;
  if (performance.now() - entry.at > expireSeconds * 1000) {
    kept.delete(key);
    return null;
  }
  return entry.answer;
}

/** `/_cw/revalidate`: forgets the kept answers of the reads tagged with any of `tags`. */
export function forgetKeptAnswers(tags: readonly string[]): void {
  const kept = keptAnswers();
  for (const [key, entry] of kept) {
    if (entry.tags.some((tag) => tags.includes(tag))) kept.delete(key);
  }
}

async function settle<T, M>(def: EndpointDef, options: ServerCallOptions): Promise<Answer<T, M>> {
  try {
    const result = await sendFromServer<T, M>(def, options);
    return { ok: true, data: result.data, meta: result.meta };
  } catch (error) {
    if (isApiError(error) && error.status === 404) {
      return { ok: false, status: 404, code: error.code };
    }
    throw error;
  }
}

/**
 * The cached read (Cache Components, spike A10(a)): one entry per endpoint + params + query +
 * device, kept for the endpoint's TTL and tagged for `/_cw/revalidate`. A 404 is an answer and is
 * cached like one. Any other failure is returned, never thrown (14A Q6, D88): an error thrown
 * inside `'use cache'` fails a static page's whole regeneration (Next answers a plain-text 500,
 * probed) even when the page catches it, so `serverGet` throws it outside the cache instead, where
 * the page says so. The failure is kept for `FAILED_READ_LIFE` only, unless this server still has
 * the read's last answer, which then stands in for it for as long.
 */
async function cachedRead<T, M>(
  def: EndpointDef,
  options: ServerCallOptions,
): Promise<Settled<T, M>> {
  'use cache';
  const policy = def.cache ?? { ttl: 60, tags: [] };
  const expire = Math.max(3_600, policy.ttl * 12);
  cacheLife({ stale: policy.ttl, revalidate: policy.ttl, expire });
  const tags = fillTags(policy.tags, options.params);
  if (tags.length > 0) cacheTag(...tags);
  const key = `${def.path} ${JSON.stringify(options)}`;
  try {
    const answer = await settle<T, M>(def, options);
    keep(key, tags, answer);
    return answer;
  } catch (error) {
    if (!isApiError(error)) throw error;
    // The shortest life wins (Next keeps the minimum of every `cacheLife` call in a scope).
    cacheLife(FAILED_READ_LIFE);
    const previous = keptAnswer(key, expire);
    if (previous) return previous as Answer<T, M>;
    return {
      ok: false,
      failed: true,
      status: error.status,
      code: error.code,
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }
}

const sortedRecord = <V>(record: Readonly<Record<string, V>> | undefined) =>
  record
    ? Object.fromEntries(Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    : undefined;

/** One string per distinct read, so React's per-request `cache()` can dedupe by value. */
function readKey(options: ServerCallOptions): string {
  return JSON.stringify({
    params: sortedRecord(options.params),
    query: sortedRecord(options.query),
    device: options.device,
  });
}

/** Within one render, the same read runs once however many components ask for it. */
const dedupedRead = cache(async function readOnce<T, M>(
  def: EndpointDef,
  key: string,
): Promise<Settled<T, M>> {
  const options = JSON.parse(key) as ServerCallOptions;
  return def.cache ? cachedRead<T, M>(def, options) : settle<T, M>(def, options);
});

/** Dev/preview only: the reads one render asked for (created once per request by `cache()`). */
const currentRender = cache(() => (config.previewTools ? recordRender() : null));

async function read<T, M>(def: EndpointDef, options: ServerCallOptions): Promise<Settled<T, M>> {
  if (def.method !== 'GET') throw new Error(`The server only reads: ${def.method} ${def.path}`);
  if (def.auth === 'cus') throw new Error(`Customer data is never read on the server: ${def.path}`);
  refuseNamedLimiter(def);
  const key = readKey(options);
  const render = currentRender();
  if (render && !render.reads.includes(`${def.path} ${key}`))
    render.reads.push(`${def.path} ${key}`);
  return dedupedRead<T, M>(def, key);
}

/** The ApiError a read that got no data stands for, thrown outside the cache (D88). */
function unanswered(def: EndpointDef, result: Failed | { status: 404; code: string }): ApiError {
  const failed = 'failed' in result;
  return new ApiError({
    status: result.status,
    code: result.code,
    message: failed ? 'The API did not answer this read.' : 'Not found',
    requestId: 'cached',
    method: def.method,
    path: def.path,
    retryAfterSeconds: failed ? result.retryAfterSeconds : null,
  });
}

/** A GET whose 404 is an error (thrown as ApiError, like every other failure). */
export async function serverGet<T, M = Record<string, unknown> | null>(
  def: EndpointDef,
  options: ServerCallOptions = {},
): Promise<{ data: T; meta: M }> {
  const result = await read<T, M>(def, options);
  if (!result.ok) throw unanswered(def, result);
  return { data: result.data, meta: result.meta };
}

/** A GET where 404 is an expected answer ("this menu does not exist"): null instead of a throw. */
export async function serverGetOrNull<T>(
  def: EndpointDef,
  options: ServerCallOptions = {},
): Promise<T | null> {
  const result = await read<T, unknown>(def, options);
  if (result.ok) return result.data;
  if (isFailed(result)) throw unanswered(def, result);
  return null;
}
