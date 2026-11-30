const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/** `#abc` / `#aabbcc` → `#aabbcc`, or null for anything that is not a plain hex colour. */
export function normaliseHex(value: string | null | undefined): string | null {
  if (!value || !HEX.test(value.trim())) return null;
  const hex = value.trim().toLowerCase();
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.2 contrast ratio of two hex colours (1–21), or 1 when either is not a hex colour. */
export function contrastRatio(a: string | null | undefined, b: string | null | undefined): number {
  const first = normaliseHex(a);
  const second = normaliseHex(b);
  if (!first || !second) return 1;
  const [light = 0, dark = 0] = [luminance(first), luminance(second)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Admin-chosen colours are honoured only when text on them stays readable (§5.1, §5.13). */
export const AA_TEXT = 4.5;

/**
 * An admin record's background and text colours, normalised, when the pair reaches AA (4.5:1);
 * otherwise null and the slot keeps its own tokens. One rule for the announcement bar and banners.
 */
export function readableColours(
  background: string | null | undefined,
  text: string | null | undefined,
): { background: string; text: string } | null {
  const bg = normaliseHex(background);
  const fg = normaliseHex(text);
  return bg !== null && fg !== null && contrastRatio(fg, bg) >= AA_TEXT
    ? { background: bg, text: fg }
    : null;
}

const INK = '#1e1a16';
const IVORY = '#faf7f2';
const WHITE = '#ffffff';
const BLACK = '#000000';

/** `top` at `alpha` over `bottom`, as a hex colour. */
function over(top: string, alpha: number, bottom: string): string {
  const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) => Math.round(channel(top, at) * alpha + channel(bottom, at) * (1 - alpha)))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * DESIGN_LANGUAGE §6.3, the hero scrim rule: light text sits on an ink scrim and dark text on an
 * ivory one, both at 0.62 where the text is. The admin's `textHex` is honoured only when it keeps
 * 4.5:1 over the WORST photograph under that scrim (pure white under ink, pure black under
 * ivory); otherwise white (ink scrim) or ink (ivory scrim) is used. No colour: white on ink.
 */
export function heroText(textHex: string | null | undefined): {
  scrim: 'ink' | 'ivory';
  text: string;
} {
  const given = normaliseHex(textHex);
  if (!given) return { scrim: 'ink', text: WHITE };
  const light = contrastRatio(given, INK) >= contrastRatio(given, WHITE);
  const worst = light ? over(INK, 0.62, WHITE) : over(IVORY, 0.62, BLACK);
  return contrastRatio(given, worst) >= AA_TEXT
    ? { scrim: light ? 'ink' : 'ivory', text: given }
    : { scrim: light ? 'ink' : 'ivory', text: light ? WHITE : INK };
}
