'use server';

import { redirect } from 'next/navigation';

import { currentSession } from '@/lib/api/personal';
import { trackOrder } from '@/lib/data/checkout';
import { TRACK_ORDER_PATH } from '@/lib/urls';

import { keepResult } from './track-results';
import { toTrackView } from './track-view';
import { trackInput } from './track-words';

/**
 * Prompt 11 decision 7 (D61): `/track-order` without JavaScript. The form posts here (React's
 * progressive enhancement); the server asks `POST /orders/track` with the shopper's address chain
 * (`X-Forwarded-For`, BC-5) and no cookie, then answers with a 303 to the page: a random id for
 * the answer's words, or a closed problem code. The number and the contact live only in this
 * request: never a URL, a cookie, storage or a log.
 */
export async function trackAction(form: FormData): Promise<void> {
  const input = trackInput(form.get('orderNumber'), form.get('contact'));
  if ('invalid' in input) redirect(`${TRACK_ORDER_PATH}?problem=${input.invalid}`);
  const read = await trackOrder(await currentSession(), input);
  if (read.status !== 'ok') redirect(`${TRACK_ORDER_PATH}?problem=${read.status}`);
  redirect(`${TRACK_ORDER_PATH}?result=${keepResult(toTrackView(read.data))}`);
}
