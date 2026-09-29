import { NextResponse, type NextRequest } from 'next/server';

import { previewToolsEnabled } from '@/lib/config/env';
import { deviceFromUserAgent } from '@/lib/device';
import { categoryPath, lastSegment } from '@/lib/urls';

/**
 * Spike A10(b), kept. Two jobs, both cookie-free:
 * 1. `/c/{slug}` (what the navigation API emits for categories) → 301 to the canonical `/{slug}`.
 * 2. Every page is rewritten to a device segment (`/{slug}` → `/desktop/{slug}`), so each page is
 *    prerendered once per device class and stays static (DECISIONS D14).
 */
const PASS_THROUGH = new Set(['/health', '/ready', '/robots.txt', '/favicon.ico']);
/** The only `/_cw` route that exists in real production (it carries its own secret check). */
const ALWAYS_ON = '/_cw/revalidate';

function passesThrough(pathname: string): boolean {
  return (
    PASS_THROUGH.has(pathname) ||
    /^\/sitemap[^/]*\.xml$/.test(pathname) ||
    // Files (anything whose last segment has an extension) are never pages.
    /\.[A-Za-z0-9]+$/.test(pathname)
  );
}

/** The pathname arrives percent-encoded; `categoryPath` encodes once, so decode first. */
function decodedLastSegment(path: string): string {
  try {
    return decodeURIComponent(lastSegment(path));
  } catch {
    return '';
  }
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  if (pathname === '/c' || pathname.startsWith('/c/')) {
    const slug = decodedLastSegment(pathname.slice('/c'.length));
    const target = request.nextUrl.clone();
    target.pathname = slug ? categoryPath(slug) : '/';
    return NextResponse.redirect(target, 301);
  }

  if (passesThrough(pathname)) return NextResponse.next();

  const device = deviceFromUserAgent(request.headers.get('user-agent'));
  // Diagnostics answer only where preview tools are on; elsewhere they are the branded 404.
  const isTool = pathname === '/_cw' || pathname.startsWith('/_cw/');
  if (isTool && (pathname === ALWAYS_ON || previewToolsEnabled(process.env))) {
    return NextResponse.next();
  }

  const target = request.nextUrl.clone();
  target.pathname = pathname === '/' ? `/${device}` : `/${device}${pathname}`;
  return NextResponse.rewrite(target);
}

export const config = {
  // API calls and Next's own assets never reach the proxy; everything else is decided above.
  matcher: ['/((?!api/|_next/).*)'],
};
