import { describe, expect, it } from 'vitest';

import { SIZES, sizesFor } from './sizes';

describe('sizes', () => {
  it('is the single source of every slot’s sizes attribute', () => {
    expect(sizesFor('card')).toBe(
      '(min-width: 1280px) 322px, (min-width: 1024px) 304px, (min-width: 768px) 244px, 46vw',
    );
    expect(sizesFor('hero')).toBe('100vw');
    for (const slot of Object.keys(SIZES) as Array<keyof typeof SIZES>) {
      expect(sizesFor(slot).length).toBeGreaterThan(0);
    }
  });

  it('never lets a card exceed the 322 px cap (D1)', () => {
    const widths = [...sizesFor('card').matchAll(/(\d+)px\)?\s*(\d+)px/g)].map((m) => Number(m[2]));
    expect(Math.max(...widths)).toBeLessThanOrEqual(322);
  });
});
