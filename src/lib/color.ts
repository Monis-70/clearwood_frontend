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
