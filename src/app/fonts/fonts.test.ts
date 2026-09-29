import { readFileSync } from 'node:fs';
import path from 'node:path';

import fontverter from 'fontverter';
import * as hb from 'harfbuzzjs';
import { describe, expect, it } from 'vitest';

/**
 * The shipped font files (scripts/fonts/build.mjs, DECISIONS D17): ₹ coverage, the axes
 * DESIGN_LANGUAGE §1.2 needs, the text features, and the 160 KB budget (RULES §8).
 */
const DIR = import.meta.dirname;
const file = (name: string) => readFileSync(path.join(DIR, name));

async function faceOf(woff2: Buffer) {
  const sfnt: Buffer = await fontverter.convert(woff2, 'truetype');
  return new hb.Face(new hb.Blob(sfnt));
}

const rupeeCss = readFileSync(path.join(DIR, 'rupee.css'), 'utf8');
const rupeeFont = Buffer.from(/base64,([A-Za-z0-9+/=]+)\)/.exec(rupeeCss)?.[1] ?? '', 'base64');

const RUPEE = 0x20b9;
const KB = 1024;

describe('fonts', () => {
  it('renders ₹ from Inter itself: the inlined face covers exactly U+20B9', async () => {
    const face = await faceOf(rupeeFont);
    expect([...face.collectUnicodes()]).toEqual([RUPEE]);
    expect(face.getAxisInfos().wght).toMatchObject({ min: 400, max: 600 });
    expect(rupeeCss).toContain('unicode-range: U+20B9');
  });

  it('keeps Latin in the preloaded files and Latin Extended (with ₹) in the on-demand ones', async () => {
    for (const name of ['inter-latin.woff2', 'fraunces-latin.woff2']) {
      const unicodes = new Set((await faceOf(file(name))).collectUnicodes());
      for (const char of 'AZaz09&₹'.replace('₹', ''))
        expect(unicodes.has(char.codePointAt(0) ?? 0)).toBe(true);
      expect(unicodes.has(0x20ac)).toBe(true); // €, a latin-range sanity check
    }
    for (const name of ['inter-latin-ext.woff2', 'fraunces-latin-ext.woff2']) {
      const unicodes = new Set((await faceOf(file(name))).collectUnicodes());
      expect(unicodes.has(RUPEE)).toBe(true);
      expect(unicodes.has(0x0101)).toBe(true); // ā
      expect(unicodes.has(0x1e6d)).toBe(true); // ṭ
    }
  });

  it('ships only the axes the design uses', async () => {
    expect((await faceOf(file('inter-latin.woff2'))).getAxisInfos().wght).toMatchObject({
      min: 400,
      max: 600,
    });
    const fraunces = (await faceOf(file('fraunces-latin.woff2'))).getAxisInfos();
    expect(fraunces.wght).toMatchObject({ min: 400, max: 500 });
    expect(fraunces.opsz).toBeDefined(); // optical sizing stays automatic
    expect(fraunces.SOFT).toBeUndefined(); // pinned at 50
    expect(fraunces.WONK).toBeUndefined(); // pinned at 0
  });

  it('keeps every text feature of the source, including tnum for prices', async () => {
    const source = readFileSync(
      path.join(
        DIR,
        '../../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
      ),
    );
    const sourceTags = new Set((await faceOf(source)).getTableFeatureTags('GSUB'));
    const tags = new Set((await faceOf(file('inter-latin.woff2'))).getTableFeatureTags('GSUB'));
    expect(tags).toEqual(sourceTags);
    expect(tags.has('tnum')).toBe(true);
  });

  it('stays within the 160 KB font budget, even on a page that needs every file', () => {
    const typical =
      file('inter-latin.woff2').length + file('fraunces-latin.woff2').length + rupeeFont.length;
    const everything =
      typical + file('inter-latin-ext.woff2').length + file('fraunces-latin-ext.woff2').length;
    expect(typical / KB).toBeLessThan(100);
    expect(everything / KB).toBeLessThanOrEqual(160);
  });
});
