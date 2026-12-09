import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { PriceBar } from '@/lib/catalog/facets';

import { PriceGroup } from './listing';

const bars = (count: number): PriceBar[] =>
  Array.from({ length: count }, (_, index) => ({
    left: index * 20,
    width: 15,
    height: 40 + index * 10,
    count: index + 1,
  }));

const price = (count: number) => ({
  minPaise: 1_200_000,
  maxPaise: 8_500_000,
  selectedMin: null,
  selectedMax: null,
  bars: bars(count),
});

describe('PriceGroup (14C B4)', () => {
  it('draws no histogram from one or two buckets, which read as a broken bar, but keeps the fields', () => {
    const { container, getByLabelText } = render(<PriceGroup price={price(2)} />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(getByLabelText('Min (₹)')).toBeTruthy();
    expect(getByLabelText('Max (₹)')).toBeTruthy();
  });

  it('draws the histogram once the buckets describe a spread of prices', () => {
    const { container } = render(<PriceGroup price={price(5)} />);
    expect(container.querySelectorAll('[aria-hidden="true"] > span')).toHaveLength(5);
  });
});
