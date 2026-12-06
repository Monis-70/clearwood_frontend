import type { NextConfig } from 'next';

import { parseServerEnv } from './src/lib/config/env';
import { securityHeaders } from './src/lib/security/headers';

/**
 * The browser always calls the same-origin, relative /api/v1. In development (and the local
 * production preview) these rewrites forward it to CLEARWOOD_API_ORIGIN; in production nginx
 * answers /api first (Option A), so the rewrite is a fallback, or the proxy itself (Option B).
 */
const env = parseServerEnv(process.env);
const api = env.CLEARWOOD_API_ORIGIN;
const production = env.NODE_ENV === 'production';

const nextConfig: NextConfig = {
  // Only the fake-API e2e build sets this (.next-e2e), so it never replaces the real build.
  distDir: process.env.CLEARWOOD_DIST_DIR || '.next',
  reactStrictMode: true,
  poweredByHeader: false,
  output: 'standalone',
  // Spike A10(a): 'use cache' + cacheLife/cacheTag per endpoint (DECISIONS D12).
  cacheComponents: true,
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  // Unmatched URLs render app/global-not-found.tsx on the server with a 404 (DECISIONS D21).
  experimental: { globalNotFound: true },
  async rewrites() {
    // BC-5 (backend `bf6e12c`): the API lets a render past its per-IP limit only for this
    // server's own calls, which carry `x-cw-internal` over loopback. A request that brings the
    // header from outside is never forwarded (nginx strips it in production as well).
    const fromOutside = [{ type: 'header' as const, key: 'x-cw-internal' }];
    return [
      { source: '/api/:path*', destination: `${api}/api/:path*`, missing: fromOutside },
      { source: '/robots.txt', destination: `${api}/robots.txt`, missing: fromOutside },
      { source: '/sitemap.xml', destination: `${api}/sitemap.xml`, missing: fromOutside },
      {
        source: '/sitemap-:section.xml',
        destination: `${api}/sitemap-:section.xml`,
        missing: fromOutside,
      },
      { source: '/health', destination: `${api}/health`, missing: fromOutside },
      { source: '/ready', destination: `${api}/ready`, missing: fromOutside },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({ production, mediaOrigins: env.CLEARWOOD_MEDIA_ORIGINS }),
      },
    ];
  },
};

export default nextConfig;
