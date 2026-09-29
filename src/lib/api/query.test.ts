import { describe, expect, it } from 'vitest';

import { toQueryString } from './query';

describe('toQueryString', () => {
  it('sorts keys so one request always has one URL', () => {
    expect(toQueryString({ sort: 'newest', page: 2, category: 'sofas' })).toBe(
      '?category=sofas&page=2&sort=newest',
    );
  });

  it('sends arrays as one comma-separated value (hpp keeps only the last repeated key)', () => {
    expect(toQueryString({ material: ['teak', 'sheesham'] })).toBe('?material=teak%2Csheesham');
  });

  it('drops empty values and empty arrays', () => {
    expect(toQueryString({ q: '', a: undefined, b: null, c: [], d: ['', ''], keep: 'x' })).toBe(
      '?keep=x',
    );
    expect(toQueryString({})).toBe('');
    expect(toQueryString(undefined)).toBe('');
  });

  it('writes booleans and numbers plainly', () => {
    expect(toQueryString({ inStock: true, onSale: false, limit: 24 })).toBe(
      '?inStock=true&limit=24&onSale=false',
    );
  });

  it('encodes reserved characters once', () => {
    expect(toQueryString({ q: 'oak & walnut/teak' })).toBe('?q=oak+%26+walnut%2Fteak');
  });
});
