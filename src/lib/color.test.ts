import { describe, expect, it } from 'vitest';

import { contrastRatio, normaliseHex } from './color';

describe('color', () => {
  it('normalises hex colours and rejects anything else', () => {
    expect(normaliseHex('#ABC')).toBe('#aabbcc');
    expect(normaliseHex(' #1F2937 ')).toBe('#1f2937');
    expect(normaliseHex('red')).toBeNull();
    expect(normaliseHex('#12345')).toBeNull();
    expect(normaliseHex(null)).toBeNull();
  });

  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#1f2937')).toBeCloseTo(14.68, 1);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
    expect(contrastRatio('nope', '#ffffff')).toBe(1);
  });
});
