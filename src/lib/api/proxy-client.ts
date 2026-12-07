import { fillPath, type EndpointDef } from './endpoint';
import { API_PREFIX } from './prefix';
import { toQueryString, type QueryParams } from './query';

const TIMEOUT_MS = 4_000;

/**
 * The proxy's only way to the API (src/proxy.ts runs before any page, so it cannot use the
 * cached server reads): one anonymous GET of a registry endpoint, with a short timeout. No
 * cookies or Authorization, like every server call (D3). Resolves to the envelope's `data`,
 * `null` on 404, and throws on anything else (the caller decides how to fail open).
 */
export async function proxyGet<T>(
  apiOrigin: string,
  def: EndpointDef,
  params?: Readonly<Record<string, string>>,
  query?: QueryParams,
): Promise<T | null> {
  if (def.method !== 'GET' || def.auth === 'cus') throw new Error(`proxy reads only: ${def.path}`);
  // 13A (D81): a named limiter counts per shopper; the proxy speaks for no shopper.
  if (def.rateLimit) throw new Error(`A named limiter counts per shopper: ${def.path}`);
  const headers: Record<string, string> = {
    accept: 'application/json',
    'user-agent': 'ClearWoodStorefront/1.0 (proxy)',
  };
  const token = process.env.CLEARWOOD_INTERNAL_TOKEN;
  if (token) headers['x-cw-internal'] = token;
  const response = await fetch(
    `${apiOrigin}${API_PREFIX}${fillPath(def.path, params)}${toQueryString(query)}`,
    { headers, cache: 'no-store', redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${def.path} answered ${response.status}`);
  const body = (await response.json()) as { data?: T };
  return body.data ?? null;
}
