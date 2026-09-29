import localFont from 'next/font/local';

/**
 * The storefront's two families (DESIGN_LANGUAGE §1.2, DECISIONS D17), built by
 * scripts/fonts/build.mjs from the @fontsource-variable files. Only the two latin files are
 * preloaded; the Latin Extended files download only on a page that uses those characters, and the
 * ₹ comes from `rupee.css` (Inter's glyph, inlined). next/font needs literal options, so the
 * unicode ranges are written out here (they match src/app/fonts/ranges.json).
 */
export const interLatin = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '400 600',
  style: 'normal',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Arial',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    },
  ],
});

export const interExtended = localFont({
  src: './fonts/inter-latin-ext.woff2',
  weight: '400 600',
  style: 'normal',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-024F,U+1E00-1EFF,U+20A0-20C0' }],
});

export const frauncesLatin = localFont({
  src: './fonts/fraunces-latin.woff2',
  weight: '400 500',
  style: 'normal',
  display: 'swap',
  preload: true,
  adjustFontFallback: 'Times New Roman',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
    },
  ],
});

export const frauncesExtended = localFont({
  src: './fonts/fraunces-latin-ext.woff2',
  weight: '400 500',
  style: 'normal',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-024F,U+1E00-1EFF,U+20A0-20C0' }],
});

const RUPEE = "'CW Rupee'";
const families = (font: { style: { fontFamily: string } }) =>
  font.style.fontFamily.split(',').map((name) => name.trim());

/**
 * The font stacks, per glyph: the latin face, then Inter's inlined ₹, then the Latin Extended
 * face, then the metric-adjusted fallback (so a swap costs no layout shift).
 */
export function fontStacks(): Record<'--font-inter' | '--font-fraunces', string> {
  const [inter, interFallback = 'Arial'] = families(interLatin);
  const [fraunces, frauncesFallback = "'Times New Roman'"] = families(frauncesLatin);
  const [interExt] = families(interExtended);
  const [frauncesExt] = families(frauncesExtended);
  return {
    '--font-inter': [inter, RUPEE, interExt, interFallback].join(', '),
    '--font-fraunces': [fraunces, RUPEE, frauncesExt, frauncesFallback].join(', '),
  };
}
