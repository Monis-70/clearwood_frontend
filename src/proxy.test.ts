import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';

import { proxy } from './proxy';

const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Edg/140.0';
const MOBILE_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Mobile Safari/537.36';

const run = (path: string, userAgent = DESKTOP_UA) =>
  proxy(new NextRequest(`http://localhost:3001${path}`, { headers: { 'user-agent': userAgent } }));

const rewrittenTo = (response: Response) => {
  const target = response.headers.get('x-middleware-rewrite');
  return target ? new URL(target).pathname : null;
};

describe('proxy', () => {
  it('rewrites pages to the device segment from the user agent', () => {
    expect(rewrittenTo(run('/'))).toBe('/desktop');
    expect(rewrittenTo(run('/sofas'))).toBe('/desktop/sofas');
    expect(rewrittenTo(run('/', MOBILE_UA))).toBe('/mobile');
    expect(rewrittenTo(run('/products/teak-bed?variant=2', MOBILE_UA))).toBe(
      '/mobile/products/teak-bed',
    );
  });

  it('keeps the query string on a rewrite', () => {
    const target = run('/sofas?sort=newest').headers.get('x-middleware-rewrite');
    expect(target && new URL(target).search).toBe('?sort=newest');
  });

  it('301s /c/{slug} to the canonical category path (last segment)', () => {
    for (const [path, location] of [
      ['/c/sofas', 'http://localhost:3001/sofas'],
      ['/c/furniture/sofas', 'http://localhost:3001/sofas'],
      ['/c/caf%C3%A9-tables', 'http://localhost:3001/caf%C3%A9-tables'],
      ['/c', 'http://localhost:3001/'],
      ['/c/%E0%A4%A', 'http://localhost:3001/'],
    ]) {
      const response = run(path ?? '');
      expect(response.status).toBe(301);
      expect(response.headers.get('location')).toBe(location);
    }
  });

  it('passes API-owned and file paths through untouched', () => {
    for (const path of [
      '/health',
      '/ready',
      '/robots.txt',
      '/sitemap.xml',
      '/sitemap-products.xml',
      '/favicon.ico',
      '/icon.png',
    ]) {
      const response = run(path);
      expect(rewrittenTo(response)).toBeNull();
      expect(response.headers.get('x-middleware-next')).toBe('1');
    }
  });

  it('serves diagnostics only with preview tools, but always serves /_cw/revalidate', () => {
    expect(run('/_cw/status').headers.get('x-middleware-next')).toBe('1');
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('CLEARWOOD_PREVIEW_TOOLS', '');
    expect(rewrittenTo(run('/_cw/status'))).toBe('/desktop/_cw/status');
    expect(run('/_cw/revalidate').headers.get('x-middleware-next')).toBe('1');
    vi.stubEnv('CLEARWOOD_PREVIEW_TOOLS', '1');
    expect(run('/_cw/status').headers.get('x-middleware-next')).toBe('1');
  });
});
