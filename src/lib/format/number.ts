/**
 * Number formatting with the fixed `en-IN` locale, with no other imports, so client islands can
 * use it without pulling the vendored money module (and every shared constant) into the bundle.
 */
export const LOCALE = 'en-IN';

const number = new Intl.NumberFormat(LOCALE);

export function formatNumber(value: number): string {
  return number.format(value);
}

const pluralRules = new Intl.PluralRules(LOCALE);

/** "1 product", "1,240 products". */
export function plural(count: number, forms: { one: string; other: string }): string {
  const word = pluralRules.select(count) === 'one' ? forms.one : forms.other;
  return `${formatNumber(count)} ${word}`;
}

const rupees = (fractionDigits: number) =>
  new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: 'INR',
    currencyDisplay: 'symbol',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
const whole = rupees(0);
const fractional = rupees(2);

/**
 * Integer paise → rupees with the symbol and Indian grouping, paise only when there are any:
 * exactly the vendored `formatINR`'s output (a test pins the two together), for client islands.
 * Formatting only; it never computes money.
 */
export function formatPaise(paise: number): string {
  return (paise % 100 === 0 ? whole : fractional)
    .format(paise / 100)
    .replace(/\u00A0/g, '')
    .replace('INR', '\u20B9');
}
