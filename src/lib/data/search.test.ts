import { describe, expect, it } from 'vitest';

import { ApiError } from '@/lib/api/errors';

import { alsoShowing, readSearch, tooShortOf } from './search';

const list = { items: [], facets: [], totalCount: 0 };

describe('alsoShowing', () => {
  it('names only the terms the API added: synonyms, not the query’s words or their joins', () => {
    expect(alsoShowing('Teak sofa', ['teak', 'sofa', 'couch', 'Settee', 'couch'])).toEqual([
      'couch',
      'Settee',
    ]);
    expect(alsoShowing('3 seater', ['3', 'seater', '3seater', 'three seater'])).toEqual([
      'three seater',
    ]);
    expect(alsoShowing('teak-wood', ['teak', 'wood', 'teakwood', 'sheesham'])).toEqual([
      'sheesham',
    ]);
    // A synonym inside a longer word is still a synonym.
    expect(alsoShowing('sofabed', ['sofabed', 'sofa'])).toEqual(['sofa']);
    expect(alsoShowing('a', ['b', 'c', 'd', 'e', 'f', 'g', 'h'])).toHaveLength(6);
  });
});

describe('readSearch', () => {
  it('keeps the product list and the groups’ well-formed links, once each', () => {
    const outcome = readSearch('sofa', {
      query: 'sofa',
      expandedTerms: ['sofa', 'couch'],
      products: list,
      categories: [
        {
          type: 'CATEGORY',
          total: 3,
          items: [
            { id: 'c1', slug: 'sofas', name: 'Sofas', path: 'sofas' },
            { id: 'c1', slug: 'sofas', name: 'Sofas', path: 'sofas' },
            { id: 'c2', slug: '', name: 'No slug' },
          ],
        },
      ],
      collections: 'not a list',
      brands: [
        { type: 'BRAND', total: 1, items: [{ id: 'b1', slug: 'oakline', name: 'Oakline' }] },
      ],
    });
    expect(outcome).toEqual({
      kind: 'results',
      list,
      alsoTerms: ['couch'],
      categories: [{ id: 'c1', slug: 'sofas', name: 'Sofas' }],
      collections: [],
      brands: [{ id: 'b1', slug: 'oakline', name: 'Oakline' }],
    });
  });

  it('refuses an answer without a product list', () => {
    expect(() => readSearch('sofa', { expandedTerms: [] })).toThrow();
  });
});

describe('tooShortOf', () => {
  const error = (status: number, code: string, details?: unknown) =>
    new ApiError({
      status,
      code,
      message: 'x',
      details,
      requestId: 'r',
      method: 'GET',
      path: '/search',
    });

  it('turns the API’s 422 into its minimum length, and nothing else', () => {
    expect(tooShortOf(error(422, 'SEARCH_QUERY_TOO_SHORT', { min: 3 }))).toEqual({
      kind: 'too-short',
      min: 3,
    });
    expect(tooShortOf(error(422, 'SEARCH_QUERY_TOO_SHORT'))).toEqual({ kind: 'too-short', min: 2 });
    expect(tooShortOf(error(422, 'VALIDATION_ERROR'))).toBeNull();
    expect(tooShortOf(error(500, 'SEARCH_QUERY_TOO_SHORT'))).toBeNull();
    expect(tooShortOf(new Error('boom'))).toBeNull();
  });
});
