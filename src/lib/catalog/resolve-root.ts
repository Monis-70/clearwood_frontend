import type { ResolveResultDto } from '@shared/types/storefront';

import { categoryPath, collectionPath, pagePath, productPath } from '@/lib/urls';

/**
 * First path segments owned by the storefront's own routes (present or planned), never by a
 * category or a CMS page, even if one is given the same slug in the admin.
 */
export const RESERVED_SEGMENTS: ReadonlySet<string> = new Set([
  'products',
  'collections',
  'search',
  'cart',
  'checkout',
  'account',
  'wishlist',
  'track-order',
  'help',
  'faq',
  'stores',
  'enquiry',
  /** The internal route CMS pages render from (`/{device}/pages/{slug}`); outside, it 301s. */
  'pages',
  'c',
  '_cw',
  'api',
  'media',
]);

export type RootDecision =
  /** A live category: render its landing at the canonical `/{slug}`. */
  | { kind: 'category'; slug: string }
  /** A live CMS page (Prompt 07), rendered from the internal `/{device}/pages/{slug}` route. */
  | { kind: 'page'; slug: string }
  | { kind: 'redirect'; location: string; status: 301 }
  | { kind: 'notFound' };

const SAFE_PATH = /^\/(?![/\\])[^\s\\]*$/;

/**
 * The open-redirect guard: a `redirectTo` is followed only when it is a path on this site (one
 * leading `/`, not `//` or `/\`, no scheme, no whitespace or backslash). Anything else is null.
 */
export function safeRedirectPath(value: string | null | undefined): string | null {
  const path = value?.trim();
  if (!path || !SAFE_PATH.test(path)) return null;
  try {
    const base = 'http://site.invalid';
    const url = new URL(path, base);
    return url.origin === base ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
}

export type ProductDecision =
  | { kind: 'product'; slug: string }
  | { kind: 'redirect'; location: string; status: 301 }
  | { kind: 'notFound' };

/**
 * What `/products/{slug}` means (Prompt 06, D27), from the resolver's answer for that path: a live
 * product renders; another slug of a live product (a rename) is a 301 to its current path;
 * anything else (unknown, inactive, deleted, or the slug of a category) is a 404. A redirect is
 * followed only to another product page, through the open-redirect guard.
 */
export function decideProduct(slug: string, resolved: ResolveResultDto | null): ProductDecision {
  if (!slug || !resolved) return { kind: 'notFound' };
  const target = resolved.entity?.type === 'PRODUCT' ? resolved.entity.slug : null;
  if (resolved.type === 'PRODUCT' && target) {
    return target === slug
      ? { kind: 'product', slug }
      : { kind: 'redirect', location: productPath(target), status: 301 };
  }
  if (resolved.type === 'REDIRECT' && target) {
    const location = safeRedirectPath(resolved.redirectTo);
    if (location?.startsWith('/products/')) return { kind: 'redirect', location, status: 301 };
  }
  return { kind: 'notFound' };
}

/**
 * What a root path means (RULES §4, Prompt 05 §5), from its segments and the backend resolver's
 * answer, which resolves by the LAST segment (product, then category, then collection) and
 * carries 301 targets for renamed slugs. `isPage` says the last segment is a live CMS page (the
 * proxy asks the page API when the resolver found nothing). Since BC-19 was fixed (backend
 * d75b0f7) the resolver itself answers PAGE for a live page and REDIRECT for a renamed one's old
 * slug; both are followed here.
 */
export function decideRoot(
  segments: readonly string[],
  resolved: ResolveResultDto | null,
  isPage = false,
): RootDecision {
  const last = segments[segments.length - 1];
  if (!last || RESERVED_SEGMENTS.has(segments[0] ?? '')) return { kind: 'notFound' };

  if (resolved?.redirectTo) {
    const location = safeRedirectPath(resolved.redirectTo);
    return location ? { kind: 'redirect', location, status: 301 } : { kind: 'notFound' };
  }
  const slug = resolved?.entity?.slug ?? last;
  switch (resolved?.type) {
    case 'CATEGORY':
      return segments.length === 1 && slug === last
        ? { kind: 'category', slug }
        : { kind: 'redirect', location: categoryPath(slug), status: 301 };
    case 'PRODUCT':
      return { kind: 'redirect', location: productPath(slug), status: 301 };
    case 'COLLECTION':
      return { kind: 'redirect', location: collectionPath(slug), status: 301 };
    case 'PAGE':
      return segments.length === 1 && slug === last
        ? { kind: 'page', slug }
        : { kind: 'redirect', location: pagePath(slug), status: 301 };
    default:
      return isPage && segments.length === 1 ? { kind: 'page', slug: last } : { kind: 'notFound' };
  }
}
