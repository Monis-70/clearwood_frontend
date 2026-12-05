import { browserRequest } from '@/lib/api/browser';
import { checkoutRoutes } from '@/lib/api/endpoints';

import { isTracking, toTrackView } from './track-view';
import type { TrackInput, TrackState } from './track-words';

/**
 * Prompt 11 decision 7 (D61): `/track-order` with JavaScript (a lazy chunk). The browser asks
 * `/api/v1/orders/track` itself, so the API's per-IP limit counts this shopper, not the
 * storefront. The contact goes only in the request body.
 */
export async function trackInBrowser(input: TrackInput): Promise<TrackState> {
  try {
    const { data } = await browserRequest<unknown>(checkoutRoutes.track, { body: input });
    return isTracking(data) ? { kind: 'found', view: toTrackView(data) } : { kind: 'failed' };
  } catch (error) {
    const status = (error as { status?: number })?.status;
    if (status === 400 || status === 404 || status === 422) return { kind: 'missing' };
    if (status === 429) return { kind: 'limited' };
    return { kind: 'failed' };
  }
}
