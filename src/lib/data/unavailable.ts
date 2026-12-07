import 'server-only';

import { isApiError } from '@/lib/api/errors';
import { devWarn } from '@/lib/log';

/** 14A Q6 (D88): what a page's own read gives when the API could not answer it. */
export const UNAVAILABLE = Symbol('unavailable');
export type Unavailable = typeof UNAVAILABLE;

/**
 * A page's own read: its value, or `UNAVAILABLE` when the API failed, which the page says where
 * the content goes (`LoadProblem`, `PageUnavailable`) instead of throwing: a thrown error only
 * shows Next's error document, blank without JavaScript. A bug (anything but an `ApiError`)
 * still throws.
 */
export async function orUnavailable<T>(read: Promise<T>, what: string): Promise<T | Unavailable> {
  try {
    return await read;
  } catch (error) {
    if (!isApiError(error)) throw error;
    devWarn(`${what} could not be loaded (${error.status} ${error.code}); the page says so.`);
    return UNAVAILABLE;
  }
}
