import { describe, expect, it } from 'vitest';

import { groupSuggestions, highlightParts, suggestionHref } from './suggestions';

const ID = 'cmuhdg2uz000lr9gk0q5m6rka';
const item = (
  type: string,
  label: string,
  slug: string | null,
  entityId: string | null = null,
) => ({
  type,
  label,
  slug,
  entityId,
  imageUrl: 'http://127.0.0.1:7181/uploads/original.jpg',
  highlight: null,
});

describe('suggestionHref', () => {
  it('opens each type’s own page, and a brand as the filtered catalog', () => {
    const href = (type: string, label: string, slug: string | null, entityId?: string) =>
      suggestionHref(item(type, label, slug, entityId) as never);
    expect(href('QUERY', 'teak & oak', null)).toBe('/search?q=teak+%26+oak');
    expect(href('PRODUCT', 'Aria sofa', 'aria-sofa')).toBe('/products/aria-sofa');
    expect(href('CATEGORY', 'Sofas', 'sofas')).toBe('/sofas');
    expect(href('COLLECTION', 'Monsoon', 'monsoon')).toBe('/collections/monsoon');
    expect(href('BRAND', 'Oakline', 'oakline', ID)).toBe(`/products?brandIds=${ID}`);
    expect(href('BRAND', 'Oakline', 'oakline')).toBeNull();
    expect(href('PAGE', 'Home', 'home')).toBe('/');
    expect(href('PAGE', 'About us', 'about-us')).toBe('/about-us');
    expect(href('HELP_ARTICLE', 'Returns', 'returns')).toBe('/help/articles/returns');
    expect(href('PRODUCT', 'No slug', null)).toBeNull();
  });
});

describe('groupSuggestions', () => {
  it('keeps a product’s thumbnail URL as the API sent it, and nothing else (BC-21)', () => {
    const thumb = 'http://127.0.0.1:7181/media/products/2026/09/teak-bed-01-thumb.jpg';
    const groups = groupSuggestions([
      { ...item('PRODUCT', 'Teak bed', 'teak-bed'), imageUrl: thumb },
      { ...item('PRODUCT', 'Teak bench', 'teak-bench'), imageUrl: null },
      { ...item('PRODUCT', 'Teak stool', 'teak-stool'), imageUrl: 'javascript:alert(1)' },
      { ...item('CATEGORY', 'Beds', 'beds'), imageUrl: thumb },
    ]);
    const images = groups.flatMap((group) => group.items.map((entry) => entry.imageUrl));
    expect(images).toEqual([thumb, null, null, null]);
  });

  it('groups by type in the API’s order, drops the unusable, keeps each target once', () => {
    const groups = groupSuggestions([
      item('QUERY', 'teak bed', null),
      item('PRODUCT', 'Teak bed', 'teak-bed'),
      item('CATEGORY', 'Beds', 'beds'),
      item('PRODUCT', 'Teak bench', 'teak-bench'),
      item('PRODUCT', 'Teak bed again', 'teak-bed'),
      item('PRODUCT', '', 'empty-label'),
      item('MYSTERY', 'Unknown', 'x'),
      item('COLLECTION', 'No slug', null),
      'not an object',
    ]);
    expect(groups.map((group) => [group.label, group.items.map((entry) => entry.label)])).toEqual([
      ['Popular searches', ['teak bed']],
      ['Products', ['Teak bed', 'Teak bench']],
      ['Categories', ['Beds']],
    ]);
    expect(groupSuggestions({ not: 'a list' })).toEqual([]);
  });
});

describe('highlightParts', () => {
  it('marks the API’s highlight, clamped to the label', () => {
    expect(highlightParts('Teak bed', { start: 0, length: 4 })).toEqual([
      { text: 'Teak', mark: true },
      { text: ' bed', mark: false },
    ]);
    expect(highlightParts('Teak bed', { start: 5, length: 99 })).toEqual([
      { text: 'Teak ', mark: false },
      { text: 'bed', mark: true },
    ]);
    expect(highlightParts('Teak', { start: 9, length: 2 })).toEqual([
      { text: 'Teak', mark: false },
    ]);
    expect(highlightParts('Teak', null)).toEqual([{ text: 'Teak', mark: false }]);
  });
});
