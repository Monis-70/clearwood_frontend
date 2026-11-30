import { formatINR } from '@shared/money';

/**
 * Display formatting with a fixed `en-IN` locale and the IST time zone, so the server and the
 * browser always produce the same text (no hydration differences).
 */
export const LOCALE = 'en-IN';
export const TIME_ZONE = 'Asia/Kolkata';

/** Integer paise → Indian-grouped rupees with the symbol (the vendored formatter). */
export { formatINR };

const number = new Intl.NumberFormat(LOCALE);
const oneDecimal = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

export function formatNumber(value: number): string {
  return number.format(value);
}

export type LengthUnit = 'cm' | 'in';
const MM_PER_INCH = 25.4;
const lengthIn = (mm: number, unit: LengthUnit) => (unit === 'cm' ? mm / 10 : mm / MM_PER_INCH);

/** Millimetres (the API's unit) → "45.5 cm" or "17.9 in". */
export function formatLength(mm: number, unit: LengthUnit): string {
  return `${oneDecimal.format(lengthIn(mm, unit))} ${unit}`;
}

export interface Dimensions {
  lengthMm: number | null;
  widthMm: number | null;
  heightMm: number | null;
}

/** "L 180 × W 90 × H 75 cm"; missing sides are left out, and nothing at all gives null. */
export function formatDimensions(dimensions: Dimensions, unit: LengthUnit): string | null {
  const sides: Array<[string, number | null]> = [
    ['L', dimensions.lengthMm],
    ['W', dimensions.widthMm],
    ['H', dimensions.heightMm],
  ];
  const parts = sides
    .filter((side): side is [string, number] => typeof side[1] === 'number' && side[1] > 0)
    .map(([label, mm]) => `${label} ${oneDecimal.format(lengthIn(mm, unit))}`);
  return parts.length > 0 ? `${parts.join(' × ')} ${unit}` : null;
}

const dateLong = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});
const dateShort = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});
const dateTime = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const toDate = (value: string | Date) => (value instanceof Date ? value : new Date(value));

/** "5 October 2026" (long) or "5 Oct 2026" (short), in IST. */
export function formatDate(value: string | Date, style: 'long' | 'short' = 'long'): string {
  return (style === 'long' ? dateLong : dateShort).format(toDate(value));
}

/** "5 Oct 2026, 3:04 pm" in IST. */
export function formatDateTime(value: string | Date): string {
  return dateTime.format(toDate(value));
}

const pluralRules = new Intl.PluralRules(LOCALE);

/** "1 product", "1,240 products". */
export function plural(count: number, forms: { one: string; other: string }): string {
  const word = pluralRules.select(count) === 'one' ? forms.one : forms.other;
  return `${formatNumber(count)} ${word}`;
}

/** Grams (the API's unit) → "25 kg" or "800 g". */
export function formatWeight(grams: number): string {
  return grams >= 1000 ? `${oneDecimal.format(grams / 1000)} kg` : `${formatNumber(grams)} g`;
}

/**
 * Plain text from an admin textarea (F2) → paragraphs, split on blank lines. Never HTML: the
 * caller renders each paragraph as text.
 */
export function paragraphs(text: string | null | undefined): string[] {
  return (text ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
