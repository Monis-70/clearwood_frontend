import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Wordmark } from './wordmark';

describe('Wordmark', () => {
  // 14C (F9): RULES §8 sets 12 px as the smallest text; the provisional wordmark's second line
  // was 9 px until the owner's logo arrives.
  it('draws the name after its first word at the type scale’s 12 px micro size, no smaller', () => {
    const { getByText } = render(<Wordmark name="ClearWood Furniture Co" />);
    const line = getByText('Furniture Co');
    const sizes = [...line.className.matchAll(/text-\[(\d+)px\]/g)].map((m) => Number(m[1]));
    expect(sizes.filter((size) => size < 12)).toEqual([]);
    expect(line.className).toContain('text-micro');
  });

  it('keeps the whole name as the link’s accessible name', () => {
    const { getByRole } = render(<Wordmark name="ClearWood Furniture Co" />);
    expect(getByRole('link', { name: 'ClearWood Furniture Co, home' })).toBeTruthy();
  });
});
