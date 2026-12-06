import { cachePolicy as c, endpoint as e } from './endpoint';

/**
 * Every API operation the storefront will ever call, declared once (blueprint §D). Feature code
 * references these definitions and never spells a path itself. `npm run coverage:check` verifies
 * each entry against the pinned route inventory (method, path, auth, CSRF, idempotency, limiter)
 * and refuses admin, webhook and customer-returns routes.
 *
 * Cache TTLs and tags follow RULES §8: settings/menus/tree 300 s, CMS 300 s, listing/landing/
 * collection 60 s, PDP/gallery 120 s, search and personal data never.
 */

const SETTINGS = c(300, 'settings');
const CMS = (tag: string) => c(300, 'cms', tag);

/**
 * The only tags the backend's revalidation webhook sends to `POST /_cw/revalidate` (backend
 * `storefrontRevalidation.service.ts`, STOREFRONT_CACHE_TAGS). Every cached entry below carries
 * at least one of them, or an admin write could never expire it (endpoints.test.ts).
 */
export const UMBRELLA_TAGS = ['catalog', 'nav', 'cms', 'settings'] as const;

export const systemRoutes = {
  version: e('GET', '/version', { auth: 'pub', cache: SETTINGS }),
  ready: e('GET', '/ready', { auth: 'pub', base: 'root' }),
  health: e('GET', '/health', { auth: 'pub', base: 'root' }),
  robots: e('GET', '/robots.txt', { auth: 'pub', base: 'root' }),
  sitemapIndex: e('GET', '/sitemap.xml', { auth: 'pub', base: 'root' }),
  sitemapSection: e('GET', '/sitemap-{section}.xml', { auth: 'pub', base: 'root' }),
  settings: e('GET', '/settings/public', { auth: 'pub', cache: SETTINGS }),
  navigation: e('GET', '/navigation/{key}', { auth: 'pub', cache: c(300, 'nav', 'nav:{key}') }),
} as const;

export const catalogRoutes = {
  tree: e('GET', '/catalog/categories/tree', { auth: 'pub', cache: c(300, 'catalog', 'tree') }),
  category: e('GET', '/catalog/categories/{slug}', {
    auth: 'pub',
    cache: c(60, 'catalog', 'category:{slug}'),
  }),
  landing: e('GET', '/catalog/categories/{slug}/landing', {
    auth: 'opt',
    cache: c(60, 'catalog', 'category:{slug}'),
  }),
  attributes: e('GET', '/catalog/attributes', { auth: 'pub', cache: c(300, 'catalog') }),
  products: e('GET', '/catalog/products', { auth: 'opt', cache: c(60, 'catalog', 'listing') }),
  filters: e('GET', '/catalog/filters', { auth: 'opt', cache: c(60, 'catalog', 'listing') }),
  newArrivals: e('GET', '/catalog/new-arrivals', { auth: 'opt', cache: c(60, 'catalog', 'rails') }),
  bestSellers: e('GET', '/catalog/best-sellers', { auth: 'opt', cache: c(60, 'catalog', 'rails') }),
  deals: e('GET', '/catalog/deals', { auth: 'opt', cache: c(60, 'catalog', 'rails') }),
  featured: e('GET', '/catalog/featured', { auth: 'opt', cache: c(60, 'catalog', 'rails') }),
  collections: e('GET', '/catalog/collections', {
    auth: 'opt',
    cache: c(60, 'catalog', 'collections'),
  }),
  collection: e('GET', '/catalog/collections/{slug}', {
    auth: 'opt',
    cache: c(60, 'catalog', 'collection:{slug}'),
  }),
  product: e('GET', '/catalog/products/{slug}', {
    auth: 'opt',
    cache: c(120, 'catalog', 'product:{slug}'),
  }),
  gallery: e('GET', '/catalog/products/{slug}/gallery', {
    auth: 'pub',
    cache: c(120, 'catalog', 'product:{slug}'),
  }),
  options: e('GET', '/catalog/products/{slug}/options', {
    auth: 'opt',
    cache: c(120, 'catalog', 'product:{slug}'),
  }),
  /**
   * Server renders only (guests, quantity 1): kept 60 s and expired with the product by the
   * `catalog` tag, so a warm render makes no API call. The browser asks again on every change.
   */
  price: e('GET', '/catalog/products/{slug}/price', {
    auth: 'opt',
    cache: c(60, 'catalog', 'product:{slug}'),
  }),
  related: e('GET', '/catalog/products/{slug}/related', {
    auth: 'opt',
    cache: c(120, 'catalog', 'product:{slug}'),
  }),
  view: e('POST', '/catalog/products/{slug}/view', { auth: 'opt', rateLimit: 'product-view' }),
  batch: e('POST', '/catalog/products/batch', { auth: 'opt' }),
  resolve: e('GET', '/catalog/resolve', { auth: 'pub', cache: c(60, 'catalog', 'resolve') }),
} as const;

