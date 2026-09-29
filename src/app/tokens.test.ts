import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { contrastRatio, normaliseHex } from '@/lib/color';

/**
 * DESIGN_LANGUAGE §14.1, recomputed from the tokens actually shipped in globals.css with the
 * WCAG 2.2 relative-luminance formula. Fails if any pair drops below its documented ratio or its
 * required minimum.
 */
const css = readFileSync(path.join(import.meta.dirname, 'globals.css'), 'utf8');
const tokens = new Map(
  [...css.matchAll(/--cw-([a-z-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
    `--cw-${m[1]}`,
    m[2]?.toLowerCase() ?? '',
  ]),
);

function hex(value: string): string {
  const resolved = value.startsWith('#') ? normaliseHex(value) : tokens.get(value);
  if (!resolved) throw new Error(`Unknown token ${value}`);
  return resolved;
}

const contrast = (a: string, b: string) => contrastRatio(hex(a), hex(b));

// [foreground, background, documented ratio, required minimum]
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
  ['#ffffff', '--cw-clay-dark', 6.6, 4.5],
  ['#ffffff', '--cw-clay-deep', 8.19, 4.5],
  ['#ffffff', '--cw-ink', 17.29, 4.5],
  ['--cw-cream', '--cw-ink', 14.72, 4.5],
  ['--cw-ivory', '--cw-ink', 16.18, 4.5],
  ['--cw-walnut', '--cw-ivory', 5.45, 4.5],
  ['--cw-walnut', '--cw-cream', 4.96, 4.5],
  ['--cw-success', '--cw-ivory', 6.39, 4.5],
  ['--cw-warning', '--cw-ivory', 5.92, 4.5],
  ['--cw-danger', '--cw-ivory', 5.49, 4.5],
  ['--cw-danger', '--cw-porcelain', 5.77, 4.5],
  ['--cw-info', '--cw-ivory', 6.81, 4.5],
  ['--cw-clay', '--cw-ivory', 4.17, 3],
  ['--cw-clay', '--cw-cream', 3.8, 3],
  ['--cw-clay', '--cw-oat', 3.51, 3],
  ['--cw-clay', '--cw-porcelain', 4.39, 3],
  ['--cw-input', '--cw-porcelain', 3.6, 3],
  ['--cw-input', '--cw-ivory', 3.42, 3],
  ['--cw-ink', '--cw-sand', 12.5, 3],
  ['--cw-sage', '--cw-ivory', 3.33, 3],
];

describe('design tokens', () => {
  it('ships every §1.1 colour token (17 hues + the on-action white)', () => {
    expect(tokens.size).toBe(18);
  });

  it.each(PAIRS)('%s on %s holds %f:1 (min %f)', (fg, bg, documented, required) => {
    const ratio = contrast(fg, bg);
    expect(ratio).toBeGreaterThanOrEqual(documented - 0.005);
    expect(ratio).toBeGreaterThanOrEqual(required);
  });
});
