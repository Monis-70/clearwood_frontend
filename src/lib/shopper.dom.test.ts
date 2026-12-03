import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  MAX_RECENTLY_VIEWED,
  RECENTLY_VIEWED_KEY,
  recentlyViewed,
  rememberViewed,
} from './recently-viewed';
import { CART_HINT, COUNT_EVENT, WISHLIST_HINT, hasHint, setCount } from './shopper-hints';

afterEach(() => window.localStorage.clear());

describe('shopper hints', () => {
  it('say only whether there is something, and tell the badges the count', () => {
    const counts: unknown[] = [];
    const listener = (event: Event) => counts.push((event as CustomEvent).detail);
    window.addEventListener(COUNT_EVENT[CART_HINT], listener);
    expect(hasHint(CART_HINT)).toBe(false);
    setCount(CART_HINT, 3);
    expect(window.localStorage.getItem(CART_HINT)).toBe('1');
    expect(hasHint(CART_HINT)).toBe(true);
    setCount(CART_HINT, 0);
    expect(window.localStorage.getItem(CART_HINT)).toBeNull();
    expect(counts).toEqual([3, 0]);
    window.removeEventListener(COUNT_EVENT[CART_HINT], listener);
    setCount(WISHLIST_HINT, 2);
    expect(hasHint(WISHLIST_HINT)).toBe(true);
  });

  it('a browser without storage simply has no hint', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(hasHint(CART_HINT)).toBe(false);
  });
});

describe('recently viewed', () => {
  it('keeps the latest first, once each, at most 12, and returns the list before', () => {
    expect(rememberViewed('teak-bed')).toEqual([]);
    expect(rememberViewed('oak-chair')).toEqual(['teak-bed']);
    expect(rememberViewed('teak-bed')).toEqual(['oak-chair', 'teak-bed']);
    expect(recentlyViewed()).toEqual(['teak-bed', 'oak-chair']);
    for (let n = 0; n < 20; n += 1) rememberViewed(`piece-${n}`);
    expect(recentlyViewed()).toHaveLength(MAX_RECENTLY_VIEWED);
    expect(recentlyViewed()[0]).toBe('piece-19');
  });

  it('ignores anything that is not a product slug', () => {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(['ok-1', 7, '../x', 'ok-1']));
    expect(recentlyViewed()).toEqual(['ok-1']);
    expect(rememberViewed('Not A Slug')).toEqual(['ok-1']);
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, '{broken');
    expect(recentlyViewed()).toEqual([]);
  });
});
