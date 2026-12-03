import type { ProductListDto } from '@shared/types/storefront';

import { collections, listingCards, tree } from './fixtures';

/**
 * Prompt 08: `/search` and `/search/suggest` as the backend answers them (backend `d75b0f7`).
 * Matching is by words: a product matches when every query word, or a synonym of it, is in its
 * name. `/search` and `/catalog/products?q=` share one product listing, as the backend's
 * `listProducts` does (fact 4), so "Show more" pages agree with page 1.
 */

/** The admin's synonyms (both ways), as `expandedTerms` reports them. */
const SYNONYMS: Record<string, string[]> = { sofa: ['couch'], couch: ['sofa'] };
/** The backend's minimum query length (`SEARCH_MIN_QUERY_LENGTH`). */
export const MIN_QUERY_LENGTH = 2;
/** A brand that matches the word "works" (no brand pages: chips open the filtered catalog). */
export const FIXTURE_BRAND = {
  id: 'cmfixturebrand0000000000a1',
  slug: 'fixture-works',
  name: 'Fixture Works',
};
/** Popular queries (from the backend's query log), offered first by suggest. */
const POPULAR = ['fixture sofa', 'fixture side table', 'fixture stool'];

const words = (text: string) =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** The query's words, then their synonyms: the API's `expandedTerms`. */
export function expandedTerms(q: string): string[] {
  const own = words(q);
  return [...new Set([...own, ...own.flatMap((word) => SYNONYMS[word] ?? [])])];
}

/** Whether a name answers the query: each word, or one of its synonyms, is in the name. */
export function matchesQuery(name: string, q: string): boolean {
  const inName = new Set(words(name));
  return words(q).every((word) =>
    [word, ...(SYNONYMS[word] ?? [])].some((term) => inName.has(term)),
  );
}

/** The product predicate `q` adds to a listing request (none without `q`). */
export function queryFilter(url: URL): ((card: { name: string }) => boolean) | undefined {
  const q = (url.searchParams.get('q') ?? '').trim();
  return q ? (card) => matchesQuery(card.name, q) : undefined;
}

/** `GET /search`: the 422 under the minimum, else the listing plus the other groups. */
export function searchFor(
  url: URL,
  listing: (url: URL) => ProductListDto,
): { status: number; data: unknown; code?: string; error?: string; details?: unknown } {
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length < MIN_QUERY_LENGTH) {
    return {
      status: 422,
      data: null,
      code: 'SEARCH_QUERY_TOO_SHORT',
      error: `Type at least ${MIN_QUERY_LENGTH} characters to search`,
      details: { min: MIN_QUERY_LENGTH },
    };
  }
  // A group's name answers when one of its words starts with a query word ("table" → "Tables").
  const named = <T extends { name: string }>(rows: readonly T[]) =>
    rows.filter((row) =>
      words(q).some((word) => words(row.name).some((own) => own.startsWith(word))),
    );
  const categories = named(tree).map((node) => ({
    id: node.id,
    slug: node.slug,
    name: node.name,
    path: node.slug,
  }));
  const matchedCollections = named(collections).map(({ id, slug, name }) => ({ id, slug, name }));
  const brands = named([FIXTURE_BRAND]);
  return {
    status: 200,
    data: {
      query: q,
      normalizedQuery: words(q).join(' '),
      expandedTerms: expandedTerms(q),
      queryLogId: `log-${Date.now()}`,
      products: listing(url),
      categories: [{ type: 'CATEGORY', total: categories.length, items: categories }],
      collections: [
        { type: 'COLLECTION', total: matchedCollections.length, items: matchedCollections },
      ],
      brands: [{ type: 'BRAND', total: brands.length, items: brands }],
      tookMs: 3,
    },
  };
}

/** A query that makes suggest answer late (the island must ignore it once a newer one wins). */
export const SLOW_SUGGEST = 'slow';
/** A query that makes suggest fail (the field must keep working). */
export const FAILING_SUGGEST = 'fail';
export const SLOW_SUGGEST_MS = 1_500;

const highlight = (label: string, q: string) => {
  const start = label.toLowerCase().indexOf(q.toLowerCase());
  return start >= 0 ? { start, length: q.length } : null;
};

/** `GET /search/suggest`: popular queries first, then entities; at most 8; `[]` under 2. */
export function suggestFor(url: URL): unknown[] {
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length < MIN_QUERY_LENGTH) return [];
  const limit = Math.min(20, Number(url.searchParams.get('limit')) || 8);
  const lower = q.toLowerCase();
  const starts = (label: string) =>
    words(label).some((word) => word.startsWith(lower)) || label.toLowerCase().startsWith(lower);
  const entry = (
    type: string,
    label: string,
    slug: string | null,
    entityId: string | null,
    imageUrl: string | null = null,
  ) => ({
    type,
    label,
    slug,
    entityId,
    imageUrl,
    highlight: highlight(label, q),
  });
  const items = [
    ...POPULAR.filter((query) => query.startsWith(lower)).map((query) =>
      entry('QUERY', query, null, null),
    ),
    // BC-21 (backend `2c9ff81`): the primary image's THUMB rendition (160 px), null without one.
    ...listingCards
      .filter((card) => starts(card.name))
      .slice(0, 4)
      .map((card) =>
        entry(
          'PRODUCT',
          card.name,
          card.slug,
          card.id,
          card.image ? `http://127.0.0.1:7998/media/${card.slug}-01-thumb.png` : null,
        ),
      ),
    ...tree
      .filter((node) => starts(node.name))
      .map((node) => entry('CATEGORY', node.name, node.slug, node.id)),
    ...collections
      .filter((collection) => starts(collection.name))
      .map((collection) => entry('COLLECTION', collection.name, collection.slug, collection.id)),
    ...(starts(FIXTURE_BRAND.name)
      ? [entry('BRAND', FIXTURE_BRAND.name, FIXTURE_BRAND.slug, FIXTURE_BRAND.id)]
      : []),
    ...('home'.startsWith(lower) ? [entry('PAGE', 'Home', 'home', 'page-home')] : []),
  ];
  return items.slice(0, limit);
}
