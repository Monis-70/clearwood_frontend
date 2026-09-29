import 'server-only';

import { API_PREFIX, parseServerEnv } from './config/env';

/**
 * The storefront's only configuration. Parsed once when the server starts: a missing or unsafe
 * value stops the process with a message instead of surfacing later as a broken page.
 */
export const config = (() => {
  const env = parseServerEnv(process.env);
  return {
    env: env.NODE_ENV,
    apiOrigin: env.CLEARWOOD_API_ORIGIN,
    apiBaseUrl: `${env.CLEARWOOD_API_ORIGIN}${API_PREFIX}`,
    mediaOrigins: env.CLEARWOOD_MEDIA_ORIGINS,
    siteUrl: env.NEXT_PUBLIC_SITE_URL,
    revalidateSecret: env.CLEARWOOD_REVALIDATE_SECRET ?? null,
    internalToken: env.CLEARWOOD_INTERNAL_TOKEN ?? null,
    /** `/_cw/*` diagnostics: always in development, in a production build only when asked for. */
    previewTools: env.NODE_ENV !== 'production' || env.CLEARWOOD_PREVIEW_TOOLS,
  } as const;
})();

export type StorefrontConfig = typeof config;
