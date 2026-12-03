import { z } from 'zod';

import { PRODUCT_SORTS, type ProductSort } from '@shared/enums';
import { idSchema } from '@shared/schemas/common';

import type { QueryParams } from '@/lib/api/query';

/**
 * Listing URL state (Prompt 05 A2): one canonical form for every filter, sort and page, parsed
 * defensively (an invalid value is dropped, never a 500), serialised with sorted keys, CSV lists
 * and no defaults, so the same results always have the same URL.
 */
export interface ListingParams {
  /** The search query: `/search` only (parsed with `{ search: true }`), null everywhere else. */
  q: string | null;
  attributeValueIds: string[];
  brandIds: string[];
  /** Paise. */
  priceMin: number | null;
  priceMax: number | null;
  inStockOnly: boolean;
  madeToOrder: boolean;
  customizable: boolean;
  onSale: boolean;
  ratingMin: number | null;
  /** null: the backend's default order for this listing. */
  sort: ProductSort | null;
  page: number;
}

export const EMPTY_LISTING: ListingParams = {
  q: null,
  attributeValueIds: [],
  brandIds: [],
  priceMin: null,
  priceMax: null,
  inStockOnly: false,
  madeToOrder: false,
  customizable: false,
  onSale: false,
  ratingMin: null,
  sort: null,
  page: 1,
};

/** The listing API refuses a `limit` above this; cumulative pages stay within it (A5). */
export const API_MAX_LIMIT = 100;
/** At most this many pages render together; `?page=N` beyond it renders page N alone. */
export const MAX_CUMULATIVE_PAGES = 4;
const MAX_IDS = 60;
const MAX_PAGE = 1_000;
/** The API's `searchTermSchema` limit. */
export const MAX_QUERY_LENGTH = 120;

export type SearchParamsInput = Readonly<Record<string, string | readonly string[] | undefined>>;

const FLAGS = ['inStockOnly', 'madeToOrder', 'customizable', 'onSale'] as const;
const paise = z.coerce.number().int().min(0).max(1_000_000_000);
const rupees = z.coerce.number().min(0).max(10_000_000);
const rating = z.coerce.number().int().min(1).max(5);
const pageNumber = z.coerce.number().int().min(1).max(MAX_PAGE);
const sortSchema = z.enum(PRODUCT_SORTS);

function values(input: SearchParamsInput, key: string): string[] {
  const raw = input[key];
  if (raw === undefined) return [];
  return (typeof raw === 'string' ? [raw] : [...raw]).map((value) => value.trim());
}

function last(input: SearchParamsInput, key: string): string | undefined {
  const all = values(input, key).filter(Boolean);
  return all[all.length - 1];
}

/** CSV and repeated keys both work (a no-JavaScript form repeats them); ids are deduplicated. */
function ids(input: SearchParamsInput, key: string): string[] {
  const out: string[] = [];
  for (const part of values(input, key).flatMap((value) => value.split(','))) {
    const id = part.trim();
    if (id && idSchema.safeParse(id).success && !out.includes(id)) out.push(id);
  }
  return out.slice(0, MAX_IDS).sort();
}

function parsed<T>(schema: z.ZodType<T>, value: string | undefined): T | null {
  if (value === undefined) return null;
  const result = schema.safeParse(value);
  return result.success ? result.data : null;
}

const flag = (input: SearchParamsInput, key: string) => last(input, key) === 'true';

/** A typed query in its one canonical form: whitespace collapsed, trimmed, within the API's limit. */
export function searchTerm(value: string | null | undefined): string | null {
  const term = (value ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY_LENGTH).trim();
  return term || null;
}

/**
 * Parses a listing URL. `redirect` is the canonical query when the URL used the no-JavaScript
 * price form's rupee fields, which are normalised to paise with a redirect (A2). Only `/search`
 * reads `q` (`search: true`): elsewhere a stray `?q=` is dropped, never a filter.
 */
