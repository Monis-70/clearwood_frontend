import { describe, expect, it } from 'vitest';

import type { FacetDto } from '@shared/types/storefront';

import fixture from '@/tests/fixtures/listing-sofas-filtered.json';

import { appliedChips, facetGroups, FOLD_AFTER } from './facets';
import { parseListingParams } from './listing-params';

/** A real response for /sofas filtered by Beige, in stock, from ₹20,000 (captured, 7a87ffb). */
const facets = fixture.data.facets as FacetDto[];
const BEIGE = 'cmuhdg2uz000lr9gk0q5m6rka';
const { params } = parseListingParams(Object.fromEntries(new URLSearchParams(fixture.query)));
const groups = facetGroups(facets, params, '/sofas');
const group = (key: string) => groups.find((item) => item.key === key);

describe('facetGroups against a real listing response', () => {
  it('maps every kind to its control and drops rating and out-of-stock', () => {
    expect(group('COLOUR')?.control).toBe('swatch');
    expect(group('FABRIC')?.control).toBe('checkbox');
    expect(group('availability')?.options.map((option) => option.name)).toEqual(['inStockOnly']);
    expect(group('flags')?.options.map((option) => option.name)).toEqual([
      'madeToOrder',
      'customizable',
      'onSale',
    ]);
    expect(group('rating')).toBeUndefined();
    expect(groups.every((item) => item.key !== 'brand' || item.options.length > 1)).toBe(true);
  });

  it('gives each value its form field and a canonical toggle URL with the page reset', () => {
    const beige = group('COLOUR')?.options.find((option) => option.value === BEIGE);
    expect(beige).toMatchObject({ selected: true, name: 'attributeValueIds', formValue: BEIGE });
    expect(beige?.href).toBe('/sofas?inStockOnly=true&priceMin=2000000');
    const other = group('COLOUR')?.options.find((option) => !option.selected);
    expect(other?.href).toContain('attributeValueIds=');
    expect(other?.href).not.toContain('page=');
    expect(group('availability')?.options[0]).toMatchObject({ selected: true, formValue: 'true' });
  });

  it('keeps zero-count values in place, disabled, and folds long groups after eight', () => {
    const fabric = group('FABRIC');
    expect(fabric?.options.some((option) => option.count === 0 && option.disabled)).toBe(true);
    const colour = group('COLOUR');
    expect(colour?.options.length).toBeGreaterThan(FOLD_AFTER);
    expect(colour?.options.filter((option) => option.folded && option.selected)).toEqual([]);
    expect(colour?.options.slice(0, FOLD_AFTER).every((option) => !option.folded)).toBe(true);
  });

  it('counts the folded values and unfolds (and opens) only the group "Show all" expanded', () => {
    const colour = group('COLOUR');
    const folded = colour?.options.filter((option) => option.folded).length ?? 0;
    expect(folded).toBeGreaterThan(0);
    expect(colour?.hiddenCount).toBe(folded);

    const expanded = facetGroups(facets, params, '/sofas', 'COLOUR');
    const unfolded = expanded.find((item) => item.key === 'COLOUR');
    expect(unfolded).toMatchObject({ open: true, hiddenCount: 0 });
    expect(unfolded?.options.some((option) => option.folded)).toBe(false);
    const others = expanded.filter((item) => item.key !== 'COLOUR');
    expect(others.map((item) => item.hiddenCount)).toEqual(
      groups.filter((item) => item.key !== 'COLOUR').map((item) => item.hiddenCount),
    );
  });

  it('places price bars by paise range, not by index', () => {
    const price = group('price')?.price;
    const raw = facets.find((facet) => facet.kind === 'PRICE');
    expect(price?.bars).toHaveLength(raw?.buckets?.length ?? 0);
    const span = (raw?.maxPaise ?? 0) - (raw?.minPaise ?? 0);
    const third = raw?.buckets?.[2];
    expect(price?.bars[2]?.left).toBeCloseTo(
      (((third?.fromPaise ?? 0) - (raw?.minPaise ?? 0)) / span) * 100,
      1,
    );
    expect(Math.max(...(price?.bars ?? []).map((bar) => bar.height))).toBe(100);
    expect(price?.selectedMin).toBe(2_000_000);
  });

  it('opens the first three groups and every group holding a selection', () => {
    expect(groups.slice(0, 3).every((item) => item.open)).toBe(true);
    expect(group('availability')?.open).toBe(true);
    expect(group('price')?.open).toBe(true);
  });

  it('labels the applied chips from the facets, each removing only itself', () => {
    const chips = appliedChips(groups, params, '/sofas', (paise) => `₹${paise / 100}`);
    expect(chips.map((chip) => chip.label)).toEqual(['Beige', 'In stock', 'From ₹20000']);
    expect(chips[2]?.href).toBe(`/sofas?attributeValueIds=${BEIGE}&inStockOnly=true`);
  });
});
