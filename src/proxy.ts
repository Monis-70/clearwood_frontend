import { NextResponse, type NextRequest } from 'next/server';

import { GUEST_CART_COOKIE, mayBeSignedIn, SIGN_IN_SEGMENTS } from '@/lib/account/cookies';
import { loginPath } from '@/lib/account/next';
import { malformedAccountPath } from '@/lib/account/paths';
import { wishlistRoutes } from '@/lib/api/endpoints';
import { proxyGet } from '@/lib/api/proxy-client';
import { expandedGroup, parseListingParams } from '@/lib/catalog/listing-params';
import {
  collectionExists,
  helpExists,
  offeredFormKeys,
  otpLive,
  pageExists,
  resolvePath,
} from '@/lib/catalog/path-cache';
import { decideProduct, decideRoot, RESERVED_SEGMENTS } from '@/lib/catalog/resolve-root';
import { previewToolsEnabled } from '@/lib/config/env';
import { deviceFromUserAgent, type Device } from '@/lib/device';
import { CART_PATH, categoryPath, lastSegment, pagePath } from '@/lib/urls';

/**
 * Spike A10(b), kept, plus catalog routing (Prompt 05, DECISIONS D27). Cookie-free:
 * 1. `/c/{slug}` (what the navigation API emitted for categories before BC-4; old links and
 *    bookmarks) → 301 to the canonical `/{slug}`.
 * 2. Every page is rewritten to a device segment (`/{slug}` → `/desktop/{slug}`), so each page is
 *    prerendered once per device class and stays static (DECISIONS D14).
 * 3. Catalog paths are decided HERE, before anything renders, because a page that streams cannot
 *    turn into a 404 (D21): a live category is rewritten to the internal `/{device}/c/{slug}`
 *    route; a renamed slug, a nested path or a product slug at the root is a 301; a live CMS page
 *    is rewritten to the internal `/{device}/pages/{slug}` route (Prompt 07); anything unknown
 *    keeps a path no route matches, so `global-not-found` answers 404 on the server.
 * 4. `/products/{slug}` is decided the same way (Prompt 06): live, renamed (301) or 404; so are
 *    help categories and articles and `/enquiry/{formKey}` (Prompt 07).
 * 5. `/account/*` without any customer cookie is a 307 to the login (Prompt 10), and `/checkout*`
 *    without a cart or customer cookie is a 307 to the cart (Prompt 11): the only cookie questions
 *    asked here, and only whether one is present (`src/lib/account/cookies.ts`).
 * 6. `/account/addresses/{id}` and `/account/orders/{number}` with an id or number the API never
 *    accepts are a real 404 (Prompt 12A, D65: the redirect and not-found audit).
 */
const PASS_THROUGH = new Set(['/health', '/ready', '/robots.txt', '/favicon.ico']);
/** The only `/_cw` route that exists in real production (it carries its own secret check). */
const ALWAYS_ON = '/_cw/revalidate';
/** Prompts 09–11: the no-JavaScript forms post here (and the invoice streams), in every mode. */
const FORM_HANDLERS = /^\/_cw\/(?:cart|wishlist|auth|account|checkout)\/[a-z-]+$/;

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

const SHARE_TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** A shared wishlist exists while its token is live (backend `wishlist.service.ts:245-262`). */
async function sharedWishlistExists(origin: string, token: string): Promise<boolean> {
  if (!SHARE_TOKEN.test(token)) return false;
  return (await proxyGet(origin, wishlistRoutes.shared, { token })) !== null;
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
    case 'page':
      return rewriteTo(request, `/${device}/pages/${encodeURIComponent(decision.slug)}`);
    case 'redirect':
      return permanentRedirect(request, decision.location);
    default: {
      // Not a catalog path: a one-segment path may still be a live CMS page. The resolver answers
      // PAGE for live pages since BC-19 was fixed (backend d75b0f7); this check stays for a
      // resolver that does not. An unreachable page API keeps the 404 (the resolver answered).
      const slug = segments.length === 1 ? (segments[0] as string) : null;
      const isPage = slug ? await pageExists(origin, slug).catch(() => false) : false;
      return isPage && slug
        ? rewriteTo(request, `/${device}/pages/${encodeURIComponent(slug)}`)
        : unmatched;
    }
  }
}

/**
 * Prompt 07: help categories and articles, and lead-form pages, exist only when the API says so;
 * anything else is rewritten under `/{device}/-/…`, which no route matches (the server-rendered
 * 404). An unreachable API fails open: the page renders and shows its own state.
 */
