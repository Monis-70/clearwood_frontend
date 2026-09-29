# ClearWood Storefront — Master Understanding

> Written before any storefront code. It checks and condenses
> [STOREFRONT_BLUEPRINT.md](STOREFRONT_BLUEPRINT.md), which holds the full API map, design system
> and phase plan. Facts were verified in the backend and admin source on 2026-09-28.
>
> `[V]` verified in code · `[A]` needs owner confirmation · `G#` gap (blueprint §W) ·
> `BC-#` proposed backend change (§15 below).

## The system in one picture

```
ADMIN (admin_clearwood)            CUSTOMER STOREFRONT (frontend_clearwood)
creates / edits / publishes         reads / displays / collects shopper actions
        │ /api/v1/admin/* (318 routes)        │ /api/v1/* public + customer (119 routes)
        └──────────────┬──────────────────────┘
                 BACKEND (clearwood-backend-repo)
       Express + Prisma · pricing engine · catalog · CMS · media · auth · cart · orders
                 MySQL (truth) · Redis (cache, rate limits) · S3/local media
```

The admin changes the business, the backend validates, stores and publishes it, and the
storefront presents it. The storefront never calls `/api/v1/admin/*`, holds no business data of
its own and computes no business rule.

---

## 1. Where the backend is

`C:\Users\mansuri.268\Desktop\clearwood-backend-repo`. `main` is at `c553f92` and clean; it is 3
commits ahead of `origin/main` (`3a81325`). The last recorded VPS deploy was `0e82ab3`
(`docs/PROJECT_CONTEXT.md §49`). The customer-facing shared contracts are identical across
`0e82ab3..c553f92` [V `git diff`]. The key documents are `docs/PROJECT_CONTEXT.md` (constitution),
`docs/ROADMAP.md`, `infra/README.md` and `docs/api/*.http`.

## 2. Where the admin is

`C:\Users\mansuri.268\Desktop\admin_clearwood`. `main` is at `6bc343a`. It is a Next.js 16 static
export with a same-origin `/api` proxy. Its vendored contracts are pinned to backend `c553f92`
(`contracts/manifest.json`), and its route inventory `contracts/route-inventory.json` is the
machine-readable list of every mounted route with its guards.

## 3. Where the storefront lives

`C:\Users\mansuri.268\Desktop\frontend_clearwood`: a **new** standalone Next.js app. It is **not**
the abandoned React + Vite prototype in `Desktop\New folder (4)\clearwood\frontend\web`, which
predates the current contracts. The storefront copies the admin's contract-vendoring approach and
never imports backend source across repositories.

## 4. Backend deployment architecture

| Item | Fact |
| --- | --- |
| Host | Ubuntu VPS, repo at `/srv/clearwood`, PM2 app `clearwood-api` ×4, bound to **127.0.0.1:7180** (loopback) [V `infra/ecosystem.config.cjs`, `infra/README.md`] |
| Data | MySQL 8 `clearwood_prod` on the VPS (the app uses `127.0.0.1:3306`; laptops use an SSH tunnel on `3307`); Redis 7 on `6380`, prefix `cw:` [V] |
| Edge | **nginx, TLS and DNS are deliberately not configured**: "the domain is not available yet; the app is loopback-only" [V `infra/README.md`]. The admin plan names `api.clearwoodfurnitures.shop` and `admin.clearwoodfurnitures.shop` as targets (plan only) |
| Media | `backend/.env` (the file the API loads) uses the local driver (`/media/*`, 7-day cache). The root `.env` configures S3 `clearwoodfurnituresmumbai.s3.ap-south-1.amazonaws.com` (uploads cached 1 year, immutable). **[A]** Which one production uses |
| Production guards | refuses to boot with placeholder secrets, `AUTH_COOKIE_SECURE≠true`, or Razorpay without `RAZORPAY_ENABLED`; `TRUST_PROXY` must be `loopback` behind nginx [V] |
| Integrations | Razorpay, SMTP, SMS/OTP and Shiprocket are on hold; `SHIPPING_DRIVER=manual`; customer returns frozen [V] |
| Live state | **Unknown.** This workstation's proxy blocks the production hosts, and §49 recorded "API not running" at the last deploy [A] |

