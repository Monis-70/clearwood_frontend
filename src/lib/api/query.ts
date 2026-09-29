export type QueryScalar = string | number | boolean;
export type QueryValue = QueryScalar | null | undefined;
export type QueryParams = Readonly<Record<string, QueryValue | readonly QueryScalar[]>>;

function encodeScalar(value: QueryScalar): string {
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return String(value);
}

function isList(value: QueryValue | readonly QueryScalar[]): value is readonly QueryScalar[] {
  return Array.isArray(value);
}

/**
 * The one query serializer. Keys are sorted so the same request always has the same URL (cache
 * keys, logs); `null`, `undefined`, `''` and empty arrays are dropped; booleans are `true`/`false`;
 * arrays are sent as ONE comma-separated value, because the backend's `hpp` middleware keeps
 * only the last of repeated keys (RULES §4).
 */
export function toQueryString(params: QueryParams | undefined): string {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const key of Object.keys(params).sort()) {
    const raw = params[key];
    if (raw === undefined || raw === null || raw === '') continue;
    if (isList(raw)) {
      const values = raw.map(encodeScalar).filter((value) => value !== '');
      if (values.length > 0) search.append(key, values.join(','));
      continue;
    }
    search.append(key, encodeScalar(raw));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}