async function contentRoute(
  request: NextRequest,
  device: Device,
  segments: string[],
): Promise<NextResponse | null> {
  const [first, second = '', third = ''] = segments;
  let check: ((origin: string) => Promise<boolean>) | null = null;
  if (first === 'help' && segments.length === 2) {
    // `/help/articles` alone is not a category.
    check =
      second === 'articles'
        ? async () => false
        : (origin) => helpExists(origin, 'category', second);
  } else if (first === 'help' && segments.length === 3 && second === 'articles') {
    check = (origin) => helpExists(origin, 'article', third);
  } else if (first === 'enquiry' && segments.length === 2) {
    check = (origin) => offeredFormKeys(origin).then((keys) => keys.has(second));
  } else if (first === 'wishlist' && second === 'shared' && segments.length === 3) {
    // Prompt 09 B6: never cached, so a revoked link stops at once.
    check = (origin) => sharedWishlistExists(origin, third);
  } else if (first === 'account' && second === 'otp' && segments.length === 2) {
    // Prompt 10: the code sign-in exists only while an OTP driver is live.
    check = (origin) => otpLive(origin);
  } else {
    return null;
  }
  const origin = apiOrigin();
  const found = origin ? await check(origin).catch(() => true) : true;
  const { pathname } = request.nextUrl;
  return rewriteTo(request, found ? `/${device}${pathname}` : `/${device}/-${pathname}`);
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

  // The internal CMS page route is never a public address: `/pages/{slug}` → `/{slug}`.
  if (pathname === '/pages' || pathname.startsWith('/pages/')) {
    const slug = decodedLastSegment(pathname.slice('/pages'.length));
    const target = request.nextUrl.clone();
    target.pathname = slug ? pagePath(slug) : '/';
    return NextResponse.redirect(target, 301);
  }

  // Prompt 10 (lead decision 1, D54): with no customer session at all, the account is a real 307
  // to the login (a page that streams cannot change its status, D21). Presence only: whether a
  // session is still usable is the page's question (`GET /auth/me`, the personal client).
  const [root, section] = pathname.split('/').filter(Boolean);
  // Prompt 12A (D65): an address or order number the API never accepts is a real 404, whoever
  // asks: the page cannot say so with a status once it streams.
  if (root === 'account' && malformedAccountPath(pathname.split('/').filter(Boolean).map(decode))) {
    const device = deviceFromUserAgent(request.headers.get('user-agent'));
    return rewriteTo(request, `/${device}/-${pathname}`);
  }
  if (
    root === 'account' &&
    !SIGN_IN_SEGMENTS.has(section ?? '') &&
    !mayBeSignedIn((name) => request.cookies.has(name))
  ) {
    const target = new URL(loginPath(`${pathname}${request.nextUrl.search}`), request.url);
    const response = NextResponse.redirect(target, 307);
    // A personal address: no shared cache may keep even its redirect.
    response.headers.set('cache-control', 'private, no-store');
    return response;
  }

  // Prompt 11 (D58): checkout with neither a cart cookie nor a customer session has nothing to
  // check out (the API owns a guest's sessions by `cw_cart`, F2): a real 307 to the cart.
  if (
    root === 'checkout' &&
    !request.cookies.has(GUEST_CART_COOKIE) &&
    !mayBeSignedIn((name) => request.cookies.has(name))
  ) {
    const response = NextResponse.redirect(new URL(CART_PATH, request.url), 307);
    response.headers.set('cache-control', 'private, no-store');
    return response;
  }

  if (passesThrough(pathname)) return NextResponse.next();

  // The no-JavaScript price form sends rupees; the canonical listing URL is in paise (A2).
  const search = request.nextUrl.searchParams;
  if (search.has('priceMinRupees') || search.has('priceMaxRupees')) {
    const input: Record<string, string[]> = {};
    for (const key of new Set(search.keys())) input[key] = search.getAll(key);
    const { redirect } = parseListingParams(input, { search: pathname === '/search' });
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
  if (
    isTool &&
    (pathname === ALWAYS_ON || FORM_HANDLERS.test(pathname) || previewToolsEnabled(process.env))
  ) {
    return NextResponse.next();
  }

  const segments = pathname.split('/').filter(Boolean).map(decode);
  const first = segments[0];
  if (first && !RESERVED_SEGMENTS.has(first)) return catalogRoute(request, device, segments);

  if (first === 'products' && segments.length === 2) {
    return productRoute(request, device, segments[1] as string);
  }

  const content = await contentRoute(request, device, segments);
  if (content) return content;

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
