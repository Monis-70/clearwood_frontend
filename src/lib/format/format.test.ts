import { describe, expect, it } from 'vitest';

import {
  formatDate,
  formatDateTime,
  formatDimensions,
  formatINR,
  formatLength,
  formatNumber,
  formatWeight,
  plural,
} from './index';
import { formatPaise } from './number';

describe('money', () => {
  it('formats integer paise the Indian way', () => {
    expect(formatINR(12345600)).toBe('₹1,23,456');
    expect(formatINR(1999950)).toBe('₹19,999.50');
    expect(formatINR(0)).toBe('₹0');
  });
});

describe('numbers and lengths', () => {
  it('groups numbers the Indian way', () => {
    expect(formatNumber(1234567)).toBe('12,34,567');
  });

  it('converts millimetres to centimetres and inches', () => {
    expect(formatLength(1800, 'cm')).toBe('180 cm');
    expect(formatLength(455, 'cm')).toBe('45.5 cm');
    expect(formatLength(1800, 'in')).toBe('70.9 in');
  });

  it('writes dimensions, skipping missing sides', () => {
    expect(formatDimensions({ lengthMm: 1800, widthMm: 900, heightMm: 750 }, 'cm')).toBe(
      'L 180 × W 90 × H 75 cm',
    );
    expect(formatDimensions({ lengthMm: 1800, widthMm: null, heightMm: 0 }, 'in')).toBe(
      'L 70.9 in',
    );
    expect(formatDimensions({ lengthMm: null, widthMm: null, heightMm: null }, 'cm')).toBeNull();
  });
});

describe('dates', () => {
  it('always renders in IST, whatever the machine time zone', () => {
    // 20:00 UTC is 01:30 the next day in India.
    expect(formatDate('2026-10-04T20:00:00Z')).toBe('5 October 2026');
    expect(formatDate(new Date('2026-10-04T20:00:00Z'), 'short')).toBe('5 Oct 2026');
    expect(formatDateTime('2026-10-04T20:00:00Z')).toMatch(/^5 Oct 2026, 1:30\s?am$/i);
  });
});

describe('plural', () => {
  it('chooses the form and groups the count', () => {
    expect(plural(1, { one: 'product', other: 'products' })).toBe('1 product');
    expect(plural(0, { one: 'product', other: 'products' })).toBe('0 products');
    expect(plural(1240, { one: 'product', other: 'products' })).toBe('1,240 products');
  });
});

describe('formatPaise, the formatter of client islands', () => {
  it('prints exactly what the vendored formatINR prints', () => {
    for (const paise of [0, 5, 100, 99_99, 3_299_900, 3_299_905, 1_23_45_67_800, -150]) {
      expect(formatPaise(paise), String(paise)).toBe(formatINR(paise));
    }
  });

  it('weights in kilograms from a kilo, grams below', () => {
    expect(formatWeight(25_000)).toBe('25 kg');
    expect(formatWeight(1_250)).toBe('1.3 kg');
    expect(formatWeight(800)).toBe('800 g');
  });
});