**How the storefront will reach it [A: owner decision]**

* **Option A (recommended)**: a Next.js standalone server on the same VPS (`127.0.0.1:7190`)
  behind the nginx vhost for the storefront host. nginx proxies `/api/*`, `/media*`,
  `/sitemap*.xml` and `/robots.txt` to the API. The Next server calls the API over loopback.
  Everything is same origin: host-only cookies, a readable CSRF cookie, no CORS preflights, and
  correct per-client rate limiting through `TRUST_PROXY=loopback`.
* **Option B**: the storefront on another host; Next rewrites `/api/*` to the public API host.
  This needs the API exposed over TLS, and rate limiting then sees the proxy's IP.
* **Option C**: the browser calls `api.` cross-origin. This needs
  `COOKIE_DOMAIN=.clearwoodfurnitures.shop` so the CSRF cookie is readable, and `Retry-After` is
  hidden because only `X-Request-Id` is exposed.

Whichever option is chosen, the backend `.env` must list the storefront origin in
`CORS_ORIGINS` (browsers send `Origin` even on same-origin POSTs, and an unlisted origin gets 403
`CORS_ORIGIN_NOT_ALLOWED`) and set `WEB_ORIGIN`, `COOKIE_DOMAIN`, `SITEMAP_BASE_URL` and the media
base. Nothing is assumed in code: every host is an environment value.

## 5. Main public API domains (119 routes) [V]

| Domain | Routes | Examples |
| --- | ---: | --- |
| System | 8 + settings 1 + navigation 1 | `/version` (driver capabilities), `/settings/public`, `/navigation/{key}`, `/robots.txt`, `/sitemap*.xml` |
| Catalog | 20 | tree, category detail/landing, products listing (+facets), PDP, gallery, options, price, related, batch, curated rails, collections, filters, resolve, view beacon |
| Search | 3 | `/search`, `/search/suggest`, `/search/click` |
| Pricing / shipping | 4 | quote, validate-coupon, serviceability, pincode lookup |
| Cart | 15 | read, summary, items CRUD, save-for-later, move, reorder, pincode, coupon, validate, merge |
| Wishlist + recently viewed | 13 | lists, items, move to cart, share / shared view |
| Customer auth | 13 | register, login, OTP, refresh, logout, me, password flows |
| Account | 16 | addresses (6), orders (10: list, detail, timeline, shipments, documents, invoice, cancel; returns ×3 frozen) |
| Checkout / tracking | 9 | init, get, patch, place, verify, abandon; `/orders/track`; `/track/shipments/{awb}`; webhook (never called) |
| Content | 16 | home, pages, banners (+beacons), announcement, FAQs, FAQ groups, help (tree/category/article/helpful), stores, testimonials, enquiries |

Every route, schema, guard, limiter and cache header is listed in blueprint §D.

## 6. Admin capabilities that feed the storefront [V]

* Products: every field, variants and matrix, gallery with roles (PRIMARY, **HOVER**, GALLERY,
  LIFESTYLE, DIMENSION_SHEET, VIDEO, 360), variant or colour scoping, focal point and alt text,
  inventory through the ledger, publish or schedule, relations, merchandising flags, badges, SEO.
* Categories (tree, kind, visibility, menu flags, curated order, media, SEO) and collections
  (manual or rule-based, time windows, media).
* Pricing: rules, tiers, price lists, discount rules, coupons, customer groups, delivery zones and
  rates, pricing settings.
* Content: CMS pages with a 22-block builder, banners, announcements, FAQs, help centre,
  testimonials, stores, all five menus, site settings, sitemap rebuild.
* Search synonyms, enquiries, order operations.

It **cannot**: create reviews, brand pages, lead-form fields or a configurator, or change the COD
limit (the env value wins).

## 7. Storefront capabilities to build

