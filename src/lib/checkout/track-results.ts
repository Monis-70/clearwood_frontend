import 'server-only';

import { randomBytes } from 'node:crypto';

import type { ShipmentView } from './shipment-words';
import type { TrackView } from './track-words';

/**
 * Prompt 11 decision 7 (D61): tracking without JavaScript is a server action that answers with a
 * 303 (PRG). Next 16 resumes a Cache Components page without the action's form state, so the
 * answer can't ride in `useActionState`; it is kept here, in this one process (DEPLOY.md:
 * `instances: 1`), for two minutes under a random id the address carries. Only the answer's
 * words are kept: never the email, the phone or anything else typed.
 */
const KEEP_MS = 2 * 60_000;
const MOST = 500;
const results = new Map<string, { view: TrackView; until: number }>();
export const RESULT_ID = /^[A-Za-z0-9_-]{22}$/;

export function keepResult(view: TrackView, now = Date.now()): string {
  for (const [id, entry] of results) {
    if (entry.until <= now || results.size >= MOST) results.delete(id);
    else break;
  }
  const id = randomBytes(16).toString('base64url');
  results.set(id, { view, until: now + KEEP_MS });
  return id;
}

export function resultFor(id: unknown, now = Date.now()): TrackView | null {
  if (typeof id !== 'string' || !RESULT_ID.test(id)) return null;
  const entry = results.get(id);
  return entry && entry.until > now ? entry.view : null;
}

/**
 * 13A (D80): the same store keeps a found shipment's words for two minutes by its tracking number
 * (the AWB page is a GET, so it needs no id). A reload, the back button or the same link twice
 * costs the shopper none of their budget (BC-32) and the API no second call. The answer is the
 * public one, the same for anyone who has the number; a miss, a refusal or a failure is never kept.
 */
const shipments = new Map<string, { view: ShipmentView; until: number }>();

export function keepShipment(awb: string, view: ShipmentView, now = Date.now()): void {
  for (const [key, entry] of shipments) {
    if (entry.until <= now || shipments.size >= MOST) shipments.delete(key);
    else break;
  }
  shipments.delete(awb);
  shipments.set(awb, { view, until: now + KEEP_MS });
}

export function shipmentFor(awb: string, now = Date.now()): ShipmentView | null {
  const entry = shipments.get(awb);
  return entry && entry.until > now ? entry.view : null;
}
