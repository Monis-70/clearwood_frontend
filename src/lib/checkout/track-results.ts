import 'server-only';

import { randomBytes } from 'node:crypto';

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
