import { NextResponse, type NextRequest } from 'next/server';

import { expandedGroup, parseListingParams } from '@/lib/catalog/listing-params';
import { collectionExists, resolvePath } from '@/lib/catalog/path-cache';
import { decideProduct, decideRoot, RESERVED_SEGMENTS } from '@/lib/catalog/resolve-root';
import { previewToolsEnabled } from '@/lib/config/env';
import { deviceFromUserAgent, type Device } from '@/lib/device';
import { categoryPath, lastSegment } from '@/lib/urls';

/**
 * Spike A10(b), kept, plus catalog routing (Prompt 05, DECISIONS D27). Cookie-free:
 * 1. `/c/{slug}` (what the navigation API emits for categories) → 301 to the canonical `/{slug}`.
 * 2. Every page is rewritten to a device segment (`/{slug}` → `/desktop/{slug}`), so each page is
 *    prerendered once per device class and stays static (DECISIONS D14).
 * 3. Catalog paths are decided HERE, before anything renders, because a page that streams cannot
 *    turn into a 404 (D21): a live category is rewritten to the internal `/{device}/c/{slug}`
 *    route; a renamed slug, a nested path or a product slug at the root is a 301; anything
 *    unknown keeps a path no route matches, so `global-not-found` answers 404 on the server.
 * 4. `/products/{slug}` is decided the same way (Prompt 06): live, renamed (301) or 404.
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

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

/** The pathname arrives percent-encoded; `categoryPath` encodes once, so decode first. */
function decodedLastSegment(path: string): string {
  return decode(lastSegment(path));
}

function apiOrigin(): string | null {
  return process.env.CLEARWOOD_API_ORIGIN?.trim() || null;
}

function rewriteTo(request: NextRequest, pathname: string): NextResponse {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  return NextResponse.rewrite(target);
}

/** A 301 that keeps the request's query (filters survive a renamed slug). */
function permanentRedirect(request: NextRequest, location: string): NextResponse {
  const target = new URL(location, request.url);
  if (!target.search) target.search = request.nextUrl.search;
  return NextResponse.redirect(target, 301);
}

/** `/{slug}` and deeper paths that are not one of the storefront's own routes. */
async function catalogRoute(
  request: NextRequest,
  device: Device,
  segments: string[],
): Promise<NextResponse> {
  const origin = apiOrigin();
  const unmatched = rewriteTo(request, `/${device}${request.nextUrl.pathname}`);
  if (!origin || segments.some((segment) => segment === '')) return unmatched;
  let resolved;
  try {
    resolved = await resolvePath(origin, `/${segments.join('/')}`);
  } catch {
    // The API is unreachable: let a one-segment path try the landing, which shows a retry.
    return segments.length === 1
      ? rewriteTo(request, `/${device}/c/${encodeURIComponent(segments[0] as string)}`)
      : unmatched;
  }
  const decision = decideRoot(segments, resolved);
  switch (decision.kind) {
    case 'category':
      return rewriteTo(request, `/${device}/c/${encodeURIComponent(decision.slug)}`);
    case 'redirect':
      return permanentRedirect(request, decision.location);
    default:
      // CMS pages render from Prompt 07; until then they are the branded 404 like any unknown URL.
      return unmatched;
  }
}

/**
 * `/products/{slug}` (Prompt 06): a live product renders; a renamed slug is a 301 (query kept);
 * anything else keeps a path no route matches, so `global-not-found` answers 404 on the server.
 * An unreachable resolver fails open: the page renders and shows its own retry state.
 */
async function productRoute(
  request: NextRequest,
  device: Device,
  slug: string,
): Promise<NextResponse> {
  const page = `/${device}/products/${encodeURIComponent(slug)}`;
  const origin = apiOrigin();
  if (!origin) return rewriteTo(request, page);
  let resolved;
  try {
    resolved = await resolvePath(origin, `/products/${slug}`);
  } catch {
    return rewriteTo(request, page);
  }
  const decision = decideProduct(slug, resolved);
  switch (decision.kind) {
    case 'product':
      return rewriteTo(request, page);
    case 'redirect':
      return permanentRedirect(request, decision.location);
    default:
      return rewriteTo(request, `${page}/-`);
  }
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (pathname === '/c' || pathname.startsWith('/c/')) {
    const slug = decodedLastSegment(pathname.slice('/c'.length));
    const target = request.nextUrl.clone();
    target.pathname = slug ? categoryPath(slug) : '/';
    return NextResponse.redirect(target, 301);
  }

  if (passesThrough(pathname)) return NextResponse.next();

  // The no-JavaScript price form sends rupees; the canonical listing URL is in paise (A2).
  const search = request.nextUrl.searchParams;
  if (search.has('priceMinRupees') || search.has('priceMaxRupees')) {
    const input: Record<string, string[]> = {};
    for (const key of new Set(search.keys())) input[key] = search.getAll(key);
    const { redirect } = parseListingParams(input);
    if (redirect !== null) {
      const target = request.nextUrl.clone();
      // An expanded facet group (view state) survives the normalisation.
      const more = expandedGroup(input);
      target.search = more ? `${redirect}${redirect ? '&' : '?'}more=${more}` : redirect;
      return NextResponse.redirect(target, 307);
    }
  }

  const device = deviceFromUserAgent(request.headers.get('user-agent'));
  // Diagnostics answer only where preview tools are on; elsewhere they are the branded 404.
  const isTool = pathname === '/_cw' || pathname.startsWith('/_cw/');
  if (isTool && (pathname === ALWAYS_ON || previewToolsEnabled(process.env))) {
    return NextResponse.next();
  }

  const segments = pathname.split('/').filter(Boolean).map(decode);
  const first = segments[0];
  if (first && !RESERVED_SEGMENTS.has(first)) return catalogRoute(request, device, segments);

  if (first === 'products' && segments.length === 2) {
    return productRoute(request, device, segments[1] as string);
  }

  if (first === 'collections' && segments.length === 2) {
    const origin = apiOrigin();
    const slug = segments[1] as string;
    const exists = origin ? await collectionExists(origin, slug).catch(() => true) : true;
    if (!exists) return rewriteTo(request, `/${device}/collections/${encodeURIComponent(slug)}/-`);
  }

  return rewriteTo(request, pathname === '/' ? `/${device}` : `/${device}${pathname}`);
}

export const config = {
  // API calls and Next's own assets never reach the proxy; everything else is decided above.
  matcher: ['/((?!api/|_next/).*)'],
};
