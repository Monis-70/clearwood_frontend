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

type Settled<T, M> = { ok: true; data: T; meta: M } | { ok: false; status: 404; code: string };

async function settle<T, M>(def: EndpointDef, options: ServerCallOptions): Promise<Settled<T, M>> {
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
 * cached like one; any other failure is thrown and never cached.
 */
async function cachedRead<T, M>(
  def: EndpointDef,
  options: ServerCallOptions,
): Promise<Settled<T, M>> {
  'use cache';
  const policy = def.cache ?? { ttl: 60, tags: [] };
  cacheLife({
    stale: policy.ttl,
    revalidate: policy.ttl,
    expire: Math.max(3_600, policy.ttl * 12),
  });
  if (policy.tags.length > 0) cacheTag(...fillTags(policy.tags, options.params));
  return settle<T, M>(def, options);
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

/** A GET whose 404 is an error (thrown as ApiError). */
export async function serverGet<T, M = Record<string, unknown> | null>(
  def: EndpointDef,
  options: ServerCallOptions = {},
): Promise<{ data: T; meta: M }> {
  const result = await read<T, M>(def, options);
  if (!result.ok) {
    throw new ApiError({
      status: 404,
      code: result.code,
      message: 'Not found',
      requestId: 'cached',
      method: def.method,
      path: def.path,
    });
  }
  return { data: result.data, meta: result.meta };
}

/** A GET where 404 is an expected answer ("this menu does not exist"): null instead of a throw. */
export async function serverGetOrNull<T>(
  def: EndpointDef,
  options: ServerCallOptions = {},
): Promise<T | null> {
  const result = await read<T, unknown>(def, options);
  return result.ok ? result.data : null;
}
