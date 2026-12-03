import { beforeEach, describe, expect, it } from 'vitest';

import {
  clearRecentSearches,
  recentSearches,
  rememberSearch,
  RECENT_SEARCHES_KEY,
} from './recent-searches';

describe('recent searches', () => {
  beforeEach(() => window.localStorage.clear());

  it('keeps the last five, most recent first, each once whatever its case', () => {
    for (const query of ['sofa', 'bed', 'Teak  table ', 'chair', 'desk', 'SOFA', 'lamp']) {
      rememberSearch(query);
    }
    expect(recentSearches()).toEqual(['lamp', 'SOFA', 'desk', 'chair', 'Teak table']);
    expect(rememberSearch('   ')).toHaveLength(5);
  });

  it('clears, and survives storage it cannot read', () => {
    rememberSearch('sofa');
    clearRecentSearches();
    expect(recentSearches()).toEqual([]);
    window.localStorage.setItem(RECENT_SEARCHES_KEY, '{not json');
    expect(recentSearches()).toEqual([]);
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(['ok', 3, '', null]));
    expect(recentSearches()).toEqual(['ok']);
  });
});
