import { apiClock } from '@/lib/cms/countdown';

import { fillPath } from './endpoint';
import { systemRoutes } from './endpoints';
import { API_PREFIX } from './prefix';

/**
 * The API's clock in the page's monotonic time (Prompt 07, lead decision 3: countdowns never
 * trust the device clock): one same-origin `GET /version` without the browser cache, read from its
 * `Date` header. Null when the API cannot be reached or sends no usable date.
 */
export async function readApiClock(): Promise<((monotonicNow: number) => number) | null> {
  const sentAt = performance.now();
  try {
    const response = await fetch(`${API_PREFIX}${fillPath(systemRoutes.version.path, undefined)}`, {
      cache: 'no-store',
    });
    return apiClock(response.headers.get('date'), sentAt, performance.now());
  } catch {
    return null;
  }
}
