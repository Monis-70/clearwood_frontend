import type { Store } from './records';

/**
 * Store presentation helpers (Prompt 07, the stores page and STORE_LOCATOR). Pure.
 */

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
const DAY_NAME: Readonly<Record<string, string>> = {
  MON: 'Mon',
  TUE: 'Tue',
  WED: 'Wed',
  THU: 'Thu',
  FRI: 'Fri',
  SAT: 'Sat',
  SUN: 'Sun',
};

/** "10:00" → "10 am", "19:30" → "7:30 pm"; anything else as given. */
export function clockTime(value: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return value;
  const suffix = hours >= 12 ? 'pm' : 'am';
  const hour = hours % 12 || 12;
  return minutes ? `${hour}:${String(minutes).padStart(2, '0')} ${suffix}` : `${hour} ${suffix}`;
}

/**
 * The week in as few lines as it takes: consecutive days with the same hours share a line
 * ("Mon – Sat", "10 am – 7 pm"). Days the store did not list are left out.
 */
export function openingHoursLines(hours: Store['openingHours']): { days: string; time: string }[] {
  const lines: { first: string; last: string; time: string }[] = [];
  for (const day of DAYS) {
    const row = hours.find((entry) => entry.day === day);
    if (!row) continue;
    const time =
      row.closed || !row.opens || !row.closes
        ? 'Closed'
        : `${clockTime(row.opens)} – ${clockTime(row.closes)}`;
    const previous = lines[lines.length - 1];
    const adjacent =
      previous && DAYS.indexOf(previous.last as (typeof DAYS)[number]) === DAYS.indexOf(day) - 1;
    if (previous && adjacent && previous.time === time) previous.last = day;
    else lines.push({ first: day, last: day, time });
  }
  return lines.map(({ first, last, time }) => ({
    days: first === last ? (DAY_NAME[first] ?? first) : `${DAY_NAME[first]} – ${DAY_NAME[last]}`,
    time,
  }));
}

const EMAIL = /^[^\s@?<>"'/\\]+@[^\s@?<>"'/\\]+\.[a-z]{2,}$/i;

/** A `mailto:` link for a plain address, or null. */
export function mailtoHref(email: string | null | undefined): string | null {
  const address = email?.trim();
  return address && EMAIL.test(address) ? `mailto:${address}` : null;
}
