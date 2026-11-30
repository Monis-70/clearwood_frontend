import 'server-only';

import { cacheLife } from 'next/cache';

/**
 * The server's clock for a render (Prompt 07: a COUNTDOWN_DEAL whose `endsAt` has passed renders
 * nothing). Cached for a minute, so a prerendered page can read it and the page re-renders at least
 * that often while it shows a deal; the browser counts against the API's own clock.
 */
export async function renderClock(): Promise<number> {
  'use cache';
  cacheLife({ stale: 60, revalidate: 60, expire: 3_600 });
  return Date.now();
}
