import { describe, expect, it } from 'vitest';

import { PRODUCT_SORTS } from '@shared/enums';

import {
  EMPTY_LISTING,
  appliedCount,
  isIndexable,
  listingQuery,
  pageWindow,
  parseListingParams,
  serializeListingParams,
  withChange,
  type ListingParams,
} from './listing-params';

const ID_A = 'cmuhdg2uz000lr9gk0q5m6rka';
const ID_B = 'cmuhdg2va000nr9gksdwg15yy';

describe('parseListingParams', () => {
  it('accepts CSV and repeated keys alike, deduplicated and sorted', () => {
    const csv = parseListingParams({ attributeValueIds: `${ID_B},${ID_A}` }).params;
    const repeated = parseListingParams({ attributeValueIds: [ID_A, ID_B, ID_A] }).params;
    expect(csv.attributeValueIds).toEqual([ID_A, ID_B]);
    expect(repeated.attributeValueIds).toEqual([ID_A, ID_B]);
  });

  it('drops invalid values instead of failing', () => {
    const { params } = parseListingParams({
      attributeValueIds: 'not an id!,' + ID_A,
      priceMin: '-5',
      priceMax: 'lots',
      ratingMin: '9',
      sort: 'CHEAPEST',
      page: '0',
      inStockOnly: 'yes',
      unknown: 'x',
    });
    expect(params).toEqual({ ...EMPTY_LISTING, attributeValueIds: [ID_A] });
  });

  it('normalises the no-JavaScript rupee fields to paise with a redirect', () => {
    const { params, redirect } = parseListingParams({
      priceMinRupees: '45000',
      priceMaxRupees: '20000',
      sort: 'PRICE_ASC',
    });
    expect(params.priceMin).toBe(2_000_000);
    expect(params.priceMax).toBe(4_500_000);
    expect(redirect).toBe('?priceMax=4500000&priceMin=2000000&sort=PRICE_ASC');
    expect(parseListingParams({ priceMin: '100' }).redirect).toBeNull();
  });
});

describe('the search query (Prompt 08)', () => {
  it('is read on /search only, in one canonical form', () => {
    expect(parseListingParams({ q: 'teak' }).params.q).toBeNull();
    const parse = (q: string | string[]) => parseListingParams({ q }, { search: true }).params.q;
    expect(parse('  teak   dining\ttable ')).toBe('teak dining table');
    expect(parse(['sofa', 'bed'])).toBe('bed');
    expect(parse('   ')).toBeNull();
    expect(parse('x'.repeat(130))).toHaveLength(120);
  });

  it('leads the canonical URL and survives every reset', () => {
    const params = parseListingParams(
      { q: 'teak', sort: 'PRICE_ASC', onSale: 'true', page: '3' },
      { search: true },
    ).params;
    expect(serializeListingParams(params)).toBe('?q=teak&onSale=true&page=3&sort=PRICE_ASC');
    expect(serializeListingParams(withChange(params, { onSale: false }))).toBe(
      '?q=teak&sort=PRICE_ASC',
    );
    expect(serializeListingParams({ ...params, q: 'a & b' })).toMatch(/^\?q=a\+%26\+b&/);
    expect(appliedCount(params)).toBe(1);
    expect(isIndexable({ ...EMPTY_LISTING, q: 'teak' })).toBe(false);
  });

  it('keeps the query through the no-JavaScript price redirect', () => {
    const { redirect } = parseListingParams(
      { q: 'teak', priceMinRupees: '1000' },
      { search: true },
    );
    expect(redirect).toBe('?q=teak&priceMin=100000');
  });

  it('reaches the listing API as `q`', () => {
    const query = listingQuery({ ...EMPTY_LISTING, q: 'teak' }, {}, { apiPage: 1 });
    expect(query.q).toBe('teak');
    expect(listingQuery(EMPTY_LISTING, {}, { apiPage: 1 }).q).toBeNull();
  });
});

