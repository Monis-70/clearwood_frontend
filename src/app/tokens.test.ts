import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { contrastRatio, normaliseHex } from '@/lib/color';

/**
 * DESIGN_LANGUAGE §14.1, recomputed with the WCAG 2.2 relative-luminance formula from the colours
 * actually shipped. 14C (lead decision L11): every colour lives in one file per direction; the app
 * imports A (globals.css), and B and C are previews with the same properties, so choosing one stays
 * a change to a token file. Fails if a shipped pair drops below its documented ratio or its
 * minimum, if B or C break a minimum, or if the three files stop defining the same properties.
 */
const read = (file: string) => readFileSync(path.join(import.meta.dirname, file), 'utf8');

function tokensOf(css: string) {
  return new Map(
    [...css.matchAll(/--cw-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
      `--cw-${m[1]}`,
      m[2]?.toLowerCase() ?? '',
    ]),
  );
}

const globals = read('globals.css');
const DIRECTIONS = {
  A: tokensOf(read('../styles/directions/a.css')),
  B: tokensOf(read('../styles/directions/b.css')),
  C: tokensOf(read('../styles/directions/c.css')),
};

function contrast(direction: keyof typeof DIRECTIONS, fg: string, bg: string) {
  const hex = (value: string) => {
    const resolved = value.startsWith('#') ? normaliseHex(value) : DIRECTIONS[direction].get(value);
    if (!resolved) throw new Error(`Unknown token ${value} in ${direction}`);
    return resolved;
  };
  return contrastRatio(hex(fg), hex(bg));
}

// [foreground, background, A's documented ratio, required minimum]: every pair the UI draws.
const PAIRS: Array<[string, string, number, number]> = [
  ['--cw-ink', '--cw-ivory', 16.18, 4.5],
  ['--cw-ink', '--cw-cream', 14.72, 4.5],
  ['--cw-ink', '--cw-oat', 13.6, 4.5],
  ['--cw-ink', '--cw-porcelain', 17.02, 4.5],
  ['--cw-ink-soft', '--cw-ivory', 5.71, 4.5],
  ['--cw-ink-soft', '--cw-cream', 5.2, 4.5],
  ['--cw-ink-soft', '--cw-oat', 4.8, 4.5],
  ['--cw-ink-soft', '--cw-porcelain', 6.01, 4.5],
  ['--cw-clay-dark', '--cw-ivory', 6.18, 4.5],
  ['--cw-clay-dark', '--cw-cream', 5.62, 4.5],
  ['--cw-clay-dark', '--cw-porcelain', 6.5, 4.5],
  ['--cw-clay-deep', '--cw-ivory', 7.66, 4.5],
  ['--cw-clay-deep', '--cw-cream', 6.97, 4.5],
  ['--cw-on-action', '--cw-clay-dark', 6.6, 4.5],
  ['--cw-on-action', '--cw-clay-deep', 8.19, 4.5],
  ['#ffffff', '--cw-ink', 17.29, 4.5],
  ['--cw-cream', '--cw-ink', 14.72, 4.5],
  ['--cw-ivory', '--cw-ink', 16.18, 4.5],
  ['--cw-walnut', '--cw-ivory', 5.45, 4.5],
  ['--cw-walnut', '--cw-cream', 4.96, 4.5],
  // The store card's "Flagship showroom" eyebrow sits on the panel.
  ['--cw-walnut', '--cw-oat', 4.58, 4.5],
  ['--cw-success', '--cw-ivory', 6.39, 4.5],
  ['--cw-warning', '--cw-ivory', 5.92, 4.5],
  ['--cw-danger', '--cw-ivory', 5.49, 4.5],
  ['--cw-danger', '--cw-porcelain', 5.77, 4.5],
  ['--cw-info', '--cw-ivory', 6.81, 4.5],
  ['--cw-clay', '--cw-ivory', 4.17, 3],
  ['--cw-clay', '--cw-cream', 3.8, 3],
  // The product gallery draws its focus ring inside the panel-coloured frame.
  ['--cw-clay', '--cw-oat', 3.51, 3],
  ['--cw-clay', '--cw-porcelain', 4.39, 3],
  ['--cw-input', '--cw-porcelain', 3.6, 3],
  ['--cw-input', '--cw-ivory', 3.42, 3],
  ['--cw-ink', '--cw-sand', 12.5, 3],
  ['--cw-sage', '--cw-ivory', 3.33, 3],
  ['--cw-on-espresso', '--cw-espresso', 13.79, 4.5],
  ['--cw-on-espresso-muted', '--cw-espresso', 8.76, 4.5],
  ['--cw-focus-on-espresso', '--cw-espresso', 7.24, 3],
];

describe('design tokens', () => {
  it('keeps every colour in a direction file: globals.css imports A and defines none', () => {
    expect(globals).toContain("@import '../styles/directions/a.css';");
    expect([...tokensOf(globals).keys()]).toEqual([]);
  });

  it('defines the same 22 properties in A, B and C (17 hues, the on-action white, the dark band)', () => {
    const names = [...DIRECTIONS.A.keys()].sort();
    expect(names).toHaveLength(22);
    expect([...DIRECTIONS.B.keys()].sort()).toEqual(names);
    expect([...DIRECTIONS.C.keys()].sort()).toEqual(names);
  });

  it.each(PAIRS)('A: %s on %s holds %f:1 (min %f)', (fg, bg, documented, required) => {
    const ratio = contrast('A', fg, bg);
    expect(ratio).toBeGreaterThanOrEqual(documented - 0.005);
    expect(ratio).toBeGreaterThanOrEqual(required);
  });

  it.each(
    (['B', 'C'] as const).flatMap((direction) =>
      PAIRS.map(([fg, bg, , required]) => [direction, fg, bg, required] as const),
    ),
  )('%s: %s on %s reaches %f:1', (direction, fg, bg, required) => {
    expect(contrast(direction, fg, bg)).toBeGreaterThanOrEqual(required);
  });
});
