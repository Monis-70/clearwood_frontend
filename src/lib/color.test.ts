import { describe, expect, it } from 'vitest';

import { contrastRatio, heroText, normaliseHex } from './color';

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

  it("honours a hero slide's text colour only where it survives the worst photograph", () => {
    expect(heroText(null)).toEqual({ scrim: 'ink', text: '#ffffff' });
    expect(heroText('#FFF8E7')).toEqual({ scrim: 'ink', text: '#fff8e7' });
    expect(heroText('#2b2118')).toEqual({ scrim: 'ivory', text: '#2b2118' });
    // A mid grey fails on both scrims: the safe colour of its side replaces it.
    expect(heroText('#9a9a9a')).toEqual({ scrim: 'ink', text: '#ffffff' });
    expect(heroText('#5a5a5a')).toEqual({ scrim: 'ivory', text: '#1e1a16' });
  });
});