describe('serializeListingParams', () => {
  it('is canonical: sorted keys, CSV lists, no defaults', () => {
    expect(serializeListingParams(EMPTY_LISTING)).toBe('');
    expect(
      serializeListingParams({
        ...EMPTY_LISTING,
        sort: 'NEWEST',
        attributeValueIds: [ID_B, ID_A],
        inStockOnly: true,
        page: 2,
      }),
    ).toBe(`?attributeValueIds=${ID_A}%2C${ID_B}&inStockOnly=true&page=2&sort=NEWEST`);
  });

  it('round-trips: parse(serialize(x)) equals x for many generated states', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)] as T;
    for (let run = 0; run < 200; run += 1) {
      const min = random() < 0.5 ? null : Math.floor(random() * 50_000) * 100 + 100;
      const max = random() < 0.5 ? null : (min ?? 0) + Math.floor(random() * 50_000) * 100;
      const state: ListingParams = {
        q: random() < 0.5 ? null : pick(['teak', 'teak & oak', '3 seater+', 'कुर्सी', '50% off']),
        attributeValueIds:
          random() < 0.5 ? [] : [ID_A, ID_B].slice(0, 1 + Math.floor(random() * 2)),
        brandIds: random() < 0.7 ? [] : [ID_B],
        priceMin: min,
        priceMax: max,
        inStockOnly: random() < 0.5,
        madeToOrder: random() < 0.3,
        customizable: random() < 0.3,
        onSale: random() < 0.3,
        ratingMin: random() < 0.7 ? null : 1 + Math.floor(random() * 4),
        sort: random() < 0.5 ? null : pick(PRODUCT_SORTS),
        page: 1 + Math.floor(random() * 6),
      };
      const query = Object.fromEntries(new URLSearchParams(serializeListingParams(state)));
      expect(parseListingParams(query, { search: true }).params).toEqual(state);
    }
  });
});

describe('indexability and changes', () => {
  it('indexes only the unfiltered, default-sorted first page', () => {
    expect(isIndexable(EMPTY_LISTING)).toBe(true);
    expect(isIndexable({ ...EMPTY_LISTING, page: 2 })).toBe(false);
    expect(isIndexable({ ...EMPTY_LISTING, sort: 'NEWEST' })).toBe(false);
    expect(isIndexable({ ...EMPTY_LISTING, inStockOnly: true })).toBe(false);
  });

  it('resets the page on every change and counts applied filters', () => {
    const changed = withChange({ ...EMPTY_LISTING, page: 3 }, { onSale: true });
    expect(changed.page).toBe(1);
    expect(appliedCount({ ...changed, attributeValueIds: [ID_A, ID_B], priceMax: 100 })).toBe(4);
  });
});

describe('pageWindow and listingQuery (A5)', () => {
  it('renders pages 1…N together within the API limit, then one page alone', () => {
    expect(pageWindow(1, 24)).toEqual({ cumulative: true, apiPage: 1, limit: 24 });
    expect(pageWindow(4, 24)).toEqual({ cumulative: true, apiPage: 1, limit: 96 });
    expect(pageWindow(5, 24)).toEqual({ cumulative: false, apiPage: 5, limit: 24 });
    expect(pageWindow(3, 50)).toEqual({ cumulative: false, apiPage: 3, limit: 50 });
  });

  it('asks the API for exactly the URL state, with facets', () => {
    const query = listingQuery(
      { ...EMPTY_LISTING, attributeValueIds: [ID_A], inStockOnly: true, sort: 'NEWEST' },
      { categorySlug: 'sofas' },
      { apiPage: 1, limit: 48 },
    );
    expect(query).toMatchObject({
      categorySlug: 'sofas',
      attributeValueIds: [ID_A],
      inStockOnly: true,
      madeToOrder: undefined,
      sort: 'NEWEST',
      page: 1,
      limit: 48,
      includeFacets: true,
    });
  });
});
