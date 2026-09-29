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
  reactStrictMode: true,
  poweredByHeader: false,
  output: 'standalone',
  // Spike A10(a): 'use cache' + cacheLife/cacheTag per endpoint (DECISIONS D12).
  cacheComponents: true,
  images: { unoptimized: true },
  devIndicators: false,
  agentRules: false,
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${api}/api/:path*` },
      { source: '/robots.txt', destination: `${api}/robots.txt` },
      { source: '/sitemap.xml', destination: `${api}/sitemap.xml` },
      { source: '/sitemap-:section.xml', destination: `${api}/sitemap-:section.xml` },
      { source: '/health', destination: `${api}/health` },
      { source: '/ready', destination: `${api}/ready` },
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