| Journey | Capability (backend-backed) |
| --- | --- |
| Discover | CMS home (fallback composition when empty), mega menu from `MAIN`, category landings and PLPs, collections, curated rails, search with typeahead |
| Evaluate | premium cards, PDP gallery and lightbox, variant picker (option matrix), authoritative price, availability, lead time, delivery by pincode, specs, dimensions, care, warranty, FAQs, related rails, recently viewed |
| Decide | wishlist (guest + customer, multiple lists, share), add to cart with a mini cart |
| Purchase | cart (issues, auto-fix, price changes, coupon, pincode, save for later), checkout with contact, address, review and **only the payment methods the API advertises**, place order, confirmation |
| Return | account (profile, addresses, orders, timeline, shipments, invoice, cancel), guest order tracking, AWB tracking |
| Support | FAQ, help centre, stores, CMS policy pages, lead-form enquiries (home interiors, bulk order, partner, contract work), WhatsApp and phone from settings |

Not built, because the backend lacks it: reviews, newsletter signup, brand pages, product
configurator, customer returns, back-in-stock alerts, online payment (until Razorpay is enabled).

## 8. Admin → backend → storefront data flow [V]

| Admin write | Backend path | Cache / index / event | Public read | Storefront |
| --- | --- | --- | --- | --- |
| Product edit / publish | `catalog-admin` services → MySQL (optimistic lock, publish gate) | `product.changed` → search doc, listing index, `sf:*` and `cms:page:` invalidation | listing, search, PDP, sitemap | card / PDP after ≤ 60–120 s |
| Gallery (primary, order, remove, hover) | `product-media.service` + `MediaUsage` | targeted invalidation (`sf:pdp:{slug}`, listings, CMS pages) | card image, PDP gallery, `/gallery` | new image after ≤ 120 s |
| Price / rule / tier | pricing admin → engine config | `pricing.changed` → re-price index (reconciler for time windows) | card price, PDP breakdown, cart quote | display only; cart is live |
| Inventory | ledger (compare-and-set) | `inventory.changed` → cached grids | `inStock`, `stockStatus` | availability line |
| Category | category service (path recompute, effective visibility) | `category.changed` → tree, navigation, storefront caches | tree, landing, listings, navigation | navigation and PLP after ≤ 60–300 s |
| Collection | rules evaluated by the reconciler | `collection.changed` | collections list and detail | ≤ 60 s |
| Featured / new arrival | flags + `featuredUntil` + `new_arrival_days` | reconciler on the clock | card flags, `/catalog/featured`, rule categories | ≤ 60 s |
| CMS page / home | publish gate (`PAGE_NOT_PUBLISHABLE`) | `cms:page:` per slug × group × device | `/content/home`, `/content/pages/{slug}` | block renderer after ≤ 300 s |
| Navigation / banner / announcement / FAQ / help / stores / settings | CMS services | `nav:`, `cms:*` | `/navigation`, `/content/*`, `/settings/public` | ≤ 300 s |

The storefront window is its own server cache, matching the backend's `max-age`. An optional
`/_cw/revalidate` hook makes changes immediate (G23). Cart, checkout and account are never cached.

## 9. Authentication and session model [V]

* **Separate customer realm**: its own secrets, audience `clearwood-web`, and cookies on path `/`:
  * `cw_cus_at` (httpOnly, **max-age = access TTL of 15 min**, so the cookie disappears at expiry)
  * `cw_cus_rt` (httpOnly, 30 days, rotated on every refresh; replaying a used token revokes the
    whole family → `TOKEN_REUSE`)
  * `cw_cus_csrf` (readable, 30 days)
  * guest cart `cw_cart` (httpOnly, signed, 30 days)
* **CSRF**: required on writes **only when a customer cookie is present**: echo `cw_cus_csrf` in
  `X-CSRF-Token`. Guests need no header. A `Bearer` header is exempt, but the storefront never
  uses Bearer.
* **Merge**: register, login and OTP verify adopt the guest cart server-side and clear `cw_cart`.
  `POST /cart/merge` repeats this idempotently. **Refresh does not merge.**
* **The silent-guest trap**: `optionalAuth` treats a missing or expired access cookie as a guest,
  with no 401. After 15 minutes, cart and wishlist calls would silently hit a fresh guest cart.
