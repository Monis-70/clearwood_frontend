/**
 * COUNTDOWN_DEAL arithmetic (Prompt 07, lead decision 3). The deadline is the block's `endsAt`;
 * "now" is the API's clock, learnt from the `Date` header of one API response and carried forward
 * with the page's monotonic clock, so a phone set to the wrong day or time zone still counts
 * correctly. Pure, so it is unit-tested.
 */

export interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** The deadline has passed. */
  done: boolean;
}

export function remaining(endsAt: number, now: number): Remaining {
  const left = Math.max(0, Math.floor((endsAt - now) / 1000));
  return {
    days: Math.floor(left / 86_400),
    hours: Math.floor((left % 86_400) / 3_600),
    minutes: Math.floor((left % 3_600) / 60),
    seconds: left % 60,
    done: left === 0,
  };
}

/**
 * The API clock in the page's monotonic time base: the `Date` header (whole seconds) read at the
 * midpoint of the request. `performance.now()`-based, so the device's wall clock never enters it.
 * Returns null for a missing or unparseable header.
 */
export function apiClock(
  dateHeader: string | null,
  sentAt: number,
  receivedAt: number,
): ((monotonicNow: number) => number) | null {
  const serverTime = dateHeader ? Date.parse(dateHeader) : Number.NaN;
  if (!Number.isFinite(serverTime)) return null;
  const midpoint = (sentAt + receivedAt) / 2;
  return (monotonicNow) => serverTime + (monotonicNow - midpoint);
}

/** "30 Dec 2035, 5:30 am": the deadline in the shop's time zone, for the server and no-JS readers. */
export function deadlineText(endsAt: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(endsAt);
}
