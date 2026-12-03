import 'server-only';

import { z } from 'zod';

import type { ProductListDto } from '@shared/types/storefront';

import { searchRoutes } from '@/lib/api/endpoints';
import { isApiError } from '@/lib/api/errors';
import type { QueryParams } from '@/lib/api/query';
import { serverGet } from '@/lib/api/server';

/**
 * Prompt 08 A1: one shopper search = one `GET /search` (the backend writes a `SearchQueryLog` row
 * per call and never de-duplicates, D47). Never cached (`searchRoutes.search` has no policy), only
 * de-duplicated within a render, and never sent a `sessionId` from the server. What the page uses
 * is parsed at the boundary (D13); the product list is the listing's own `ProductListDto`.
 */

export interface SearchLink {
  id: string;
  slug: string;
  name: string;
}

export type SearchOutcome =
  | {
      kind: 'results';
      list: ProductListDto;
      /** The API's terms that are not the query's own words (synonyms), in its order. */
      alsoTerms: string[];
      categories: SearchLink[];
      collections: SearchLink[];
      brands: SearchLink[];
    }
  /** The API's 422 `SEARCH_QUERY_TOO_SHORT`, with its minimum length. */
  | { kind: 'too-short'; min: number };

const link = z.object({ id: z.string().min(1), slug: z.string().min(1), name: z.string().min(1) });

/** Every group's items that parse, de-duplicated by id; a malformed group or item is dropped. */
const links = z
  .array(z.object({ items: z.array(z.unknown()).catch([]) }).catch({ items: [] }))
  .catch([])
  .transform((groups) => {
    const out: SearchLink[] = [];
    for (const item of groups.flatMap((group) => group.items)) {
      const parsed = link.safeParse(item);
      if (parsed.success && !out.some((known) => known.id === parsed.data.id)) {
        out.push({ id: parsed.data.id, slug: parsed.data.slug, name: parsed.data.name });
      }
    }
    return out;
  });

const extrasSchema = z.object({
  expandedTerms: z.array(z.string()).catch([]),
  categories: links,
  collections: links,
  brands: links,
});

const tooShortDetails = z.object({ min: z.number().int().min(1).max(20) });

/**
 * The expanded terms worth showing: not the query's own words (split as the API tokenises), not
 * two adjacent words glued ("3 seater" → "3seater", the API's number joins), each once, at most
 * `limit`.
 */
export function alsoShowing(query: string, expandedTerms: readonly string[], limit = 6): string[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const own = new Set(words);
  for (let index = 0; index + 1 < words.length; index += 1) {
    own.add(`${words[index]}${words[index + 1]}`);
  }
  const out: string[] = [];
  for (const raw of expandedTerms) {
    const term = raw.trim();
    const key = term.toLowerCase();
    if (!term || own.has(key) || out.some((known) => known.toLowerCase() === key)) continue;
    out.push(term);
    if (out.length === limit) break;
  }
  return out;
}

const productList = z.custom<ProductListDto>(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    Array.isArray((value as { items?: unknown }).items),
  'products is not a product list',
);

/** A `/search` answer, read at the boundary (pure; `searchResults` is the network call). */
export function readSearch(q: string, data: unknown): SearchOutcome {
  const extras = extrasSchema.extend({ products: productList }).parse(data);
  return {
    kind: 'results',
    list: extras.products,
    alsoTerms: alsoShowing(q, extras.expandedTerms),
    categories: extras.categories,
    collections: extras.collections,
    brands: extras.brands,
  };
}

/** The API's 422 for a query below its minimum length, as an outcome; null for anything else. */
export function tooShortOf(error: unknown): SearchOutcome | null {
  if (!isApiError(error) || error.status !== 422 || error.code !== 'SEARCH_QUERY_TOO_SHORT') {
    return null;
  }
  const details = tooShortDetails.safeParse(error.details);
  return { kind: 'too-short', min: details.success ? details.data.min : 2 };
}

/** Page 1 of a search (a new query, filter or sort): the one logged call. */
export async function searchResults(query: QueryParams & { q: string }): Promise<SearchOutcome> {
  try {
    const { data } = await serverGet<unknown>(searchRoutes.search, { query });
    return readSearch(query.q, data);
  } catch (error) {
    const tooShort = tooShortOf(error);
    if (tooShort) return tooShort;
    throw error;
  }
}