* **Storefront session design**:
  * Treat a readable `cw_cus_csrf` as "a session may exist".
  * Keep the access expiry in memory (from `tokens.expiresIn`).
  * Refresh (empty-body `POST /auth/refresh`) before any customer or optional call when less than
    60 s remain, on boot and on `visibilitychange`, all under a single-flight Web Lock with
    `BroadcastChannel` so tabs share the result.
  * After a refresh that followed a gap, call `POST /cart/merge`.
  * On `TOKEN_REUSE` or a failed refresh, sign out cleanly with a message.
* **Never**: store tokens in JavaScript storage, send `refreshToken` in a body (refused in
  production), refresh on the server, or forward customer cookies from server components.
* **Capabilities**: `/version` reports `drivers.otp` and `drivers.mail`. Hide OTP login when the
  OTP driver is `log`, and forgot-password and email verification when the mail driver is `log`.
  Password login and registration always work.

## 10. Media architecture

**What the backend returns [V]**

| Shape | Where | Usable |
| --- | --- | --- |
| `ProductImageDto` (`url` + `sources[{label, format, url, width, height}]` + blurhash, LQIP, dominant colour, focal point, alt) | card `image` (PRIMARY only; SMALL + MEDIUM), PDP `gallery` (no role), cart lines | yes |
| `GalleryItemDto` (the same plus `role`, `variantId`, `attributeValueId`, `deviceTarget`) | `/catalog/products/{slug}/gallery` | yes: the PDP source of roles and variant imagery |
| CMS `mediaDto` (`url` = the original file's URL; `sources[{label, path, …}]` with **storage paths, no URLs**) | hydrated CMS blocks, page `seo.ogMedia`, `heroMedia` | the original URL only (G2) |
| `*MediaId` only | category icon, banner and mobile banner; collection image and banners; `/content/banners`; swatch images; navigation icons; `seo.og_default_media_id` | **not renderable** (G1) |

**Storefront rule**: one central resolver, `lib/media`, is the only code that reads these
shapes. It normalises them into a single `Image` type (candidates, intrinsic size, placeholder,
focal point, alt). It **never builds a URL from a key, path or ID**. A reference with an ID only
resolves to `null` (typographic or colour fallback) and raises a development warning naming the
contract gap. Rendering uses one `<ResponsiveImage>` (`<picture>`, WebP/AVIF sources, intrinsic
size, `sizes`, lazy by default, `fetchpriority` for the LCP image, LQIP or dominant-colour
placeholder). Next's image optimizer is not used, because the backend already makes renditions.

**Secondary image**: admins can set a HOVER image and `/gallery` returns it, but cards do not.
The card crossfade waits for BC-2. Until then there is a subtle scale on hover, and no per-card
gallery calls.

## 11. Pricing architecture [V]

* **One engine** (`pricingEngine.calculate`, 12 fixed steps from base price to rounding) produces
  a `PriceBreakdown` whose components always sum exactly. Money is integer paise, rates are basis
  points.
* **Listing filter and sort** use the indexed default-group price. **Card display** is the
  caller's group unit price for the default variant. Every list carries `pricingBasis`.
* **PDP**: full breakdown for the selection, quantity, pincode and coupon. `/price` recomputes for
  a new selection.
* **Cart**: re-quoted on every read, with `priceChanges` for drift. **Checkout**: re-quoted, a
  `quoteHash` and `PRICE_CHANGED` (409) at place. **Orders**: the breakdown is frozen.
* **The storefront** displays API numbers, formats paise as ₹ with the vendored `formatINR`, shows
  savings from `savingsPaise`/`savingsPercentBp` (when `pricing.show_savings_badge`), and shows
  "inclusive of taxes" per `pricing.prices_include_tax`. It never sums, discounts, taxes, applies
  thresholds or sends an amount (place-order bodies are strict).

## 12. Catalog architecture [V]

* **Categories**: a materialised-path tree (depth ≤ 4) whose visibility is effective through its
  ancestors. Kinds: STANDARD, ALL, SPECIAL_COLLECTION, MAKE_YOUR_OWN, NEW_ARRIVALS (rule
  categories judged in SQL), INTERIOR_SOLUTION, and SERVICE (shows an enquiry form, not a grid).
* **Listing**: one parameterised SQL statement per page (filters, sort, pagination, total, price
  bounds). Facet counts are self-excluding, and zero-count values stay present but disabled.
  Multi-value parameters must be **comma-separated** (`hpp` keeps only the last repeated key).
* **Visibility**: PUBLIC, CATALOG_ONLY, SEARCH_ONLY or HIDDEN. Only `ACTIVE` products with
  `publishedAt ≤ now` appear.
* **Collections**: MANUAL or AUTOMATIC (rule DSL compiled to a Prisma filter), with time windows.
* **Slug renames** write 301 redirects, served by `/catalog/resolve`, which looks up the **last
  path segment** as product, then category, then collection.
* **Search**: SQL driver with synonyms, typo tolerance and popularity; suggestions cached 60 s.
* **Canonical URL scheme** (sitemap, canonicals, resolver): `/products/{slug}`, `/{categorySlug}`,
  `/collections/{slug}`, `/{pageSlug}`, `/help/articles/{slug}`. The navigation service
  disagrees and emits `/c/{slug}` (G3, BC-4).

## 13. CMS architecture [V]

* **Pages** hold ordered blocks from the shared registry (22 types). Each type has a Zod config and
  a stricter publish schema, and declares where its media and references live. The HTML in
  RICH_TEXT, CUSTOM_HTML and help articles is sanitised with an allowlist **at write time**.
* **Rendering**: `/content/home` and `/content/pages/{slug}` return `RenderedPage` (SEO,
  `heroMedia`, `pricingBasis`, `blocks[{type, config, data}]`). `data` is hydrated in a fixed
  number of queries: product cards, collections, categories with icons, FAQs, testimonials,
  stores, brands and media. Output is cached per slug × customer group × device, where device is
  DESKTOP or MOBILE, taken from `?device=` or else the user-agent.
* **Unknown block types** are filtered out by the backend. The storefront renderer also skips any
  type it has no component for (version skew) and logs it in development. NEWSLETTER_SIGNUP
  renders nothing because there is no endpoint.
* **Production** has a published HOME page with **zero blocks**, and 8 system pages (about,
  contact, privacy, terms, shipping, cancellation, warranty, care guide).
* **Other content**: navigation (MAIN, FOOTER_PRIMARY, FOOTER_SECONDARY, TOP_BAR; MOBILE is not
  seeded), banners (9 placements, IDs only), announcement (user-agent only), FAQs (visibility plus
  product and category targeting), help centre, stores, testimonials, public settings (contact,
  social, USP, SEO defaults, pricing and catalog display flags).

## 14. Cart, wishlist and checkout architecture [V]

* **Cart**: `lineKey` identity (re-adding increments the quantity), live breakdown, issues with
  severities, `validate?autoFix`, save for later, move to wishlist, coupon, pincode delivery and
  COD. **The cart never reserves stock**; checkout does. `POST /cart/items` takes an
  Idempotency-Key.
* **Wishlist**: guest and customer; up to 10 lists × 200 items; price-drop flags; public share
  token; move to cart.
* **Checkout**:
  * `init` accepts a guest contact, an inline or saved address, notes and a gift message; it
    reserves stock and coupons for 20 minutes.
  * The session re-quotes, exposes `priceChanged`, advertises `methods[]` with `isAvailable` and
    `unavailableReason`, and sets `codAvailable` and `expiresAt`.
  * `place` needs an Idempotency-Key and a strict body, and returns `requiresPayment`, `keyId` and
    `providerOrderId`.
  * `verify` applies only when Razorpay is advertised available. The webhook is the source of truth.
* **Today**: only COD is available, capped by `COD_MAX_ORDER_PAISE` (default ₹50,000, [A]
  production value). Above the cap **no method is available**, so the storefront shows an honest
  assisted-order path (call, WhatsApp, `bulk-order` enquiry) instead of a dead or fake payment
  button.
* **Orders**: `CW/{FY}/{000001}` (contains `/`, so it is encoded as `%2F`), timeline, shipments,
  invoice, and cancel (the backend decides; 409 is handled). Guest tracking returns city-level data
  only.

## 15. Current backend gaps and proposed changes

Full list: blueprint §W (G1–G32). Changes the storefront needs, each **minimal, additive and
backward compatible**, to be made and tested in the backend repo by its owner, never from the
storefront session:

| ID | Change | Unblocks | Without it |
| --- | --- | --- | --- |
| BC-1 | CMS `mediaDto`: add `url: storage.url(variant.path)` to every source; resolve the top-level `url` through `storage.url(row.path)` | responsive CMS imagery (hero, banners, image-with-text) | original file only (heavy); flagged |
| BC-2 | Add `hoverImage: ProductImageDto \| null` to `ProductCardDto` (first HOVER by position, in the same card query) and optionally LARGE in card renditions | hover crossfade; sharp retina grids | subtle scale, MEDIUM images |
| BC-3 | Hydrate media objects beside existing `*MediaId` fields (category icon and banners, collection image and banners, `/content/banners`, swatches, navigation icons, default OG), batch-loaded | category and collection heroes, banner placements, wood-finish swatches, OG images | typographic heroes, colour swatches, static OG |
| BC-4 | `navigation.service` CATEGORY URL `/c/{slug}` → `/{slug}` | one URL scheme | storefront builds from `categorySlug` and 301s `/c/*` |
| BC-5 | Optional trusted-SSR exemption from the global limiter (loopback + secret header); key `cart-write` and `product-view` by cart session or customer instead of IP; review limits for carrier NAT | reliable SSR and add-to-cart under load | request budget + shared cache; risk stays **high** |
| BC-6 | Sitemap: products filtered by live visibility and `publishedAt`; categories by effective visibility | clean sitemap | soft-404 URLs in the sitemap |
| BC-7 | `Cache-Control: private` + `Vary: Cookie` when a customer is authenticated | safe CDN later | never put a shared cache in front of personalised API calls |
| BC-8 (optional) | `deviceVisibility` on rendered blocks + `device=ALL`; `device` on `/content/announcement` | one cached home for all devices | cache split by device class |
| BC-9 (optional) | `cancellable` on `OrderDto`; pricing audience on `/auth/me`; public seller legal details | exact UI hints and disclosures | status hint + graceful 409 |

**Configuration and data owned by the owner**:

* Production `.env`: storefront origin in `CORS_ORIGINS`, plus `WEB_ORIGIN`, `COOKIE_DOMAIN`,
  `SITEMAP_BASE_URL`, media base, `TRUST_PROXY=loopback`, `AUTH_COOKIE_SECURE=true`.
* Local stack: add `http://localhost:3001` to `CORS_ORIGINS`.
* Admin navigation: fix the footer URLs (`/about` → `/about-us` and so on; `/returns` has no page).
* Confirm the seeded testimonials and stores are real.
* Decide how to handle payment and the COD cap.

## 16. What must never be hardcoded

* Any product, category, collection, brand, SKU, price, compare-at price, discount, badge word,
  stock number, lead time, delivery ETA, rating, image or description.
* The category tree, menus, footer links, top bar, announcement, banners, homepage or CMS
  sections, FAQs, help articles, stores, testimonials.
* Contact details (phone, WhatsApp, email, address, hours, GSTIN display), social links, USP
  lines, SEO title template and default description.
* Tax rates, the free-shipping threshold, minimum order value, COD availability and limit, payment
  methods, coupon rules, page sizes, the new-arrival window, cancellability.
* Lead-form keys (they come from navigation items, category `leadFormKey` or blocks), redirects
  (from the resolver), sitemap and robots content (proxied from the API).
* Media hosts or URL patterns (URLs come from the API; hosts come from env only for CSP).

**Allowed to be static**: application routes (`/products/[slug]`, `/search`, `/cart`,
`/checkout`, `/account/*`, `/help`, `/faq`, `/stores`, `/track-order`, `/collections`), UI and
system-state copy, design tokens, the provisional wordmark until a logo exists, formatting rules
(₹, mm → cm/in, IST dates), the reserved-route list, and links to the backend's protected **system
page** slugs (`terms-and-conditions`, `privacy-policy`, `shipping-policy`, `cancellation-policy`)
from checkout and legal notes.

## 17. What must be dynamic (and from where)

| UI | Source |
| --- | --- |
| Header menus, mega menu, top bar | `/navigation/MAIN`, `/navigation/TOP_BAR` |
| Announcement | `/content/announcement` |
| Footer | `/navigation/FOOTER_*`, `/settings/public`, `/content/stores` |
| Home | `/content/home` (fallback built from `/catalog/*` rails and the tree, hidden when empty) |
| Category and collection pages | landing + listing + collections endpoints |
| PDP | PDP + `/gallery` + `/content/faqs?productSlug=` + `/price` + `/options` |
| Search | `/search`, `/search/suggest` |
| Cart, wishlist, checkout, account | their endpoints, live |
| CMS pages, FAQ, help, stores | `/content/*` |
| SEO | API `seo` fields, `jsonLd`, settings templates, proxied sitemap and robots |
| Feature availability | `/version` drivers, checkout `methods[]`, public settings flags |

## 18. Recommended Next.js architecture

Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4: the same toolchain as the
admin, run as a **Node server** (not a static export).

```
src/
  app/
    (shop)/layout.tsx              header + footer shell (server; cached settings, menus, announcement)
    (shop)/page.tsx                home: CMS renderer or fallback
    (shop)/[slug]/page.tsx         category → CMS page → resolver 301 → 404
    (shop)/products/page.tsx, (shop)/products/[slug]/page.tsx
    (shop)/collections/page.tsx, (shop)/collections/[slug]/page.tsx
    (shop)/search/page.tsx         dynamic, noindex
    (shop)/faq, help/[...], stores, track-order
    (personal)/cart, checkout, checkout/confirmation, wishlist, wishlist/shared/[token], account/[...]
    _cw/revalidate/route.ts        storefront endpoints never under /api (nginx sends /api to the backend)
    not-found.tsx, error.tsx, global-error.tsx
  proxy.ts                         device class for CMS caching; /c/* and nested-path 301s
  lib/api/                         server client (anonymous, cached, loopback) · browser client
                                   (same-origin, CSRF, idempotency, session single-flight) ·
                                   endpoints registry · error → message map
  lib/media/                       the only media resolver
  lib/seo/, lib/urls.ts, lib/format/
  features/{catalog,pdp,search,cart,wishlist,checkout,account,cms,content}/
  components/{ui,layout}/
  contracts/shared/ + contracts/manifest.json + route-inventory.json   (vendored, read-only, pinned)
```

* **Server components** render everything anonymous and cacheable. Client components are small
  islands for interaction.
* Personal pages render in the browser against same-origin `/api` with `no-store`.
* Server fetches **never** carry cookies, so a shared cache cannot leak personal prices.
* Cache Components (`"use cache"`, `cacheLife`, `cacheTag`) if the Phase 0 spike confirms them;
  otherwise `fetch` with `revalidate` and tags. React `cache()` deduplicates within a request.

## 19. Performance strategy

* **Server caching**: settings and menus 300 s, CMS 300 s, listings 60 s, PDP 120 s; search is
  dynamic.
* **SSR fan-out**: at most 3 parallel API calls per page beyond the cached layout.
* **Browser request budget**: at most 2 API calls on a catalog page for a fresh visitor (cart and
  wishlist badges only once a local hint exists; lazy recently viewed; one view beacon; no search
  prefetch).
* **Budgets** in CI: LCP ≤ 2.5 s mobile p75, CLS ≤ 0.05, INP ≤ 200 ms, initial JS ≤ 150 KB gzip on
  catalog routes (≤ 220 KB on cart, checkout and account), CSS ≤ 35 KB, fonts ≤ 160 KB.
* **Code**: backend renditions + `sizes` + LCP priority; route-level splitting; forms and Zod only
  on form routes; no motion or carousel libraries. The backend does all filtering, sorting and
  paging.

## 20. Responsive strategy

* Mobile-first. Targets: 320, 375, 390, 412, 768, 820, 1024, 1280, 1366, 1440, 1920.
* Product grid: 2 columns below 768, 3 from 768, 4 from 1280. Containers: 1280 (text) and 1440
  (grids).
* Desktop from 1024: mega menu, filter sidebar, two-column PDP with a sticky buy panel.
* Smaller screens: drawer navigation with drill-down, filter bottom sheet, swipe gallery, sticky
  buy bar, WhatsApp button above it.
* Art direction for hero MOBILE and DESKTOP renditions; 44 px tap targets; safe areas.
* **No horizontal overflow**, tested as `scrollWidth - documentElement.clientWidth ≤ 0` at every
  width.

## 21. SEO strategy

* `generateMetadata` from API `seo` data: the backend title template, absolute canonicals on the
  backend's URL scheme, and description fallbacks.
* `noindex` for search, wishlist, filtered, sorted or paged listings, `noIndex` pages and
  non-production builds. The backend robots.txt already disallows cart, checkout and account.
* Structured data:
  * PDP: the backend `jsonLd` (Product, Offer, BreadcrumbList) with URLs made absolute;
    AggregateRating only when `ratingCount > 0`, which never happens in production.
  * Home: Organization + WebSite with a SearchAction.
  * Category and collection pages: BreadcrumbList.
  * Stores: store markup only if the stores are confirmed real.
  * No invented claims.
* Sitemap and robots: proxied from the backend (`SITEMAP_BASE_URL` = storefront origin).
* Status codes: real 404s, resolver 301s, `/c/*` and nested-path 301s; `new-arrivals` canonical
  resolved [A].

## 22. Testing strategy (the admin's bar)

* **Contracts**: vendored and pinned by sha256; an endpoint-registry gate against the route
  inventory (method, path, auth, CSRF, idempotency); a gate that fails if a frozen or on-hold
  route is referenced; a test that server fetches never send `Cookie`.
* **Unit**: formatters, URL builders, the facet ↔ URL serialiser (CSV), the media resolver (never
  builds a URL; ID-only → null), the error map, the session refresh state machine.
* **Component** (Vitest, Testing Library, MSW, axe): cards, price, variant picker, facets, cart,
  forms (422 mapping), menus and dialogs by keyboard, every CMS block from fixtures, unknown block
  skipped.
* **E2E against a fake API** (deterministic): empty catalog; 401, 403, 404, 409, 413, 415, 422,
  429 and 5xx; offline; expired session; `PRICE_CHANGED`; no payment method.
* **E2E against the real local backend** (admin `local-stack`, `SEED_DEMO=true`, Edge + Pixel 7):
  browse → PDP → cart → guest COD order → confirmation → track; login merge; **session kept past
  the 15-minute access expiry with the cart intact**; wishlist share; search; enquiry; an admin
  edit through the admin API visible on the storefront after the cache window.
* **Quality gates**: responsive screenshots at all 11 widths; axe on every state; keyboard
  journeys; reduced motion; Lighthouse CI and bundle budgets; SEO assertions (titles, canonicals,
  robots, 404 and 301 statuses, sitemap via the storefront host); CSP violations; no tokens in
  storage.

---

## Confirmation

**WHEN AN ADMIN USER CHANGES DATA THROUGH THE ADMIN PANEL, THE STOREFRONT WILL READ THE UPDATED
BACKEND STATE AND REFLECT IT WITHOUT REQUIRING A FRONTEND CODE CHANGE, WHERE THAT CAPABILITY IS
SUPPORTED BY THE BACKEND.**

What that means in practice:

* **Timing**: catalog and CMS changes appear within the storefront cache window (60–300 s,
  matching the backend's own caching), or immediately after a `/_cw/revalidate` call. Cart,
  checkout and account are always live.
* **Where the backend does not yet expose the data, the storefront shows nothing rather than
  inventing it**: category, collection and banner-placement images (G1 / BC-3), card hover images
  (G6 / BC-2) and responsive CMS renditions (G2 / BC-1). Each appears automatically once its
  backend change ships, with no storefront redesign.
* **Admin-authored links must point at the storefront's real URLs.** For example, the seeded
  footer URLs must be corrected in the admin navigation editor (G4).

Next step: Phase 0 in [STOREFRONT_BLUEPRINT.md §Z](STOREFRONT_BLUEPRINT.md): scaffold, contract
vendoring pinned to the deployed commit, API clients, session single-flight, the media resolver,
and spikes. Before or during Phase 0, the owner answers blueprint §X.2, above all the deployed
commit, the storefront host and topology, the media storage, and the payment and COD plan.
