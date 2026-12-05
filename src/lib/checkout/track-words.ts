import { orderNumberOf, tenDigitMobile } from './model';

/**
 * Prompt 11 decision 7 (D61): `/track-order`'s states and words, small enough for its island.
 * Closed codes only; nothing the shopper typed is ever kept here, in a URL or in storage.
 */

/** One tracked order in words: what the API's `OrderTrackingDto` says, nothing more. */
export interface TrackView {
  orderNumber: string;
  status: string;
  placed: string | null;
  eta: string | null;
  pieces: string;
  total: string;
  city: string | null;
  steps: Array<{ key: string; status: string; at: string | null }>;
}

export type TrackState =
  | { kind: 'idle' }
  | { kind: 'found'; view: TrackView }
  | { kind: 'missing' | 'limited' | 'failed' | 'expired' }
  | { kind: 'invalid'; field: 'orderNumber' | 'contact' };

export const TRACK_WORDS = {
  missing:
    'We couldn’t find an order with that number and contact. Please check both and try again.',
  limited: 'That was a lot of tries in a minute. Please wait a moment and try again.',
  failed: 'We couldn’t look that up just now. Please try again in a moment.',
  expired: 'That answer is no longer here. Please look your order up again.',
  orderNumber: 'Please enter the order number from your confirmation, like CW/2026-27/000123.',
  contact: 'Please enter the email address or the 10-digit mobile number you ordered with.',
} as const;

export function trackMessage(state: TrackState): string | null {
  if (state.kind === 'invalid') return TRACK_WORDS[state.field];
  if (state.kind === 'idle' || state.kind === 'found') return null;
  return TRACK_WORDS[state.kind];
}

/** The page's closed codes after the no-JavaScript action's 303 (D61). */
export function trackStateOf(problem: unknown, view: TrackView | null, asked: boolean): TrackState {
  if (view) return { kind: 'found', view };
  if (problem === 'orderNumber' || problem === 'contact')
    return { kind: 'invalid', field: problem };
  if (problem === 'missing' || problem === 'limited' || problem === 'failed') {
    return { kind: problem };
  }
  return asked ? { kind: 'expired' } : { kind: 'idle' };
}

export interface TrackInput {
  orderNumber: string;
  email?: string;
  phone?: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The number and one contact: an email, or a mobile sent as ten digits (F11 compares exactly). */
export function trackInput(
  orderNumber: unknown,
  contact: unknown,
): TrackInput | { invalid: 'orderNumber' | 'contact' } {
  const number = orderNumberOf(orderNumber);
  if (!number) return { invalid: 'orderNumber' };
  const typed = typeof contact === 'string' ? contact.trim() : '';
  if (typed.includes('@')) {
    const email = typed.toLowerCase();
    return email.length <= 255 && EMAIL.test(email)
      ? { orderNumber: number, email }
      : { invalid: 'contact' };
  }
  const phone = tenDigitMobile(typed);
  return phone ? { orderNumber: number, phone } : { invalid: 'contact' };
}