export const searchRoutes = {
  search: e('GET', '/search', { auth: 'opt' }),
  suggest: e('GET', '/search/suggest', { auth: 'pub' }),
  click: e('POST', '/search/click', { auth: 'opt' }),
} as const;

export const pricingRoutes = {
  quote: e('POST', '/pricing/quote', { auth: 'opt' }),
  validateCoupon: e('POST', '/pricing/validate-coupon', {
    auth: 'opt',
    rateLimit: 'coupon-validate',
  }),
  serviceability: e('GET', '/shipping/serviceability/{pincode}', { auth: 'pub' }),
  pincode: e('GET', '/addresses/pincode/{pincode}', { auth: 'pub', rateLimit: 'pincode-lookup' }),
} as const;

export const cartRoutes = {
  get: e('GET', '/cart', { auth: 'opt' }),
  clear: e('DELETE', '/cart', { auth: 'opt', csrf: true }),
  summary: e('GET', '/cart/summary', { auth: 'opt' }),
  addItem: e('POST', '/cart/items', {
    auth: 'opt',
    csrf: true,
    idempotent: true,
    rateLimit: 'cart-write',
  }),
  updateItem: e('PATCH', '/cart/items/{lineId}', { auth: 'opt', csrf: true }),
  removeItem: e('DELETE', '/cart/items/{lineId}', { auth: 'opt', csrf: true }),
  saveForLater: e('POST', '/cart/items/{lineId}/save-for-later', { auth: 'opt', csrf: true }),
  moveToCart: e('POST', '/cart/items/{lineId}/move-to-cart', { auth: 'opt', csrf: true }),
  moveToWishlist: e('POST', '/cart/items/{lineId}/move-to-wishlist', { auth: 'opt', csrf: true }),
  reorder: e('POST', '/cart/reorder', { auth: 'opt', csrf: true }),
  pincode: e('PUT', '/cart/pincode', { auth: 'opt', csrf: true }),
  applyCoupon: e('POST', '/cart/coupon', { auth: 'opt', csrf: true, rateLimit: 'cart-coupon' }),
  removeCoupon: e('DELETE', '/cart/coupon', { auth: 'opt', csrf: true }),
  validate: e('POST', '/cart/validate', { auth: 'opt', csrf: true }),
  merge: e('POST', '/cart/merge', { auth: 'cus', csrf: true }),
} as const;