export function parseListingParams(
  input: SearchParamsInput,
  { search = false }: { search?: boolean } = {},
): {
  params: ListingParams;
  redirect: string | null;
} {
  const minRupees = parsed(rupees, last(input, 'priceMinRupees'));
  const maxRupees = parsed(rupees, last(input, 'priceMaxRupees'));
  let priceMin = parsed(paise, last(input, 'priceMin'));
  let priceMax = parsed(paise, last(input, 'priceMax'));
  const usedRupees = input.priceMinRupees !== undefined || input.priceMaxRupees !== undefined;
  if (usedRupees) {
    priceMin = minRupees === null ? null : Math.round(minRupees * 100);
    priceMax = maxRupees === null ? null : Math.round(maxRupees * 100);
  }
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  const params: ListingParams = {
    q: search ? searchTerm(last(input, 'q')) : null,
    attributeValueIds: ids(input, 'attributeValueIds'),
    brandIds: ids(input, 'brandIds'),
    priceMin: priceMin === 0 ? null : priceMin,
    priceMax,
    inStockOnly: flag(input, 'inStockOnly'),
    madeToOrder: flag(input, 'madeToOrder'),
    customizable: flag(input, 'customizable'),
    onSale: flag(input, 'onSale'),
    ratingMin: parsed(rating, last(input, 'ratingMin')),
    sort: parsed(sortSchema, last(input, 'sort')),
    page: parsed(pageNumber, last(input, 'page')) ?? 1,
  };
  return { params, redirect: usedRupees ? serializeListingParams(params) : null };
}

/** The canonical query string ('' or '?…'): `q` first, then sorted keys, CSV lists, no defaults. */
export function serializeListingParams(params: ListingParams): string {
  const entries: Array<[string, string]> = [];
  if (params.attributeValueIds.length > 0) {
    entries.push(['attributeValueIds', [...params.attributeValueIds].sort().join(',')]);
  }
  if (params.brandIds.length > 0) entries.push(['brandIds', [...params.brandIds].sort().join(',')]);
  for (const key of FLAGS) if (params[key]) entries.push([key, 'true']);
  if (params.page > 1) entries.push(['page', String(params.page)]);
  if (params.priceMax !== null) entries.push(['priceMax', String(params.priceMax)]);
  if (params.priceMin !== null) entries.push(['priceMin', String(params.priceMin)]);
  if (params.ratingMin !== null) entries.push(['ratingMin', String(params.ratingMin)]);
  if (params.sort !== null) entries.push(['sort', params.sort]);
  entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (params.q !== null) entries.unshift(['q', params.q]);
  const text = new URLSearchParams(entries).toString();
  return text ? `?${text}` : '';
}

/**
 * The facet group a "Show all N" link expanded (`?more=KEY`): view state, never listing state,
 * so it is not part of the canonical URL.
 */
export function expandedGroup(input: SearchParamsInput): string | null {
  const value = last(input, 'more');
  return value && /^[A-Za-z0-9_-]{1,64}$/.test(value) ? value : null;
}

/** How many filters are applied (the Filters button's badge). */
export function appliedCount(params: ListingParams): number {
  return (
    params.attributeValueIds.length +
    params.brandIds.length +
    (params.priceMin !== null || params.priceMax !== null ? 1 : 0) +
    FLAGS.filter((key) => params[key]).length +
    (params.ratingMin !== null ? 1 : 0)
  );
}

/** Only the unfiltered, default-sorted first page is indexable; everything else is `noindex`. */
export function isIndexable(params: ListingParams): boolean {
  return (
    params.q === null && appliedCount(params) === 0 && params.sort === null && params.page === 1
  );
}

/** The same listing with one change and the page reset to 1 (every filter or sort change). */
export function withChange(params: ListingParams, change: Partial<ListingParams>): ListingParams {
  return { ...params, page: 1, ...change };
}

/** Whether pages 1…N render together, and the API request that does it (A5). */
export function pageWindow(
  page: number,
  pageSize: number | null,
): {
  cumulative: boolean;
  apiPage: number;
  limit?: number;
} {
  // Without the admin's page size, each page renders alone at the API's own default size.
  if (pageSize === null) return { cumulative: page === 1, apiPage: page };
  const maxPages = Math.max(
    1,
    Math.min(MAX_CUMULATIVE_PAGES, Math.floor(API_MAX_LIMIT / pageSize)),
  );
  return page <= maxPages
    ? { cumulative: true, apiPage: 1, limit: pageSize * page }
    : { cumulative: false, apiPage: page, limit: pageSize };
}

/** The listing API query for these params in a category, a collection or the whole catalog. */
export function listingQuery(
  params: ListingParams,
  scope: { categorySlug?: string },
  window: { apiPage: number; limit?: number },
): QueryParams {
  return {
    ...scope,
    q: params.q,
    attributeValueIds: params.attributeValueIds,
    brandIds: params.brandIds,
    priceMin: params.priceMin,
    priceMax: params.priceMax,
    inStockOnly: params.inStockOnly || undefined,
    madeToOrder: params.madeToOrder || undefined,
    customizable: params.customizable || undefined,
    onSale: params.onSale || undefined,
    ratingMin: params.ratingMin,
    sort: params.sort,
    page: window.apiPage,
    limit: window.limit,
    includeFacets: true,
  };
}
