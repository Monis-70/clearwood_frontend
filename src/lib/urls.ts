import type { NavigationNode } from '@shared/types/catalog';

/**
 * The storefront's canonical paths (RULES §4): these match the backend's sitemap, canonicals and
 * resolver. Every internal link is built here; no component spells a path.
 */
const segment = (value: string) => encodeURIComponent(value);

export const productPath = (slug: string) => `/products/${segment(slug)}`;

/**
 * Categories live at the root (`/{slug}`), built from the item's `categorySlug` only. Since BC-4
 * (backend `24e83fa`) a navigation item's `url` says the same; links from before still say `/c/…`
 * (the proxy answers those with a 301).
 */
export const categoryPath = (slug: string) => `/${segment(slug)}`;

export const collectionPath = (slug: string) => `/collections/${segment(slug)}`;

/** CMS pages live at the root; the `home` page is `/`. */
export const pagePath = (slug: string) => (slug === 'home' ? '/' : `/${segment(slug)}`);

/**
 * The backend's protected cancellation page (RULES §3.1 allows linking it). The made-to-order
 * notice links it only while the API serves it live (Prompt 07, lead decision 5).
 */
export const CANCELLATION_PAGE_SLUG = 'cancellation-policy';

export const helpArticlePath = (slug: string) => `/help/articles/${segment(slug)}`;

export const helpCategoryPath = (slug: string) => `/help/${segment(slug)}`;
/** A search's results page (the same encoding as the listing's canonical URL). */
export const searchPath = (q: string) => `/search?${new URLSearchParams({ q }).toString()}`;

export const HELP_PATH = '/help';
export const FAQ_PATH = '/faq';

/** A lead form as a page (Prompt 07), the dialog's twin, so every link can open an enquiry form. */
export const enquiryPath = (formKey: string) => `/enquiry/${segment(formKey)}`;

/** Nested category paths (`/{parent}/{child}`, PDP breadcrumbs) resolve by their last segment. */
export function lastSegment(path: string): string {
  const parts = path.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

/** An absolute URL on this site (canonicals, Open Graph, JSON-LD). */
export function absoluteUrl(path: string): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) throw new Error('NEXT_PUBLIC_SITE_URL is not set');
  return new URL(path, site).toString();
}

/** The backend's JSON-LD with every site-relative `url`, `@id` and `item` made absolute. */
export function absoluteJsonLd<T>(value: T): T {
  if (Array.isArray(value)) return value.map((item) => absoluteJsonLd(item)) as T;
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      typeof item === 'string' && ['url', '@id', 'item'].includes(key) && /^\/(?!\/)/.test(item)
        ? absoluteUrl(item)
        : absoluteJsonLd(item),
    ]),
  ) as T;
}

const SAFE_HREF = /^(?:\/(?!\/)|https?:\/\/|mailto:|tel:)/i;

/** Admin-entered links: site-relative, http(s), mailto or tel only. Anything else is dropped. */
export function safeHref(value: string | null | undefined): string | null {
  const href = value?.trim();
  return href && SAFE_HREF.test(href) ? href : null;
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//i.test(href);
}

/**
 * `tel:` and `mailto:` open the phone or mail app: never in a new tab (that would only leave a
 * blank tab behind) and never prefetched.
 */
export function isDeviceHref(href: string): boolean {
  return /^(?:tel|mailto):/i.test(href);
}

/**
 * The store list page (Prompt 07): the footer's "+N more showrooms" links here.
 */
export const STORES_PATH: string | null = '/stores';

/**
 * Whether `/products/{slug}` exists (it does since Prompt 06). Card links are prefetched on hover
 * intent only while this is true: a prefetch of a page that 404s costs a render and logs an error.
 */
export const PRODUCT_PAGES_LIVE = true;

/**
 * Whether the cart page exists (Prompt 09: yes) and whether checkout does (Prompt 11). The mini
 * cart and the cart page offer "Checkout" only once it is live (RULES §3.3: no dead controls).
 */
export const CART_PAGE_LIVE = true;
export const CHECKOUT_PAGE_LIVE = true;
export const CART_PATH = '/cart';
export const CHECKOUT_PATH = '/checkout';
export const WISHLIST_PATH = '/wishlist';

/** Prompt 11 (D58, D61): one checkout session's review, its confirmation, and order tracking. */
export const checkoutPath = (sessionId: string) => `${CHECKOUT_PATH}/${segment(sessionId)}`;
/** The confirmation; the number is a hint the page checks against the session (BC-30). */
export const placedPath = (sessionId: string, orderNumber?: string | null) =>
  orderNumber
    ? `${checkoutPath(sessionId)}/placed?order=${encodeURIComponent(orderNumber)}`
    : `${checkoutPath(sessionId)}/placed`;
export const TRACK_ORDER_PATH = '/track-order';
/** 13A (D80): a parcel by its tracking number (AWB), from `/track-order`; `?awb=` asks. */
export const TRACK_SHIPMENT_PATH = '/track-order/shipment';
export const trackShipmentPath = (awb: string) =>
  `${TRACK_SHIPMENT_PATH}?${new URLSearchParams({ awb }).toString()}`;

/** Prompt 10 (lead decisions 1 and 9): sign-in and the account. */
export const ACCOUNT_PATHS = {
  home: '/account',
  login: '/account/login',
  register: '/account/register',
  forgot: '/account/forgot-password',
  reset: '/account/reset-password',
  otp: '/account/otp',
  profile: '/account/profile',
  addresses: '/account/addresses',
  newAddress: '/account/addresses/new',
  security: '/account/security',
  /** BC-29: close the account (a page of its own, reached from Security). */
  closeAccount: '/account/security/close',
  /** BC-29: where a closed account's shopper lands, signed out (open to everyone). */
  closed: '/account/closed',
  orders: '/account/orders',
} as const;
export const addressPath = (id: string) => `/account/addresses/${segment(id)}`;
/** One path segment: a `/` inside an order number becomes `%2F` (backend `schemas/order.ts`). */
export const orderPath = (orderNumber: string) => `/account/orders/${segment(orderNumber)}`;
/** BC-9: an order's cancel page. */
export const orderCancelPath = (orderNumber: string) => `${orderPath(orderNumber)}/cancel`;

/** A wishlist shared by its owner (Prompt 09: the API's public share token). */
export const sharedWishlistPath = (token: string) => `/wishlist/shared/${segment(token)}`;

/**
 * Where a navigation item goes. CATEGORY and COLLECTION links are built from their slugs;
 * LEAD_FORM has no href (it opens the enquiry dialog for `leadFormKey`); URL and PAGE use the
 * admin's `url` when it is a safe link.
 */
export function navItemHref(
  node: Pick<NavigationNode, 'type' | 'url' | 'categorySlug' | 'collectionSlug'>,
): string | null {
  switch (node.type) {
    case 'CATEGORY':
      return node.categorySlug ? categoryPath(node.categorySlug) : null;
    case 'COLLECTION':
      return node.collectionSlug ? collectionPath(node.collectionSlug) : null;
    case 'LEAD_FORM':
      return null;
    default:
      return safeHref(node.url);
  }
}