export const wishlistRoutes = {
  list: e('GET', '/wishlists', { auth: 'opt' }),
  create: e('POST', '/wishlists', { auth: 'opt', csrf: true }),
  update: e('PATCH', '/wishlists/{id}', { auth: 'opt', csrf: true }),
  remove: e('DELETE', '/wishlists/{id}', { auth: 'opt', csrf: true }),
  addItem: e('POST', '/wishlists/{id}/items', { auth: 'opt', csrf: true }),
  updateItem: e('PATCH', '/wishlists/{id}/items/{itemId}', { auth: 'opt', csrf: true }),
  removeItem: e('DELETE', '/wishlists/{id}/items/{itemId}', { auth: 'opt', csrf: true }),
  moveItemToCart: e('POST', '/wishlists/{id}/items/{itemId}/move-to-cart', {
    auth: 'opt',
    csrf: true,
  }),
  share: e('POST', '/wishlists/{id}/share', { auth: 'opt', csrf: true }),
  unshare: e('DELETE', '/wishlists/{id}/share', { auth: 'opt', csrf: true }),
  shared: e('GET', '/wishlists/shared/{token}', { auth: 'pub' }),
  recentlyViewed: e('GET', '/me/recently-viewed', { auth: 'opt' }),
  clearRecentlyViewed: e('DELETE', '/me/recently-viewed', { auth: 'opt', csrf: true }),
} as const;

export const accountRoutes = {
  addresses: e('GET', '/me/addresses', { auth: 'cus' }),
  createAddress: e('POST', '/me/addresses', { auth: 'cus', csrf: true, idempotent: true }),
  address: e('GET', '/me/addresses/{id}', { auth: 'cus' }),
  updateAddress: e('PATCH', '/me/addresses/{id}', { auth: 'cus', csrf: true }),
  removeAddress: e('DELETE', '/me/addresses/{id}', { auth: 'cus', csrf: true }),
  defaultAddress: e('POST', '/me/addresses/{id}/default', { auth: 'cus', csrf: true }),
  orders: e('GET', '/me/orders', { auth: 'cus' }),
  order: e('GET', '/me/orders/{orderNumber}', { auth: 'cus' }),
  timeline: e('GET', '/me/orders/{orderNumber}/timeline', { auth: 'cus' }),
  shipments: e('GET', '/me/orders/{orderNumber}/shipments', { auth: 'cus' }),
  documents: e('GET', '/me/orders/{orderNumber}/documents', { auth: 'cus' }),
  invoice: e('GET', '/me/orders/{orderNumber}/invoice', { auth: 'cus' }),
  cancel: e('POST', '/me/orders/{orderNumber}/cancel', { auth: 'cus', csrf: true }),
} as const;

export const checkoutRoutes = {
  init: e('POST', '/checkout/init', { auth: 'opt', csrf: true, rateLimit: 'checkout' }),
  get: e('GET', '/checkout/{sessionId}', { auth: 'opt' }),
  update: e('PATCH', '/checkout/{sessionId}', { auth: 'opt', csrf: true }),
  place: e('POST', '/checkout/{sessionId}/place', {
    auth: 'opt',
    csrf: true,
    idempotent: true,
    rateLimit: 'checkout-place',
  }),
  verify: e('POST', '/checkout/verify', {
    auth: 'opt',
    csrf: true,
    rateLimit: 'checkout-verify',
    gate: 'razorpay',
  }),
  abandon: e('POST', '/checkout/{sessionId}/abandon', { auth: 'opt', csrf: true }),
  track: e('POST', '/orders/track', { auth: 'pub', rateLimit: 'order-track' }),
  trackShipment: e('GET', '/track/shipments/{awb}', { auth: 'pub', rateLimit: 'shipment-track' }),
} as const;

export const authRoutes = {
  register: e('POST', '/auth/register', { auth: 'pub', rateLimit: 'customer-register' }),
  login: e('POST', '/auth/login', { auth: 'pub', rateLimit: 'customer-login' }),
  otpRequest: e('POST', '/auth/otp/request', {
    auth: 'pub',
    rateLimit: 'customer-otp',
    gate: 'otp',
  }),
  otpVerify: e('POST', '/auth/otp/verify', {
    auth: 'pub',
    rateLimit: 'customer-otp-verify',
    gate: 'otp',
  }),
  refresh: e('POST', '/auth/refresh', { auth: 'pub', rateLimit: 'customer-refresh' }),
  logout: e('POST', '/auth/logout', { auth: 'opt', csrf: true }),
  me: e('GET', '/auth/me', { auth: 'cus' }),
  updateMe: e('PATCH', '/auth/me', { auth: 'cus', csrf: true }),
  /** BC-27: where the customer is signed in; one device signed out, or every other one. */
  sessions: e('GET', '/auth/sessions', { auth: 'cus' }),
  endSession: e('DELETE', '/auth/sessions/{id}', { auth: 'cus', csrf: true }),
  endOtherSessions: e('POST', '/auth/sessions/revoke-others', { auth: 'cus', csrf: true }),
  /** BC-29: the customer closes their own account (typed confirmation and re-authentication). */
  closeAccount: e('POST', '/auth/me/close', {
    auth: 'cus',
    csrf: true,
    rateLimit: 'customer-close-account',
  }),
  changePassword: e('POST', '/auth/change-password', {
    auth: 'cus',
    csrf: true,
    rateLimit: 'customer-change-password',
  }),
  forgotPassword: e('POST', '/auth/forgot-password', {
    auth: 'pub',
    rateLimit: 'customer-forgot',
    gate: 'mail',
  }),
  resetPassword: e('POST', '/auth/reset-password', {
    auth: 'pub',
    rateLimit: 'customer-reset',
    gate: 'mail',
  }),
  verifyEmail: e('POST', '/auth/email/verify', {
    auth: 'pub',
    rateLimit: 'customer-verify-email',
    gate: 'mail',
  }),
  sendVerification: e('POST', '/auth/email/send-verification', {
    auth: 'cus',
    csrf: true,
    gate: 'mail',
  }),
} as const;

export const contentRoutes = {
  home: e('GET', '/content/home', { auth: 'opt', cache: CMS('cms:home') }),
  page: e('GET', '/content/pages/{slug}', { auth: 'opt', cache: CMS('cms:{slug}') }),
  banners: e('GET', '/content/banners', { auth: 'pub', cache: CMS('banners') }),
  bannerImpression: e('POST', '/content/banners/{id}/impression', { auth: 'pub' }),
  bannerClick: e('POST', '/content/banners/{id}/click', { auth: 'pub' }),
  announcement: e('GET', '/content/announcement', { auth: 'pub', cache: CMS('announcement') }),
  faqs: e('GET', '/content/faqs', { auth: 'pub', cache: CMS('faqs') }),
  faqCategories: e('GET', '/content/faq-categories', { auth: 'pub', cache: CMS('faqs') }),
  faqHelpful: e('POST', '/content/faqs/{id}/helpful', { auth: 'pub' }),
  help: e('GET', '/content/help', { auth: 'pub', cache: CMS('help') }),
  helpCategory: e('GET', '/content/help/{categorySlug}', { auth: 'pub', cache: CMS('help') }),
  helpArticle: e('GET', '/content/help/articles/{slug}', { auth: 'pub', cache: CMS('help') }),
  helpArticleHelpful: e('POST', '/content/help/articles/{id}/helpful', { auth: 'pub' }),
  stores: e('GET', '/content/stores', { auth: 'pub', cache: CMS('stores') }),
  testimonials: e('GET', '/content/testimonials', { auth: 'pub', cache: CMS('testimonials') }),
  enquiry: e('POST', '/enquiries', { auth: 'opt', csrf: true, rateLimit: 'enquiry' }),
} as const;

/** The whole registry, for scripts and tests. App code imports the per-domain groups above. */
export const endpoints = {
  system: systemRoutes,
  catalog: catalogRoutes,
  search: searchRoutes,
  pricing: pricingRoutes,
  cart: cartRoutes,
  wishlist: wishlistRoutes,
  account: accountRoutes,
  checkout: checkoutRoutes,
  auth: authRoutes,
  content: contentRoutes,
} as const;
