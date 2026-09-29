# ClearWood Furnitures — Customer Storefront Blueprint (Phase 1)

> Phase 1 output: reconnaissance, contract mapping, UX strategy, architecture and plan.
> **No storefront code has been written.** This folder (`frontend_clearwood`) is where the
> storefront will be built in a later session.
>
> Analysed on 2026-09-28 against:
>
> | Source | Location | State |
> | --- | --- | --- |
> | Backend (source of truth) | `../clearwood-backend-repo` | `main` @ `c553f92`, clean; 3 local commits ahead of `origin/main` (`3a81325`), not pushed |
> | Admin | `../admin_clearwood` | `main` @ `6bc343a`, 6 uncommitted files; pinned contracts = backend `c553f92`, 437 routes (318 admin, **119 non-admin**) |
> | Earlier storefront prototype (React + Vite, stale) | `../New folder (4)/clearwood/frontend/web` | reference only, predates the current backend contracts |
> | Planning history | `../ClearWood_recovered` | original 17-prompt programme; no reference website was ever given |
>
> Production state could **not** be checked from this workstation: the corporate proxy answers
> `403` for `api.clearwoodfurnitures.shop` and breaks TLS to the other hosts. Every production
> statement below is therefore marked as an assumption.

## 0. How to read this document

Every recommendation is tagged:

| Tag | Meaning |
| --- | --- |
| **[V]** | **Verified from existing code**: read in the backend/admin source or the pinned route inventory (path given) |
| **[R]** | **Recommended design/UX decision**: a decision made in this plan |
| **[G]** | **Backend gap**: the backend does not support it; never fake it in the frontend (IDs in §W) |
| **[A]** | **Assumption that needs confirmation** by the owner (collected in §X.2) |

Backend paths are relative to `clearwood-backend-repo/`; admin paths to `admin_clearwood/`.
The backend constitution (`docs/PROJECT_CONTEXT.md`, 2,707 lines, 50 sections) and
`docs/ROADMAP.md` are the most important documents to reread during implementation.

---

## Executive summary: the 20 facts that shape the storefront

1. **[V]** ClearWood is a premium Indian D2C furniture brand. Its USP is 100% in-house
   manufacturing in its own Bengaluru workshop, and it sells made-to-order and "Make your own"
   ranges. Money is always integer paise; rates are basis points (`PROJECT_CONTEXT §1, §5`).
2. **[V]** The backend is complete for a storefront: listing with facets, PDP, option matrix,
   galleries, search and suggest, guest and customer carts, wishlists, addresses, checkout, orders,
   tracking, CMS (22 block types), navigation, FAQ, help centre, stores, enquiries, sitemap and robots.
   It exposes **119 non-admin routes** [V `contracts/route-inventory.json`].
3. **[V]** The original plan put the storefront in `frontend/web` (React + Vite). That code was never
   finished and is not in the deployed repo. The storefront is a **new app**.
4. **[V]** **Production has no catalog and an empty homepage.** It was seeded with `SEED_DEMO=false`,
   so no products, brands, banners or home blocks exist. What does exist: settings, 111+160
   categories, 5 automatic collections, menus, FAQs, a help centre, 8 testimonials, 2 stores and 9
   system CMS pages (`ROADMAP.md`, `prisma/seed.ts:65-139`). Every page must look deliberate
   when it is empty.
5. **[V]** **No real product photography or logo exists.** Demo images are placeholder rasters
   composed by sharp at 1200×900 (`prisma/seed/media-assets.ts`). The admin brand mark is a
   "CW" monogram (`admin src/components/patterns/app-shell/brand.tsx`).
6. **[V]** **Online payment (Razorpay) is on hold.** Checkout offers cash on delivery only, and COD
   is capped by `COD_MAX_ORDER_PAISE`, default **₹50,000** (`checkout.service.ts:825-895`).
   With the default, **an order above ₹50,000 cannot be placed at all** [A: production value].
7. **[V]** SMS/OTP and SMTP are on hold, so OTP login, forgot-password and email verification are not
   deliverable in production. `GET /api/v1/version` exposes `drivers.otp` and `drivers.mail`,
   and the storefront can hide those flows from that code-backed signal.
8. **[V]** Customer returns are frozen (`FEATURE_CUSTOMER_RETURNS=false` returns 404), and there is
   deliberately no returns-policy page (`prisma/seed/38-pages.ts`).
9. **[V]** **The URL scheme conflicts inside the backend.** The sitemap, SEO canonicals and the slug
   resolver put categories at **`/{slug}`**, but the navigation service emits **`/c/{slug}`**
   (`services/navigation.service.ts:18-31`). PDP breadcrumbs use the nested path
   (`/sofas/fabric-sofas`). Products live at `/products/{slug}`, collections at
   `/collections/{slug}`, CMS pages at `/{slug}` and help articles at `/help/articles/{slug}`.
10. **[V]** **Many public DTOs return media IDs without URLs**: category banner and icon,
    collection image and banner, banner-placement media, swatch images, navigation icons and the
    default OG image. **No public endpoint resolves a media ID** [G1]. Product cards, galleries and
    hydrated CMS blocks do carry URLs.
11. **[V]** CMS-hydrated media returns rendition **`path`** (a storage key), not a URL, and returns the
    stored `url` column instead of a driver-resolved URL (`pageRenderer.service.ts:77-99`) [G2].
12. **[V]** A product card carries **only the PRIMARY image** in SMALL (320) and MEDIUM (640)
    renditions (`storefront.repository.ts:175-193`). No hover image and no LARGE rendition [G6].
13. **[V]** **Rate limits are strict and per IP.** The global limit is 120 requests per minute per IP
    on `/api`. The named limiters for cart add, product-view beacon, pincode lookup, coupon,
    checkout, order tracking and enquiry allow **10 per minute** each (`middleware/authRateLimit.ts`).
    Server-side rendering from one Node process looks like one IP, and mobile carrier NAT shares
    IPs [G5]. This is the biggest operational risk.
14. **[V]** **Session expiry is silent.** `optionalAuth` treats a missing or expired access cookie as
    a guest (`middleware/optionalAuth.ts`). The customer access cookie lives 15 minutes, so after
    that a signed-in shopper's cart and wishlist calls quietly become guest calls. The storefront
    must refresh proactively (§N.4).
15. **[V]** Hydrated CMS pages, listings and PDPs vary by customer group and, for CMS, by device
    (user-agent). Listing, PDP and landing responses send `Cache-Control: public, max-age=60/120`;
    CMS sends `public, max-age=300`, with a weak ETag and no `Vary` (`storefront.controller.ts:48-62`,
    `cms.controller.ts:53-64`).
16. **[V]** The `hpp` middleware keeps only the last value of a repeated query key. Multi-value
    filters **must be comma-separated** (`attributeValueIds=a,b`), never repeated keys (`app.ts:103`).
17. **[V]** CSRF is double-submit and applies **only when a customer cookie is present**. Guests need no
    CSRF header; signed-in writes must echo `cw_cus_csrf` in `X-CSRF-Token` (`modules/auth/csrf.service.ts`).
18. **[V]** No reviews, newsletter, brand-listing, configurator (Prompt 11) or lead-form field
    definitions (Prompt 10B) exist. Production ratings are always 0.
19. **[R]** **Stack:** Next.js 16 App Router + React 19 + TypeScript + Tailwind CSS 4, matching the
    admin's toolchain. Run it as a Node server (not a static export) on the same VPS behind nginx,
    and proxy `/api` and `/media` same-origin. Render catalog and CMS on the server with a shared
    cache; render personal areas (cart, account, checkout) in the browser.
20. **[R]** **Visual direction:** the backend's own tokens (`shared/tailwind-preset.cjs`): ivory
    `#FAF7F2`, cream `#F2ECE3`, ink `#1E1A16`, clay-dark `#8F4A2B` CTAs, walnut, sage, Fraunces
    display with Inter text. Use them in an editorial, spacious layout with restrained motion.

---

## A. Current repository architecture

### A.1 Backend: `clearwood-backend-repo` [V]

| Aspect | Fact |
| --- | --- |
| Layout | npm workspaces: `backend/` (Express 4 + TypeScript + Prisma), `shared/` (Zod schemas, const-union enums, DTO types, money utils, CMS block registry, Tailwind token preset), `infra/` (PM2 + runbook), `docs/`, `scripts/` |
| Runtime | Node ≥ 20, MySQL 8 (`clearwood_prod` on a VPS), Redis 7 (shared cache + rate limits), PM2 cluster ×4 on `127.0.0.1:7180` (`infra/ecosystem.config.cjs`) |
| Layering | routes → controller → service → repository (R1); Zod on every input, 422 on failure (R2) |
| Envelope | `{success:true,data,meta}` / `{success:false,error:{code,message,details,traceId}}`; `traceId` = `X-Request-Id` (R3) |
| Drivers | cache (memory/redis), storage (local/s3), mail (log/smtp), payment (mock/razorpay), OTP (log/sms/whatsapp), search (sql; Meili stub), shipping (manual/mock/shiprocket-UNVERIFIED) |
| Tests | 1,157 tests in 81 files (1,152 pass, 5 skip) per `admin docs/CURRENT_STATE.md` |
| Docs | `docs/PROJECT_CONTEXT.md` (constitution), `docs/ROADMAP.md`, `docs/api/*.http` (REST Client flows incl. `07-storefront.http`, `08-cart.http`, `09a-orders-payments.http`, `10a-cms.http`), `/docs` Swagger, `/openapi.json` (172 routes still undocumented — `docs/openapi-debt.json`) |
| Deploy notes | `infra/README.md`; `PROJECT_CONTEXT §49`: last recorded VPS deploy `0e82ab3`; at that time "no PM2, no Redis, API not running" [A: current state] |

Contract drift between `0e82ab3` (last recorded deploy) and `c553f92` (HEAD) touches **admin-only**
shared schemas (role codes, admin password set, CMS admin filters, menu-column max). The customer-facing
contracts are unchanged in that range [V `git diff 0e82ab3 HEAD -- shared/src`].

### A.2 Admin: `admin_clearwood` [V]

| Aspect | Fact |
| --- | --- |
| Stack | Next.js 16.3.6 (App Router, `output:'export'`), React 19.3, TypeScript 5.9, Tailwind 4.3, radix-ui 1.6.7, TanStack Query 5, react-hook-form 7 + Zod 3.25.76 (pinned for shared-schema compatibility), lucide-react, sonner, `@fontsource-variable/inter` |
| Topology | static files served by nginx, same-origin `/api` proxy to the API (`docs/ADMIN_DEPLOYMENT_PLAN.md`, option A); dev uses Next rewrites (`next.config.ts`) |
| Contracts | `npm run contracts:sync -- --backend ../clearwood-backend-repo` vendors `shared/src` into `src/contracts/shared/` + `contracts/route-inventory.json`, pinned by `contracts/manifest.json` (sha256 per file); `contracts:check` fails on drift; `coverage:check` verifies every endpoint against the backend guard (auth, CSRF, idempotency, on-hold) |
| Security rules | all HTTP through one client; no tokens in browser storage; `localStorage` only via a preferences module; on-hold routes can never be called |
| QA bar | 354 unit/component tests (Vitest + Testing Library + MSW + axe), 14 fake-API e2e, 66 real-API e2e (desktop + mobile + axe), 1 real-429 e2e, bundle budgets (≤ 280 KB JS / 40 KB CSS gzip per page), `npm run verify` gate |
| Local stack | `local-stack/stack.ps1`: MySQL `127.0.0.1:3317`, Redis `6381`, **API on `127.0.0.1:7181`**, `SEED_DEMO=true`, `WEB_ORIGIN=http://localhost:3001`, `SITEMAP_BASE_URL=http://localhost:3001`; `CORS_ORIGINS` does **not** yet include `:3001` |

### A.3 This folder: `frontend_clearwood`

Empty. **[R]** It becomes a standalone Next.js repository, with no workspace link to the backend, and
vendors contracts the same way the admin does (§Y, §Z Phase 0).

---

## B. Backend capabilities (customer-relevant) [V]

| Domain | Capability | Key sources |
| --- | --- | --- |
| Catalog structure | Category tree (materialised path, depth ≤ 4, kinds `STANDARD/ALL/SPECIAL_COLLECTION/MAKE_YOUR_OWN/NEW_ARRIVALS/INTERIOR_SOLUTION/SERVICE`), effective visibility through ancestors, inherited attributes | `§11, §47`, `services/category.service.ts` |
| Listing | One SQL statement per page; filters: category (+descendants), collection, brand, attribute values, price, in-stock, made-to-order, customizable, new, featured, on-sale, rating, lead time; 9 sorts; offset pagination or opaque cursor; facets with self-excluded counts and disabled zero values; 10 price buckets | `§44`, `schemas/storefront.ts` |
| Pricing | Pure 12-step engine (base → price list → tier → adjustments → customisation → group → subtotal → discount rules → coupon → shipping → GST place-of-supply → rounding); `PriceBreakdown` invariant; card price per caller group; `pricingBasis` on every list | `§15, §45` |
| PDP | One-call payload: variants, option-availability matrix, gallery, full breakdown, specs by group, dimensions, warranty/care/assembly, delivery estimate by pincode, related + typed relation groups, SEO + JSON-LD | `modules/storefront/pdp.service.ts` |
| Media | Rendition ladder THUMB 160 / SMALL 320 / MEDIUM 640 / LARGE 1024 / XLARGE 1600 / MOBILE 750 / DESKTOP 1920 / SQUARE 800 (cover), WebP + source format (AVIF if `ENABLE_AVIF`), blurhash, LQIP data URI, dominant colour, focal point, alt text | `§13`, `shared/constants.ts` |
| Search | SQL driver: weighted scoring, synonyms, typo tolerance, popularity tie-break; suggest (60 s cache); click analytics; pages and help articles indexed | `§16, §30, §46` |
| Cart | Signed httpOnly guest cart `cw_cart`; deterministic `lineKey`; live re-pricing; issues (`OUT_OF_STOCK`, `INSUFFICIENT_STOCK`, `ABOVE_MAX_QTY`, `BELOW_MIN_QTY`, `UNAVAILABLE`, `NOT_SERVICEABLE`, `BELOW_MIN_ORDER_VALUE`, `TOO_MANY_LINES`, `PRICE_CHANGED`, `MADE_TO_ORDER`, `COUPON_INVALID`); `validate?autoFix`; save-for-later; move to wishlist; reorder; coupon; pincode; merge on login (server-side) | `§17`, `types/cart.ts` |
| Wishlist | Guest + customer, multiple lists (≤ 10 × 200), priority, notes, price-drop flags, public share token, move to cart | `types/cart.ts` |
| Addresses | Book (≤ 20), HOME/OFFICE/OTHER, SHIPPING/BILLING/BOTH, defaults, pincode autofill + serviceability | `schemas/cart.ts` |
| Checkout | Session with stock and coupon holds (`CHECKOUT_HOLD_MINUTES`=20), live re-quote, `priceChanged`, advertised payment methods with availability reasons, `place` (Idempotency-Key, strict body, no amounts), verify, abandon | `§18`, `types/order.ts:180-240` |
| Orders | `CW/{FY}/{000001}` numbers, frozen breakdown, timeline, shipments, invoice/documents, customer cancel, guest tracking (city-level only), AWB tracking | `§18-§19` |
| CMS | 22 block types with publish gate; hydrated in a fixed number of queries; cached per (slug, customer group, device); banners (9 placements), announcement, FAQ (8 visibilities, product/category targeting), help centre (tree, articles, helpful votes), testimonials, stores, navigation (5 keys), SEO (sitemap/robots/meta) | `§26`, `shared/src/cms/blockRegistry.ts` |
| Enquiries | Lead forms (`home-interiors`, `bulk-order`, `become-a-partner`, `contract-work`), honeypot `website`, accepted only while a live surface offers the key | `§47`, `schemas/enquiry.ts` |
| Auth | Separate customer realm; argon2id; rotating refresh with reuse detection; password + OTP flows; CSRF double-submit | `§12` |

---

## C. Admin capabilities relevant to the storefront [V]

From `admin docs/CURRENT_STATE.md §4` and `docs/ADMIN_CAPABILITY_MATRIX.md`, admins control:

| Area | What changes on the storefront, with no code change (R9) |
| --- | --- |
| Products | Name, slug (rename writes a 301 redirect), subtitle, short and long description, type, visibility (PUBLIC / CATALOG_ONLY / SEARCH_ONLY / HIDDEN), base and compare-at price, price note, dimensions, warranty, care, assembly, lead time, made-to-order, customisation flag, min/max qty, SEO fields, categories (primary + secondary, curated position), specs, variants (matrix, SKU pattern, per-variant price/stock/backorder), gallery (roles PRIMARY / HOVER / GALLERY / LIFESTYLE / DIMENSION_SHEET / VIDEO / THREE_SIXTY; variant or colour scoped; minimum 1024 px shortest side), relations (10 typed kinds), merchandising (featured until, new arrival, best seller, special collection, badge text/colour), scheduled publish |
| Categories | Tree, names, slugs, kind, lead-form key, active flag, menu flags/column, featured, descriptions, icon/banner/mobile banner, SEO, curated product order |
| Collections | MANUAL / AUTOMATIC (rule DSL), windows, image/banner, SEO title/description |
| Pricing | Price rules, tiers, price lists, discount rules, coupons, customer groups, delivery zones/rates/pincodes, pricing settings |
| Content | Pages (22-block builder, publish/schedule/expire), banners, announcements, FAQs, help centre, testimonials, stores, navigation (all 5 menus), site settings (contact, social, SEO defaults, feature toggles), sitemap rebuild |
| Search | Synonyms, reindex, popularity |
| Orders | Status, manual shipments, AWB, invoices (payments, refunds and courier on hold) |
| Enquiries | Queue, status, assignment, notes |

Things the admin **cannot** do (so the storefront must not expect them): edit ratings (no review
system), create a public brand page, define lead-form fields, run a product configurator, edit
`site.usp_lines` (stored as JSON but the settings API accepts scalars only — admin risk C3), or
change the COD limit (the env value wins, see G14).

---

## D. Complete public API map (119 non-admin routes) [V]

Source: `admin_clearwood/contracts/route-inventory.json` (pinned to backend `c553f92`), plus
controllers and DTOs. All paths below are under `/api/v1` unless they start with `/`.

**Legend:** Auth `pub` = public, `opt` = optional customer (anonymous allowed, personalised when
signed in), `cus` = customer required. `csrf` = `X-CSRF-Token` required **when a customer cookie is
present**. `rl:x` = named limiter, 10 requests / 60 s keyed per IP (+ identifier from
`email|identifier|phone|destination|token` in the body; `enquiry` is per IP only). `idem` = accepts an
`Idempotency-Key`. Cache `E` = Express default weak ETag (304 on `If-None-Match`) and no
`Cache-Control`; `P60` / `P120` = `public, max-age=60|120, stale-while-revalidate=60` + ETag;
`C300` = `public, max-age=CMS_CACHE_TTL_SECONDS (300)` + ETag. **Every `/api` route also counts
against the global limit of 120 requests / 60 s per IP.**

### D.1 Root and system

| Method | Path | Auth | Response / notes | Cache | Storefront use |
| --- | --- | --- | --- | --- | --- |
| GET | `/health` | pub | liveness | none | ops only |
| GET | `/ready` | pub | DB + cache readiness; 503 only when DB down | none | ops only |
| GET | `/version` | pub | `{name,version,env,drivers:{db,cache,storage,mail,payment,otp}}` | E | **capability probe** (hide OTP / forgot-password when `otp`/`mail` = `log`) |
| GET | `/openapi.json` | pub | OpenAPI | — | not used |
| GET | `/robots.txt` | pub | generated; disallows `/cart /checkout /account /api/ /admin /*?sort= /*?page=`; `Sitemap: {SITEMAP_BASE_URL}/sitemap.xml` | none | **proxy on storefront host** |
| GET | `/sitemap.xml`, `/sitemap-{section}.xml` | pub | index + sections `products, categories, collections, pages, help` (paged by `SITEMAP_PAGE_SIZE` = 5000, `-2` suffix) | backend cache | **proxy on storefront host** |
| GET | `/media/*` (static, local driver) | pub | files; `Cache-Control: public, max-age=604800` + ETag; CORP cross-origin | 7 d | images |
| GET | `/media-signed/*` | pub (HMAC) | private assets | — | not used |

### D.2 Settings, navigation, structure

| Method | Path | Auth | Request | Response | Cache | Use |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/settings/public` | pub | `?group=` | flat key → value (typed), keys in §F.6 | E | layout-wide config |
| GET | `/navigation/{key}` | pub | key ∈ `MAIN, FOOTER_PRIMARY, FOOTER_SECONDARY, MOBILE, TOP_BAR` | `NavigationMenuDto` (tree; `url`, `categorySlug`, `collectionSlug`, `leadFormKey`, `menuColumn`, badge, `iconMediaId`) — **MOBILE is not seeded → 404** | E (backend 300 s) | header, footer, top bar |
| GET | `/catalog/categories/tree` | pub | `depth`, `includeInactive` | `CategoryNode[]` (kind, leadFormKey, menuColumn, isFeatured, `iconMediaId`, `productCountCache`) | E | root routing table, category index |
| GET | `/catalog/categories/{slug}` | pub | — | `CategoryDetail` (+ breadcrumbs, children, resolved attributes, SEO fields, banner **IDs**) | E | rarely (landing covers it) |
| GET | `/catalog/attributes` | pub | `categorySlug`, `filterableOnly`, paging | `AttributeDto[]` | E | not needed (facets come with listings) |

### D.3 Catalog browse, PDP, search

| Method | Path | Auth | Request | Response | Cache | Use |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/catalog/products` | opt | `storefrontListQuerySchema`: `page, limit(≤100; settings cap 96), q, categorySlug, collectionSlug, brandIds, brandSlugs, attributeValueIds (CSV ≤60), priceMin, priceMax (paise), inStockOnly, madeToOrder, customizable, isNewArrival, isFeatured, onSale, ratingMin, leadTimeMax, sort, cursor, includeFacets(=true), pincode` | `ProductListDto` {items, facets, appliedFilters, availableSorts, sort, pricingBasis, priceBounds, nextCursor, query, totalCount} + meta | **P60** | PLP, all products |
| GET | `/catalog/filters` | opt | same minus paging | `FacetDto[]` | P60 | optional live counts |
| GET | `/catalog/new-arrivals` · `/best-sellers` · `/deals` · `/featured` | opt | listing params (facets forced off) | `ProductCardDto[]` + meta | E | home and PDP rails |
| GET | `/catalog/categories/{slug}/landing` | opt | listing params | `CategoryLandingDto` {category (kind, leadFormKey, descriptions, banner **IDs**), breadcrumbs, children (+counts), facetDefaults, featured[], productCount, seo, jsonLd} | **P60** | category head |
| GET | `/catalog/collections` | opt | `page, limit, sort, order, includeEmpty` | `CollectionDto[]` (image/banner **IDs**) | E | collections index |
| GET | `/catalog/collections/{slug}` | opt | listing params | `{collection, products: ProductListDto}` + meta | E | collection page |
| GET | `/catalog/products/{slug}` | opt | `variantId, optionValueIds (CSV), qty, pincode, couponCode` | `ProductDetailDto` | **P120** | PDP |
| GET | `/catalog/products/{slug}/gallery` | pub | `variantId, attributeValueId, device` | `ProductGalleryDto` (items with **role**, scope, sources) | E | PDP gallery with roles |
| GET | `/catalog/products/{slug}/options` | opt | `variantId, optionValueIds` | `OptionAvailabilityDto` | E | re-resolve a selection |
| GET | `/catalog/products/{slug}/price` | opt | `productPriceQuerySchema` (variant/options/qty/pincode/coupon) | `PriceBreakdown` | E | variant/qty price, personal price |
| GET | `/catalog/products/{slug}/related` | opt | `type, limit(≤24)` | `ProductCardDto[]` | E | lazy rails |
| POST | `/catalog/products/{slug}/view` | opt, **rl:product-view** | `{sessionId?, variantId?}` | ack | — | view beacon (fire-and-forget) |
| POST | `/catalog/products/batch` | opt | `{ids ≤50 or slugs ≤50, pincode?}` | `ProductCardDto[]` | — | personal-price refresh (prefer `ids`: slugs are looked up one by one) |
| GET | `/catalog/resolve` | pub | `path` | `ResolveResultDto` {type PRODUCT/CATEGORY/COLLECTION/REDIRECT/NOT_FOUND (PAGE never returned), redirectTo, statusCode} — resolves by **last segment** | E | 404 fallback and 301s |
| GET | `/search` | opt | listing params + `q` (required) + `types` + `sessionId` | `SearchResponseDto` {products: ProductListDto, categories, collections, brands, expandedTerms, queryLogId, tookMs} | none (logged with `req.ip`) | search page |
| GET | `/search/suggest` | pub | `q (1–60), limit (≤20)` | `SuggestionDto[]` {type, label, slug, entityId, imageUrl, highlight} | backend 60 s | typeahead |
| POST | `/search/click` | opt | `{queryLogId or query, entityType, entityId, position}` | ack | — | analytics |

### D.4 Pricing and shipping

| Method | Path | Auth | Request | Response | Use |
| --- | --- | --- | --- | --- | --- |
| POST | `/pricing/quote` | opt | items, coupon, pincode, channel | `PriceBreakdown` | rarely (cart already gives a breakdown) |
| POST | `/pricing/validate-coupon` | opt, rl:coupon-validate | code + context | `{valid, rejectionCode, message, discountPaise, freeShipping}` | optional pre-check |
| GET | `/shipping/serviceability/{pincode}` | pub | — | `{pincode, isServiceable, codAvailable, zoneCode, etaMinDays, etaMaxDays, matchedBy}` | PDP pincode check |
| GET | `/addresses/pincode/{pincode}` | pub, rl:pincode-lookup | — | `PincodeLookupDto` (+ city/state for autofill) | address forms |

### D.5 Cart (all `opt`; writes `csrf`)

| Method | Path | Extra | Request | Response |
| --- | --- | --- | --- | --- |
| GET | `/cart` | — | — | `CartDto` (lines, savedForLater, breakdown, coupon, delivery, priceChanges, issues, isCheckoutReady, blockingCount, minOrderValuePaise, version) — a read never mints a cookie |
| GET | `/cart/summary` | — | — | `{itemCount, quantityTotal, grandTotalPaise, currency}` |
| POST | `/cart/items` | **rl:cart-write**, idem | `{productId or slug, variantId?, optionValueIds?, qty 1–999, note?, customization? (reserved)}` | `CartDto` (201) |
| PATCH | `/cart/items/{lineId}` | — | `{qty 0–999?, note?}` | `CartDto` or 409 `CART_CONFLICT` |
| DELETE | `/cart/items/{lineId}` | — | — | `CartDto` |
| POST | `/cart/items/{lineId}/save-for-later` · `/move-to-cart` · `/move-to-wishlist` | — | move-to-wishlist: `{wishlistId?}` | `CartDto` |
| POST | `/cart/reorder` | — | `cartReorderSchema` | `CartDto` |
| DELETE | `/cart` | — | — | empty `CartDto` |
| PUT | `/cart/pincode` | — | `{pincode}` | `CartDto` (delivery ETA, COD) |
| POST / DELETE | `/cart/coupon` | POST rl:cart-coupon | `{code 2–40}` | `CartDto` (`coupon.applied/rejectionCode/message`) |
| POST | `/cart/validate` | — | `?autoFix=` | `CartValidationDto` (issues, fixes) |
| POST | `/cart/merge` | **cus** | `{strategy}` | `CartMergeReportDto` (idempotent; login already merges) |

### D.6 Wishlists and recently viewed (`opt`; writes `csrf`)

| Method | Path | Notes |
| --- | --- | --- |
| GET / POST | `/wishlists` | list (default list created on first use) / create `{name}` |
| PATCH / DELETE | `/wishlists/{id}` | rename, public flag / delete |
| POST | `/wishlists/{id}/items` | add `{productId, variantId?, optionValueIds?, priority?, note?}` |
| PATCH / DELETE | `/wishlists/{id}/items/{itemId}` | update / remove |
| POST | `/wishlists/{id}/items/{itemId}/move-to-cart` | `{qty?}` |
| POST / DELETE | `/wishlists/{id}/share` | create / revoke share token |
| GET | `/wishlists/shared/{token}` (pub) | `SharedWishlistDto` (no identity) |
| GET / DELETE | `/me/recently-viewed` | `RecentlyViewedDto[]` (guest supported via cart session), `?limit ≤ 50` |

### D.7 Customer account (`cus`; writes `csrf`)

| Method | Path | Notes |
| --- | --- | --- |
| GET / POST | `/me/addresses` | list / create (idem) |
| GET / PATCH / DELETE | `/me/addresses/{id}` | read / update (versioned) / delete |
| POST | `/me/addresses/{id}/default` | `?usage=` |
| GET | `/me/orders` | `OrderSummaryDto[]` + meta |
| GET | `/me/orders/{orderNumber}` | `OrderDto` (**order number contains `/` → encode as `%2F`**) |
| GET | `/me/orders/{orderNumber}/timeline` | customer-visible `OrderTimelineEntryDto[]` |
| GET | `/me/orders/{orderNumber}/shipments` | shipments + tracking |
| GET | `/me/orders/{orderNumber}/documents` · `/invoice` | document list / invoice file |
| POST | `/me/orders/{orderNumber}/cancel` | `{reason, note?}` → 409 `ORDER_NOT_CANCELLABLE` when not allowed |
| GET/POST | `/me/orders/{orderNumber}/returns`, GET `/returnable` | **404 while `FEATURE_CUSTOMER_RETURNS=false`**: never call |

### D.8 Checkout and tracking

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/checkout/init` | opt, csrf, rl:checkout | `{contact{email,phone}, shippingAddressId or shippingAddress, billing…, sameAsShipping, customerNote, giftMessage}` → `CheckoutSessionDto` (guest checkout supported) |
| GET / PATCH | `/checkout/{sessionId}` | opt (PATCH csrf) | re-quotes; `priceChanged`, `methods[]` (`provider, label, isAvailable, unavailableReason`), `codAvailable`, `expiresAt` |
| POST | `/checkout/{sessionId}/place` | opt, csrf, rl:checkout-place, **idem** | strict `{paymentProvider RAZORPAY/COD, paymentMethodHint?, customerNote?}` → `PlaceOrderResultDto` (`requiresPayment`, `keyId`, `providerOrderId`, `amountPaise`); errors `PRICE_CHANGED` 409, `COD_LIMIT_EXCEEDED` / `COD_UNAVAILABLE` / `ONLINE_PAYMENT_UNAVAILABLE` 422 |
| POST | `/checkout/verify` | opt, csrf, rl:checkout-verify | Razorpay signature → `VerifyPaymentResultDto` (**only when RAZORPAY is advertised available**) |
| POST | `/checkout/{sessionId}/abandon` | opt, csrf | release holds |
| POST | `/orders/track` | pub, rl:order-track | `{orderNumber, email or phone}` → `OrderTrackingDto` (status, timeline, ETA, city only); wrong contact = same 404 |
| GET | `/track/shipments/{awb}` | pub | shipment tracking by AWB |
| POST | `/webhooks/razorpay` | provider | **never called by the storefront** |

### D.9 Auth (customer realm)

| Method | Path | Auth | Request → Response |
| --- | --- | --- | --- |
| POST | `/auth/register` | pub, rl | `{name, email?, phone?, password? (requires email), marketingOptIn, acceptsWhatsapp}` → `{customer, tokens{accessToken,expiresIn,tokenType}, isNewAccount}` + cookies; guest cart merged server-side |
| POST | `/auth/login` | pub, rl | `{identifier (email/phone), password, deviceLabel?}` → session |
| POST | `/auth/otp/request` · `/otp/verify` | pub, rl | email or phone, purpose, channel → `{expiresInSeconds, resendAfterSeconds, devCode? (non-production)}` / session |
| POST | `/auth/refresh` | pub, rl | **empty body**; the httpOnly `cw_cus_rt` cookie is the credential |
| POST | `/auth/logout` | opt, csrf | clears session |
| GET / PATCH | `/auth/me` | cus (PATCH csrf) | `CustomerDto` {id, name, email, phone, status, emailVerified, phoneVerified, marketingOptIn, acceptsWhatsapp, …} — **no customer group** |
| POST | `/auth/change-password` | cus, csrf | current + new |
| POST | `/auth/forgot-password` · `/reset-password` · `/email/verify` · `/email/send-verification` | pub/cus | depend on the mail driver (on hold) |

### D.10 Content (CMS)

| Method | Path | Auth | Request | Response | Cache |
| --- | --- | --- | --- | --- | --- |
| GET | `/content/home` | opt | `device=DESKTOP/MOBILE` (else user-agent), `preview` | `RenderedPage` {id, slug, title, type, excerpt, seo{title,description,keywords,canonicalUrl,noIndex,ogMedia}, heroMedia, pricingBasis, blocks[{id,type,position,anchorId,cssClass,config,data}]} | **C300** |
| GET | `/content/pages/{slug}` | opt | same | `RenderedPage`; draft/scheduled/expired = 404 | C300 |
| GET | `/content/banners` | pub | `placement` (HOME_HERO, HOME_STRIP, CATEGORY_TOP, PDP_SIDEBAR, CART_PROMO, CHECKOUT, ANNOUNCEMENT_BAR, POPUP, FOOTER), `device`, `categoryId`, `collectionId` | banner DTOs with **mediaId only** | C300 |
| POST | `/content/banners/{id}/impression` · `/click` | pub | — | 202 | — |
| GET | `/content/announcement` | pub | **no device param** (user-agent only) | current announcement or null | C300 |
| GET | `/content/faqs` | pub | `visibility, productSlug, categorySlug, q, limit ≤100` | FAQ list | E |
| GET | `/content/faq-categories` | pub | — | groups | E |
| POST | `/content/faqs/{id}/helpful` | pub | `{helpful}` | `{counted}` | — |
| GET | `/content/help` · `/content/help/{categorySlug}` · `/content/help/articles/{slug}` | pub | — | tree + featured / category + articles / article (sanitised `bodyHtml`) | E |
| POST | `/content/help/articles/{id}/helpful` | pub | `{helpful}` | `{counted}` | — |
| GET | `/content/stores` | pub | — | active stores (address, state code, pincode, phone, email, mapsUrl, lat/lng, openingHours, flagship) | E |
| GET | `/content/testimonials` | pub | — | active testimonials | E |
| POST | `/enquiries` | opt, csrf, rl:enquiry (per IP) | `{formKey, name, email? or phone?, pincode?, city?, companyName?, message?, quantity?, budgetPaise?, categorySlug?, productSlug?, details?, website (honeypot)}` | `{reference, receivedAt}` (201) | — |

### D.11 Error codes a shopper can hit [V]

`VALIDATION_ERROR` 422 (details: `[{location,path,code,message}]`), `NOT_FOUND` 404,
`RATE_LIMITED` 429 (`RateLimit-*` draft-7 headers; `Retry-After` readable only same-origin),
`CORS_ORIGIN_NOT_ALLOWED` 403, `CSRF_TOKEN_INVALID` 403, `NOT_AUTHENTICATED` / `TOKEN_INVALID` /
`TOKEN_EXPIRED` / `TOKEN_REUSE` 401, `INVALID_CREDENTIALS` 401, `ACCOUNT_LOCKED` / `ACCOUNT_DISABLED`,
`REFRESH_TOKEN_IN_BODY_NOT_ALLOWED` (production), OTP codes (`INVALID_OTP`, `OTP_EXPIRED`,
`OTP_TOO_MANY_ATTEMPTS`, …), `CART_CONFLICT` 409, `VARIANT_NOT_RESOLVABLE` 422, cart limits 422,
`PRICE_CHANGED` 409, `NOT_SERVICEABLE` 422, `COD_LIMIT_EXCEEDED` / `COD_UNAVAILABLE` /
`ONLINE_PAYMENT_UNAVAILABLE` 422, `IDEMPOTENCY_IN_PROGRESS` / `IDEMPOTENCY_KEY_REUSED` 409,
`ORDER_NOT_CANCELLABLE` 409, `INVALID_PAYMENT_SIGNATURE` 400, `INTERNAL_SERVER_ERROR` 500,
`SERVICE_UNAVAILABLE` 503, plus proxy-level 413/502/504 without the JSON envelope. The UX mapping is in §N.7.

---

## E. Admin → storefront data flow [V]

```mermaid
flowchart LR
  A["Admin: product DRAFT"] --> B["Categories + specs + variants"]
  B --> C["Gallery: PRIMARY required, min 1024 px"]
  C --> D["Base/compare-at price, tax class, price rules"]
  D --> E["Inventory via ledger"]
  E --> F["Merchandising flags, badges, relations, SEO"]
  F --> G{"Publish gate"}
  G -- blockers --> A
  G -- "ok / publishAt" --> H["product.changed event"]
  H --> I["Search reindex + listing index + cache invalidation incl. cms:page"]
  I --> J["Public API: listing / search / PDP / sitemap"]
  J --> K["Storefront server cache, revalidate 60-300 s"]
  K --> L["Shopper"]
```

| Entity | Admin action | Gate / rule | Becomes public through | Storefront delay [R] |
| --- | --- | --- | --- | --- |
| Product | create → publish (`POST /admin/catalog/products/:id/publish`, optional `publishAt`) | blockers: duplicate SKU/slug, invalid price, no primary category / tax class / active variant / primary media, media not ready, invalid category attributes | `status=ACTIVE` and `publishedAt ≤ now`, then visibility matrix (§F.1) | listing ≤ 60 s, PDP ≤ 120 s |
| Slug rename | edit slug | flattened `SlugRedirect` (301) | `/catalog/resolve` | on the next 404 |
| Category | CRUD, move, reorder, activate | effective visibility: every ancestor active | tree, landing, listings, navigation, sitemap | ≤ 300 s |
| Collection | MANUAL / AUTOMATIC rules, windows | evaluated by the reconciler; window enforced | `/catalog/collections*` | ≤ 60 s |
| Featured / new arrival | flags, `featuredUntil`, `catalog.new_arrival_days` | reconciled on the clock | card flags, curated endpoints, rule categories | ≤ 60 s |
| Pricing rules | adjustments, tiers, price lists, groups, coupons | engine; listing index re-priced | card and PDP prices, cart | ≤ 120 s (cart immediate) |
| CMS page / home | blocks → publish | `PAGE_NOT_PUBLISHABLE` blockers | `/content/pages/{slug}`, `/content/home` | ≤ 300 s |
| Navigation | tree editor | category/collection items hidden when not live | `/navigation/{key}` | ≤ 300 s |
| Banners / announcement | placement, schedule, device | window + device | `/content/banners`, `/content/announcement`, HERO_SLIDER data | ≤ 300 s |
| FAQ / help / stores / testimonials | CRUD | active + published | `/content/*` | ≤ 300 s |
| Site settings | settings form | public flag | `/settings/public` | ≤ 300 s |

**[G23]** The backend has no outbound invalidation hook, so the storefront revalidates on time,
mirroring the backend's own cache TTLs (listing 60 s, PDP 120 s, CMS and navigation 300 s). A
secured on-demand revalidation endpoint in the storefront is recommended for later (§T.3).

**[R]** The storefront **never** computes prices, discounts, GST, shipping, stock availability, COD
eligibility, cancellability or visibility. It displays what the API returns.

---

## F. Product and content model [V]

### F.1 Visibility matrix (`§45`)

| Visibility | Listings / facets / collections | Search + suggest | Own page, resolve, options, gallery, price, related/batch/wishlist/CMS/cart |
| --- | --- | --- | --- |
| PUBLIC | yes | yes | yes |
| CATALOG_ONLY | yes | no | yes |
| SEARCH_ONLY | no | yes | yes |
| HIDDEN | no | no | no |

DRAFT, ARCHIVED, scheduled and soft-deleted products appear nowhere.

### F.2 Product card (`ProductCardDto`, `shared/src/types/storefront.ts:61-101`)

`id, slug, sku, name, subtitle, shortDescription, brandId, brandName, primaryCategorySlug,
primaryCategoryName, image (PRIMARY only: url, alt, width, height, blurhash, lqip, dominantColorHex,
focalPoint, sources[SMALL, MEDIUM × formats]), currency, pricePaise (caller's group),
indexedMin/MaxPricePaise, compareAtPricePaise, savingsPaise, savingsPercentBp, priceNote, inStock,
stockStatus (IN_STOCK, LOW_STOCK, OUT_OF_STOCK, PREORDER, MADE_TO_ORDER), isMadeToOrder, leadTimeDays,
allowCustomization, manufacturedInHouse, ratingAvgBp, ratingCount, soldCount, isNewArrival,
isFeatured, isBestSeller, badges[{code,label,color}], variantCount, swatches[{attributeValueId,
label, colorHex, swatchMediaId, isInStock}], relevanceScore?`

### F.3 PDP (`ProductDetailDto`, same file `:250-305`)

Identity and copy (`name, subtitle, shortDescription, description` HTML, `productType`), `brand`,
`breadcrumbs[{slug,name,path}]` (**nested paths**), `categories`, `collections`, `gallery` (images
**without role**; VIDEO and 360 items are indistinguishable → use the `/gallery` endpoint),
`variants[{id, sku, name, isDefault, inStock, stockStatus, stockQty, leadTimeDays, optionValueIds}]`,
`options` (attributes → values with `label, description, colorHex, swatchMediaId, isAvailable,
isInStock, variantIds, priceDeltaPaise`; `combinations[{variantId, valueIds, isInStock}]`,
`defaultVariantId`, `resolvedVariantId`), `price` (full `PriceBreakdown`), `pricingBasis`,
`compareAtPricePaise`, `savingsPaise`, `savingsPercentBp`, `priceNote`, `showSavingsBadge`,
`inStock`, `stockStatus`, `isMadeToOrder`, `leadTimeDays`, `minOrderQty`, `maxOrderQty`,
`allowCustomization`, `manufacturedInHouse`, `manufacturingNote`, `badges`, `warrantyMonths`,
`careInstructions`, `assemblyRequired`, `dimensions{lengthMm, widthMm, heightMm, seatHeightMm,
weightGrams}`, `specs[{groupName, items[{label, value, unit}]}]`, `delivery{pincode, isServiceable,
zoneName, etaMinDays, etaMaxDays, chargePaise, message}`, `related[]`, `frequentlyBoughtTogether[]`,
`relationGroups[{type, items}]`, `ratingAvgBp`, `ratingCount`, `seo{title, description, keywords,
canonicalPath}`, `jsonLd[]` (Product + Offer + AggregateRating when count > 0 + BreadcrumbList;
**relative URLs**).

### F.4 Attributes, variants, media roles

* **[V]** 14 seeded attributes in 5 groups: APPEARANCE (Colour `SWATCH_COLOR`, Wood finish
  `SWATCH_IMAGE`), MATERIAL (Fabric, Wood type), DIMENSIONS (Seater, Size, Mattress size), COMFORT
  (Cushion firmness), CONSTRUCTION (Leg type, Assembly type, Filling, Arm style, Back style,
  Warranty). Variant-defining attributes include COLOUR, FABRIC, WOOD_FINISH, SEATER, SIZE and
  MATTRESS_SIZE.
* **[V]** Media roles, in gallery order: PRIMARY, HOVER, GALLERY, LIFESTYLE, DIMENSION_SHEET,
  THREE_SIXTY, VIDEO. Specificity: variant-scoped, then colour-scoped, then generic. Media for
  another variant or colour is never shown (`modules/media/gallery.resolver.ts`).
* **[V]** Swatches: `colorHex` is renderable; `swatchMediaId` (wood-finish images) is **not** [G1].

### F.5 Catalog taxonomy [V]

Roots (`prisma/seed/data/categories.ts`): sofas, chairs, seating, sofa-chairs, tables, recliners,
dining, balcony-furniture, outdoor-furniture, mattresses, bedroom-headboard, furniture-pillows,
furniture-accessories, complete-interior-solutions, **contract-based-work** (`SERVICE`,
`contract-work` form), **new-arrivals** (`NEW_ARRIVALS` rule category). Each root has ALL,
SPECIAL_COLLECTION and MAKE_YOUR_OWN children where the site map says so.

Collections (automatic): `new-arrivals`, `special-collection`, `best-sellers`,
`deals-of-the-week`, `made-to-order`. **`new-arrivals` exists as a category and as a
collection**, so canonical handling is needed (§Q).

MAIN menu (seed `06-navigation.ts:179-189`): "Furnitures" (URL `/`) → "All Products" (`/products`)
and 14 category groups spread over `menuColumn` 1–10; "New Arrivals" (highlighted); "Contract
Based Work" (with children); lead forms Home Interiors / Bulk Order / Become a Partner.
FOOTER_PRIMARY and FOOTER_SECONDARY hold customer-care and policy links. TOP_BAR holds the USP link
and "Talk to us" (badge "Mon–Sat 10–7").

### F.6 Public settings keys [V `prisma/seed/*settings*.ts`]

* site: `name, phone, whatsapp, email, currency, gst_percent, free_shipping_threshold, usp_line`
  (older keys) plus the admin-editable `contact_phone, whatsapp_number, support_email, address,
  gstin_display, business_hours, social.{instagram,facebook,youtube,pinterest,linkedin},
  announcement_enabled, newsletter_enabled, usp_lines (JSON array)`.
  **[R]** Prefer the admin-editable key and fall back to the older one.
* pricing: `prices_include_tax, round_total_to_rupee, free_shipping_threshold_paise` (the engine's
  value), `show_savings_badge, min_order_value_paise`.
* catalog: `default_page_size (24), show_out_of_stock, new_arrival_days`.
* payment and order: `payment.cod.enabled, payment.cod.max_order_paise, payment.cod.fee_paise,
  payment.methods_enabled, payment.split.enabled, order.cancellation_window_hours` —
  **display hints only; checkout ignores `payment.cod.*` (env wins, G14)**.
* fulfilment: `return_window_days` — do not display (returns frozen).
* seo: `default_title_template ('%s | ClearWood Furnitures'), default_description, og_default_media_id (ID only)`.
* **No logo setting exists.** Seller legal settings (`seller.*`) are private.

### F.7 Structural content present in production [V `seed.ts`]

* System pages (`isSystem`, the storefront is expected to link to them): `home` (HOME, no blocks),
  `about-us`, `contact-us`, `privacy-policy`, `terms-and-conditions`, `shipping-policy`,
  `cancellation-policy`, `warranty-policy`, `care-guide`. There is no returns-policy page.
* FAQs, help centre, 8 named testimonials, 2 Bengaluru stores (Peenya workshop and flagship,
  Indiranagar). **[A]** Confirm the testimonials and stores are real before displaying them.
* Footer menu URLs (`/about`, `/contact`, `/shipping`, `/returns`, `/warranty`, `/privacy`,
  `/terms`) **do not match the page slugs** above [G4, a data fix in the admin].

---

## G. Storefront information architecture [R]

```mermaid
flowchart TD
  Home["/"] --> Furn[Furnitures mega menu]
  Furn --> All["/products"]
  Furn --> Cat["/{category} (landing + PLP)"]
  Cat --> Sub["/{sub-category}"]
  Cat --> PDP["/products/{slug}"]
  Home --> NA["/new-arrivals"]
  Home --> Coll["/collections, /collections/{slug}"]
  Home --> Svc["/contract-based-work (SERVICE → enquiry)"]
  Home --> Search["/search?q="]
  PDP --> Cart["/cart"] --> Checkout["/checkout"] --> Confirm["/checkout/confirmation"]
  Home --> Account["/account/*"]
  Home --> Help["/help, /faq, /stores, /track-order"]
  Home --> Pages["/{page-slug}: about-us, contact-us, policies, care-guide"]
```

Principles:

1. **One canonical URL per entity**, matching the backend's sitemap, canonicals and resolver:
   `/products/{slug}`, `/{categorySlug}` (flat), `/collections/{slug}`, `/{pageSlug}`,
   `/help/articles/{slug}`.
2. **Root namespace resolution** for `/{slug}`: category (looked up in the cached category tree),
   then CMS page (`/content/pages/{slug}`), then `/catalog/resolve` (301 to `redirectTo`), then 404.
   Also accept `/c/{slug}` and nested `/{a}/{b}` paths and 301 them to `/{last-segment}`.
3. **Reserved first segments** (static routes win over the root route): `products, collections,
   search, cart, checkout, account, wishlist, track-order, faq, help, stores, c, api, media,
   media-signed, _next, sitemap.xml, robots.txt`. **[G27]** Ask the backend to refuse these as
   category or page slugs.
4. Personal areas live under `/account`, `/cart`, `/checkout` and `/wishlist`, which robots.txt
   already disallows (except `/wishlist`, which gets `noindex`).
5. Pages exist only when the backend supports them: **no** brand pages, review pages, compare
   page, returns page, newsletter page or product configurator.

---

## H. Recommended page structure [R]

| Route | Rendering | API data | Index | Notes |
| --- | --- | --- | --- | --- |
| `/` | Server, cached 300 s, per device class | `/content/home`; fallback composition (below) | index | CMS blocks when the home page has blocks |
| `/products` | Server, cached 60 s | `/catalog/products` | index (unfiltered only) | "All Products" from MAIN |
| `/{categorySlug}` | Server, cached 60 s | `/catalog/categories/{slug}/landing` + `/catalog/products?categorySlug=` (+ `CATEGORY_TOP` banners once G1 is fixed) | index | `kind=SERVICE` shows the enquiry form (`leadFormKey`) instead of a grid; rule kinds (ALL / NEW_ARRIVALS / SPECIAL_COLLECTION / MAKE_YOUR_OWN) are ordinary PLPs |
| `/collections` | Server, 300 s | `/catalog/collections` | index | text-led index until G1 |
| `/collections/{slug}` | Server, 60 s | `/catalog/collections/{slug}` | index | |
| `/products/{slug}` | Server, 120 s + client islands | PDP + `/gallery` + `/content/faqs?productSlug=` | index | `?variant=` for shareable selection; canonical without it |
| `/search` | Dynamic, uncached | `/search` | noindex | typeahead in the header |
| `/cart` | Client | `/cart*` | disallowed | |
| `/checkout` | Client | `/checkout*`, `/me/addresses`, `/addresses/pincode` | disallowed | |
| `/checkout/confirmation` | Client | place result, `/orders/track` for guests | disallowed | `?order=` |
| `/wishlist`, `/wishlist/shared/{token}` | Client / dynamic server | `/wishlists*` | noindex | |
| `/account` (+ `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`) | Client | `/auth/*` | disallowed | OTP and forgot-password shown only when `/version` drivers allow |
| `/account/orders`, `/account/orders/[...orderNumber]` | Client | `/me/orders*` | disallowed | catch-all route rebuilds `CW/2026-27/000001` |
| `/account/addresses`, `/account/profile`, `/account/security` | Client | `/me/addresses`, `/auth/me`, `/auth/change-password` | disallowed | |
| `/track-order` | Static shell + client | `/orders/track`, `/track/shipments/{awb}` | index | |
| `/faq` | Server, 300 s | `/content/faqs`, `/content/faq-categories` | index | |
| `/help`, `/help/{categorySlug}`, `/help/articles/{slug}` | Server, 300 s | `/content/help*` | index | |
| `/stores` | Server, 300 s | `/content/stores` | index | only if stores are confirmed |
| `/{pageSlug}` | Server, 300 s | `/content/pages/{slug}` | per `noIndex` | policies, about, contact, landing pages |
| 404, error | Static / client | settings, navigation | noindex | real 404 status |

**Home fallback composition** (production today, where `/content/home` has zero blocks) [R], built
only from dynamic data:

1. Typographic hero: home `seo.description` ("Solid wood furniture made in our own Bengaluru
   workshop…") with `site.usp_line`, a "Shop all" call to action and a "Home Interiors" enquiry.
2. Category index built from the tree roots (text-led; images wait for G1).
3. Rails for new arrivals, featured and best sellers, each hidden when empty.
4. USP strip built from `site.usp_lines`.
5. Stores and testimonials, **only after confirmation** [A].
6. Lead-form call to action.

When the admin publishes home blocks, the CMS composition fully replaces the fallback.

---

## I. Header strategy

| Layer | Content | Source | Behaviour |
| --- | --- | --- | --- |
| Announcement bar | text, link, colours, dismissible | `/content/announcement` [V] | rendered on the server; dismissal stored under the announcement id in `localStorage` and applied by a tiny pre-paint inline script (`data-announcement-dismissed` on `<html>`), so dismissing causes **no layout shift** [R] |
| Utility bar (desktop ≥ 1024) | TOP_BAR items (USP link, "Talk to us" + hours badge), phone, WhatsApp, Track order | `/navigation/TOP_BAR`, settings [V] | hidden on mobile; its content moves into the menu drawer [R] |
| Main bar | wordmark · primary nav · search · wishlist · account · cart | MAIN menu [V] | sticky; condenses on scroll down, reveals on scroll up, transform only [R] |

**Primary navigation (desktop)** [R]

* "Furnitures" opens a **mega panel** using the WAI-ARIA *disclosure navigation* pattern
  (buttons with `aria-expanded` and plain link lists; not `role="menu"`). It opens on click and
  on hover intent (150 ms open, 300 ms close grace); Esc closes it and returns focus.
* The panel lays out the 14 groups by `menuColumn` (1–10). Each group heading links to its root
  category, followed by its first 8 children and a "View all {group}" link. The rest is reachable
  on the category landing. The panel also offers "All Products".
* "New Arrivals" (highlighted by `isHighlighted` and the badge), "Contract Based Work" (small
  panel) and the three **lead-form items**, which open the enquiry dialog with their
  `leadFormKey` (no URL, [V]).
* Build category URLs from `categorySlug` as `/{slug}`. Do **not** use the `url` field for category
  items (it is `/c/{slug}`, G3). For URL/PAGE items, use `url` as given. Honour `openInNewTab` with
  `rel="noopener"`.

**Mobile navigation (< 1024)** [R]: a hamburger opens a full-height drawer (focus-trapped) with
drill-down panels (Furnitures → Sofas → children, with a back button), search at the top, account,
track order, help, phone and WhatsApp. MOBILE is not seeded, so fall back to MAIN.

**Search** [R]: desktop has an inline expanding field; mobile has a full-screen overlay. Typeahead
follows the combobox pattern (`aria-activedescendant`), debounces for 200 ms, aborts stale requests,
waits for 2 characters, and groups suggestions by `type`. Enter goes to `/search?q=`.

**Badges** [R]: the cart count comes from `/cart/summary` and the wishlist count from `/wishlists`,
loaded after hydration only when a local hint says a cart or list exists (request budget, §T.5).
Both render in a fixed-size slot so the count never shifts the layout.

**Floating WhatsApp button** [V constitution §8]: bottom-right, built from `site.whatsapp_number`.
It sits above the mobile sticky add-to-cart bar, respects safe-area insets and has an accessible
name.

---

## J. Footer strategy [R]

Built on the cream band (`#F2ECE3`) with ink text and sand hairlines, closed by a slim ink legal
strip. The footer is deliberate and editorial, not a link dump.

| Column | Content | Source |
| --- | --- | --- |
| Brand | wordmark, one-paragraph story (the About page excerpt, or the home `seo.description`), `site.usp_lines` | CMS + settings [V] |
| Shop | root categories (or MAIN group headings) | MAIN / tree [V] |
| Customer care | FOOTER_PRIMARY | navigation [V] |
| Policies | FOOTER_SECONDARY | navigation [V] (fix the URLs, G4) |
| Contact | phone, WhatsApp, email, address, hours, GSTIN display | settings [V] |
| Visit us | stores (name, city, hours link) | `/content/stores` [V] [A] |
| Social | only the `site.social.*` links that are set | settings [V] |

Bottom strip: © year · `site.name` · policy links. Newsletter: **not rendered** (no endpoint, G9).
Payment logos: **not rendered** while online payment is on hold. **[A]** The seller's legal name,
registered address and grievance-officer contact are commonly required on Indian e-commerce sites.
Confirm this with the owner and their counsel. Today these can be published as CMS content;
`seller.*` settings are private (G22).

---

## K. Product card strategy [R]

```
┌──────────────────────────┐
│ [badge] [badge]      ♡   │  ← wishlist toggle always visible (touch); aria-pressed
│                          │
│      product image       │  ← 1:1 frame, object-fit: cover + focal point, LQIP/dominant colour
│                          │
└──────────────────────────┘
  SOFAS · Fabric             ← primary category (eyebrow, ink-soft)
  Kabir 3-Seater Sofa        ← name (Inter 500, 2 lines max)
  ₹45,999  ₹54,999  16% off  ← price (tabular); compare-at struck; % only if show_savings_badge
  Made to order · ships in ~21 days   /   Few left   /   Out of stock
  ● ● ● ○ +2                 ← colour swatches (colorHex), stock-aware
```

* **Data**: every field comes from `ProductCardDto` [V]. Card links go to `/products/{slug}`.
* **Image**: `<picture>` from `image.sources` (WebP/AVIF first, source format fallback), with
  `sizes` per grid breakpoint, intrinsic `width`/`height` to prevent layout shift, and
  `dominantColorHex` + `lqip` as the placeholder. When `image` is null, show a linen panel with
  the monogram and the product name as the accessible label.
* **Hover** (only with `(hover: hover) and (pointer: fine)` and no reduced motion): image
  `scale(1.03)` over 420 ms ease-out. Admins can already assign a **HOVER** (secondary) image in
  the gallery editor (`admin src/features/catalog/products/tabs/media/gallery-model.ts`) and the
  public `/gallery` returns it, but the card DTO does not (G6). The crossfade ships once backend
  change BC-2 adds `hoverImage` to cards; it is **not faked** with per-card gallery calls.
* **Badges**: at most 2, using the API's `label`/`color`, with an AA-safe fallback palette when
  `color` is null or low-contrast.
* **Ratings**: hidden when `ratingCount = 0`, which is always the case in production (no review
  system, G8).
* **Quick add**: **not in v1**. Most products have variants; a one-tap add is only safe for
  `variantCount ≤ 1`, in stock and not customisable. Reconsider after launch.
* **Skeleton**: same frame and text rows, static tint (no shimmer under reduced motion).
* **Card density**: 2 columns below 768 px, 3 at 768–1279 px, 4 at ≥ 1280 px (container ≤ 1440 px).

**[A]** The 1:1 frame assumes photography that is safe to crop square. Deliver a photography brief
to the owner: consistent warm-neutral backdrop, subject centred with ~10% margin, shortest side
≥ 2000 px, a PRIMARY cut-out or clean studio shot, a HOVER or LIFESTYLE in-room shot, a
DIMENSION_SHEET, and alt text written in the admin.

---

## L. PDP strategy

**Layout** [R]

* Desktop (≥ 1024): gallery on the left (≈ 58%, thumbnails on a vertical rail); sticky purchase
  panel on the right.
* Mobile: a full-width swipeable gallery (scroll-snap, dots plus a "1/6" counter), then the
  purchase panel. A sticky bottom add-to-cart bar appears once the main button scrolls away.

| Block | Content | Source |
| --- | --- | --- |
| Breadcrumbs | Home › Category › Sub-category › Product; links rebuilt as `/{slug}` | `breadcrumbs` [V] |
| Gallery | ordered images; LIFESTYLE shown inline; DIMENSION_SHEET in a "Dimensions" tab; VIDEO as a `<video>` (no poster available); THREE_SIXTY as a plain image | `/catalog/products/{slug}/gallery?variantId=` (has roles) [V] |
| Zoom / lightbox | click → full-screen dialog with the XLARGE rendition; click or tap toggles 2× zoom with pointer pan; pinch on touch; arrow keys; Esc; focus returned | [R] |
| Title block | brand (if any), name (Fraunces), subtitle, badges, short description | PDP [V] |
| Price | `price.lines[0].unitPricePaise`, compare-at, savings; "Inclusive of all taxes" when `pricing.prices_include_tax`; `priceNote` | PDP + settings [V] |
| Options | one group per attribute: colour as swatches (`colorHex`), wood finish as labelled chips (swatch images need G1), others as chips; unavailable combinations disabled but focusable with an explanation; `description` shown as helper text; `priceDeltaPaise` as "+₹2,000" | `options` [V] |
| Availability | `stockStatus` → "In stock" / "Few left" / "Out of stock" / "Made to order — built after you order, ships in ~N days"; never show the raw `stockQty` | [R] |
| Delivery | pincode check → ETA, serviceability, COD available (display only); pincode remembered on the device | `/shipping/serviceability/{pincode}` [V] |
| Quantity | stepper bounded by `minOrderQty` / `maxOrderQty` | [V] |
| Add to cart | `POST /cart/items` with an Idempotency-Key per click; success opens the mini cart; announced politely | [V] |
| Wishlist | toggle; guest supported | [V] |
| Customise | when `allowCustomization`: "Want a different size or fabric? Talk to our workshop" → WhatsApp or phone with product context (the configurator is Prompt 11, G11) | [R] |
| Details tabs / accordions | Description (**plain text**: the admin edits it in a textarea and the backend does not sanitise it, so split it on blank lines into `<p>` and never render it as HTML), Specifications (`specs` groups), Dimensions (mm → cm and inches, seat height, weight; DIMENSION_SHEET image), Care (plain text), Warranty (`warrantyMonths`), Assembly, "Made in our workshop" (`manufacturingNote`, plain text) | [V] |
| FAQs | product-targeted FAQs; `<details>` accordion | `/content/faqs?productSlug=` [V] |
| Rails | "Complete the look" (COMPLEMENTARY, FREQUENTLY_BOUGHT), "Similar" (SIMILAR), "You may also like" (`related`); lazy below the fold | `relationGroups`, `related` [V] |
| Recently viewed | client rail | `/me/recently-viewed` [V] |

**Variant selection flow** [R]: resolve the selection locally from `options.combinations`, then
`history.replaceState(?variant=)`. Fetch `/gallery?variantId=` and `/price?variantId=&qty=` in
parallel and swap the images with a crossfade. A direct link with `?variant=` is rendered on the
server via `pdpQuery.variantId`. The canonical URL stays `/products/{slug}`.

**View beacon** [R]: `navigator.sendBeacon` to `/catalog/products/{slug}/view` once per page view.
The route requires no CSRF [V]. Ignore 429s: the beacon is limited to 10 per minute per IP.

---

## M. Search and filter strategy

* **[V]** All filtering, sorting and facet counts happen on the backend. **[R]** The storefront
  never filters or sorts a result set itself.
* **URL state [R]**: `/{category}?attributeValueIds=a,b&priceMin=…&priceMax=…&inStockOnly=true&sort=PRICE_ASC&page=2`.
  Values are CSV (hpp rule), and keys follow the backend names so a URL can be passed straight
  through. The server renders each state. Filter controls update the URL with
  `router.replace(…, {scroll:false})` inside `useTransition`, keeping the previous results visible
  and dimmed.
* **Facet UI [R]**: a desktop sticky sidebar (260 px) with `<details>` sections for attribute
  facets (colour swatches for `SWATCH_COLOR`, checkboxes otherwise, counts shown, disabled values
  kept in place), price (10-bucket histogram from `buckets` plus min/max inputs within
  `priceBounds`, in rupees in the UI and paise in the URL), availability and flags
  (new / on sale / made-to-order / customisable). On mobile, a "Filter & sort" button opens a
  bottom sheet that applies live and has a "Show N products" button using `totalCount`.
* Applied filters appear as removable chips from `appliedFilters`, plus "Clear all".
* Sort options come from `availableSorts` (labels and availability from the API).
* **Pagination [R]**: a "Show more" button progressively enhanced from a real `?page=N+1` link.
  Keep a result count ("Showing 24 of 132"). Restore scroll on back navigation.
* **Search page [R]**: `GET /search` shows the query and `expandedTerms` ("also showing results
  for …"), matched categories and collections as chips, then product results with the same facet UI.
* **Zero results [R]**: suggest checking spelling, show popular categories (tree roots) and offer
  contact or WhatsApp. There is no public "popular searches" endpoint (optional backend gap).
* **Suggest [V]**: `GET /search/suggest` (public, cached 60 s on the backend). Log clicks with
  `/search/click`.
* **Search analytics caveat [V]**: `/search` logs every query with `req.ip`. Never prefetch search
  URLs and never render them for bots.

---

## N. Cart, wishlist and checkout strategy

### N.1 Cart [V behaviour / R presentation]

* **Mini cart** (drawer, right side, 420 px) after an add: the added line, subtotal, "View cart",
  "Checkout".
* **`/cart`**: lines with image, options, note, quantity stepper, remove, save for later and move
  to wishlist. Per-line issue banners (`OUT_OF_STOCK`, `INSUFFICIENT_STOCK` with `suggestedQty`,
  …) with a "Fix automatically" action (`POST /cart/validate?autoFix=true`, then show `fixes`).
  A `priceChanges` notice (up or down), coupon field (show the `coupon.message` or rejection),
  pincode field (`PUT /cart/pincode` → delivery ETA, COD availability), a minimum-order-value
  message and a "Saved for later" section.
* **Summary** rendered only from `breakdown`: components with their API labels, grand total,
  "Inclusive of GST" when prices include tax, free-shipping progress from
  `pricing.free_shipping_threshold_paise` (display only). **[A]** Verify how inclusive-GST
  breakdowns read on real samples in Phase 0.
* Checkout is disabled while `!isCheckoutReady`, with the blocking reasons listed.
* **Concurrency**: send `version` where required; on 409 `CART_CONFLICT`, refetch and explain.
  Add-to-cart sends an Idempotency-Key.

### N.2 Wishlist [V/R]

A heart toggles the default list. `/wishlist` shows lists (a customer may create several), items as
cards, price-drop chips (`hasPriceDrop`, `priceDropPaise`), move to cart, notes, and share or
revoke (`/wishlist/shared/{token}` renders `SharedWishlistDto`). Guest wishlists follow the cart
session and are merged on login [V §17].

### N.3 Checkout (single page, progressive steps) [R on V contract]

1. **Contact**: email or phone; guest allowed; "Sign in for saved addresses" (sign-in returns to
   checkout; the cart merges server-side).
2. **Delivery address**: saved addresses for customers, or a form with pincode autofill
   (`/addresses/pincode`), state code and landmark. `autocomplete` attributes throughout.
3. **Review**: items, ETA (`etaMinDays`–`etaMaxDays`), made-to-order lead times, customer note,
   gift message.
4. **Payment**: radio options **only from `session.methods`**. Unavailable methods are shown
   disabled with `unavailableReason`, or hidden (decide in design review). COD needs no widget.
5. **Place**: `POST /checkout/{id}/place` with **one Idempotency-Key per logical attempt** (reused
   for retries). On 409 `PRICE_CHANGED`, show the new totals and require an explicit re-confirm.
   On `COD_LIMIT_EXCEEDED`, `COD_UNAVAILABLE` or `ONLINE_PAYMENT_UNAVAILABLE`, show a human message
   and next step. When the session expires (`expiresAt`), re-initialise and say so.
6. **When no method is available** (for example, a total above the COD cap while Razorpay is on
   hold) [V]: show an honest "We'll help you complete this order" panel with call, WhatsApp and a
   `bulk-order` enquiry. **Never** a dead or fake payment button.
7. **Online payment** (future): load Razorpay's script only when `RAZORPAY.isAvailable`. Open the
   widget with `keyId`, `providerOrderId` and `prefill`, then `POST /checkout/verify`. The webhook
   remains the source of truth; poll the order status on the confirmation page.
8. **Confirmation**: order number, total, ETA and what happens next. Signed-in shoppers link to
   `/account/orders/…`. Guests get a "Track your order" link with the number prefilled. Nothing is
   stored in browser storage: after a refresh the page asks for the contact detail to re-fetch via
   `/orders/track`.

### N.4 Session handling (critical) [V → R]

* Cookies (customer realm, path `/`): `cw_cus_at` (15 min), `cw_cus_rt` (30 d), `cw_cus_csrf`
  (readable, 30 d); guest cart `cw_cart` (httpOnly, 30 d) [V].
* **Signal**: a readable `cw_cus_csrf` cookie means "a session may exist".
* **Boot**: when the signal is present, `POST /auth/refresh` (empty body) inside
  `navigator.locks.request('cw-cus-refresh')` with a `BroadcastChannel` so one tab refreshes and
  the others reuse its result. Keep `accessExpiresAt` **in memory only** (from `tokens.expiresIn`).
* **Before any optional-customer call**: if less than 60 s remain, refresh first (single flight).
  On 401 `NOT_AUTHENTICATED`/`TOKEN_EXPIRED`, refresh once and retry once. On `TOKEN_REUSE` or a
  failed refresh, sign out locally and tell the shopper.
* **After a refresh that followed a gap**, call `POST /cart/merge` (idempotent) to rescue anything
  added while the shopper was silently a guest.
* Never read, store or forward the token from the response body. CSRF header = the `cw_cus_csrf`
  value on every mutation when the signal is present.

### N.5 Account [V/R]

Profile (name, marketing and WhatsApp opt-ins), addresses (book with defaults; versioned PATCH),
orders (list, detail with frozen breakdown, customer-visible timeline, shipments, invoice download,
cancel), and change password. The cancel button is shown for statuses the backend documents as
cancellable (PENDING_PAYMENT, CONFIRMED, PROCESSING), treating it only as a hint: 409 is handled
gracefully, and the backend should add `cancellable` to `OrderDto` (G28). There is no customer
sessions list and no account deletion endpoint.

### N.6 Tracking [V/R]

`/track-order`: an order number plus email or phone form → status timeline, ETA and city. It
accepts `?awb=` for shipment tracking. There is no enumeration: a wrong contact gives the same
"not found" message.

### N.7 Error and state UX map [R]

| Situation | Customer sees | Recovery |
| --- | --- | --- |
| Loading (first) | skeletons matching the final layout | — |
| Refetch / filter change | previous content dimmed, inline progress | — |
| Empty catalog / category | "This collection is being prepared" + other categories + enquiry/WhatsApp | links |
| No filter matches | "No pieces match these filters" + chips to remove + "Clear all" | one click |
| Empty search | tips + categories + contact | links |
| Product unavailable (404 on PDP) | branded 404 + similar category link (resolver first for renamed slugs) | 301 or links |
| Out of stock | disabled add-to-cart, "Notify me" **not offered** (no endpoint), made-to-order explained when relevant | wishlist |
| 401 / expired session | silent refresh; if it fails, "Please sign in again" with the page preserved | sign-in returns |
| 403 `CSRF_TOKEN_INVALID` | re-read the cookie, retry once, then ask to reload | reload |
| 404 | branded 404 page | search + nav |
| 409 conflicts (cart version, price changed, idempotency) | explain what changed and show the new state | confirm again |
| 413 / 415 (not expected for shoppers) | "That request was too large / not supported" | — |
| 422 | field errors mapped from `details[].path`; form-level summary | fix inline |
| 429 | "Too many attempts from your network. Try again in a minute." (Retry-After when readable) | auto-retry for idempotent GETs only |
| 5xx / 503 | "Something went wrong on our side" + reference (`traceId`) + retry | retry, contact |
| Timeout / network | "We couldn't reach ClearWood" + retry; nothing is double-submitted (idempotency) | retry |
| Offline | top banner "You're offline"; actions disabled; queued nothing | auto-recover on `online` |
| Cart conflict across tabs | refetch on focus/visibility; `BroadcastChannel` cart updates | — |

Raw server messages are never shown, except where the backend message is known to be customer-safe
(`coupon.message`, `unavailableReason`, the delivery message). The `traceId` is shown as a reference.

---

## O. Responsive strategy [R]

| Width | Layout decisions |
| --- | --- |
| 320 | single-column content, 2-column product grid with 12 px gaps, reduced type scale, bottom-sheet filters, hamburger nav, full-width buttons |
| 375 / 390 / 412 | same, roomier gutters (20 px); sticky PDP bar; gallery swipe |
| 768 / 820 | 3-column grid; filters stay in a sheet; PDP stacked with a larger gallery; footer 2 columns |
| 1024 | desktop header + mega menu; filter sidebar; PDP two columns; footer 4 columns |
| 1280 / 1366 | 4-column grid; container 1280 (text) / 1440 (grids) |
| 1440 / 1920 | same maximum widths; heroes full-bleed with centred content; larger display type capped at ~72 px; no stretched line lengths (prose ≤ 68 ch) |

Rules: mobile-first CSS; container queries for cards and rails; `aspect-ratio` on every media frame;
`100dvh`-aware drawers; safe-area insets; **no horizontal overflow** at any width. Test with
`scrollWidth - documentElement.clientWidth ≤ 0`, not `innerWidth` (a known ClearWood pitfall: an
`sr-only` element inside an `overflow-x:auto` strip widened the page). Tap targets ≥ 44 px.
Image art direction uses `<picture media>` for hero MOBILE/DESKTOP renditions and `mobileMedia`.

---

## P. Accessibility strategy [R] (WCAG 2.2 AA, a release criterion as in the admin)

* Semantic landmarks (`header`, `nav` with labels, `main`, `footer`), a skip link, one `h1` per
  page, logical heading levels in CMS blocks (block titles are `h2`).
* Keyboard: disclosure mega menu, combobox search, drawers and dialogs with focus trap and return,
  a roving-free simple tab order, visible focus (2 px clay `#B4613A` ring, 3:1 against ivory).
* Dialogs and drawers: Radix Dialog semantics (labelled, `aria-modal`). Close on Esc; scroll lock
  without layout shift.
* Carousels: no autoplay by default. HERO_SLIDER autoplay (config) runs only without reduced
  motion and **always** with a pause button (WCAG 2.2.2). Product rails are scroll-snap lists with
  labelled prev/next buttons.
* Forms: visible labels, `autocomplete`, `inputmode` (pincode and phone), errors tied with
  `aria-describedby` + `aria-invalid`, an error summary with focus on submit, and no
  placeholder-only labels.
* Live regions: add-to-cart ("Added Kabir sofa to your cart"), wishlist changes, filter result
  counts (polite, debounced), errors (assertive only for blocking ones).
* Images: alt text from the API (`alt` / `altText`); decorative images get `alt=""`; product
  names are never duplicated in alt text next to the visible name.
* Colour contrast (computed on ivory `#FAF7F2`): ink 16:1, ink-soft 5.7:1, clay-dark 6.2:1 (white
  on clay-dark 6.6:1), walnut 5.5:1, **clay 4.2:1 → non-text or large text only**, sage 3.3:1 →
  non-text only, sand (line) decorative only.
* Motion: `prefers-reduced-motion` removes transforms, reveals and autoplay. Reduced transparency
  and forced colours are respected (no information carried by colour alone: stock text and
  swatch labels).
* Language `en-IN`; currency announced correctly (₹ glyph + number).
* Tests: axe in component and e2e tests (including contrast), keyboard-only e2e paths, one manual
  screen-reader pass (NVDA + Chrome/Edge, TalkBack) before release.

---

## Q. SEO strategy

* **Metadata** [R]: `generateMetadata` per template from API SEO fields:
  * **Title**: `seo.title`, with `seo.default_title_template` applied only when the title does not
    already contain the site name.
  * **Description**: `seo.description` → `shortDescription` → `seo.default_description`.
  * **Canonical**: absolute (`NEXT_PUBLIC_SITE_URL` + canonical path). PDP `/products/{slug}`,
    category `/{slug}`, collection `/collections/{slug}`, page `canonicalUrl` or `/{slug}`, home `/`.
* **Robots** [R]: `noindex, follow` on search, wishlist, filtered, sorted or paginated listing
  states, pages with `noIndex`, and every page of a non-production build. `/cart`, `/checkout` and
  `/account` are already disallowed by the backend robots.txt [V].
* **Open Graph and Twitter** [R]: `og:type` product or website. Images: PDP gallery LARGE or SQUARE;
  CMS `ogMedia` (hydrated). Categories and collections use a static brand image until G1 and G32
  are fixed. `summary_large_image`.
* **Structured data**:
  * PDP: backend `jsonLd` [V], with **relative URLs made absolute** in the storefront (G20).
    `aggregateRating` only when `ratingCount > 0`, which never happens in production.
  * Home: `Organization` (name, URL, logo once supplied, `sameAs` social links, `contactPoint`) and
    `WebSite` with a `SearchAction` to `/search?q=`.
  * `BreadcrumbList` on category and collection pages.
  * `/stores`: `FurnitureStore` / `LocalBusiness` from real store data [A].
  * **Not used**: FAQPage (no rich results for commerce sites) and Review (no data).
* **Sitemap and robots** [R on V]: nginx proxies `/sitemap*.xml` and `/robots.txt` from the API,
  so there is one source of truth. The backend's `SITEMAP_BASE_URL` must equal the storefront
  origin. G19: the product sitemap ignores visibility and publish date, and the category sitemap
  ignores ancestor activity, so some listed URLs will 404 until that is fixed.
* **Duplicates** [R]: `new-arrivals` exists as a category and as a collection. Link to the category
  from navigation, and give the collection page a canonical pointing to the category when both are
  live [A: confirm which is primary]. `/c/{slug}` and nested paths 301 to `/{slug}`.
* **Status codes** [R]: real 404 (`notFound()`), 301/308 from the resolver, and no soft 404s.
  Empty categories stay 200 with helpful content (they are real categories).
* **Internal linking** [R]: breadcrumbs, category children, related rails, footer "Shop" column,
  help articles linking to policies.
* The API host should send `X-Robots-Tag: noindex` (nginx) so JSON and API robots output never get
  indexed under `api.`.

---

## R. Animation and micro-interaction strategy [R]

Principle: **quiet and physical.** Motion only confirms an action, reveals content or shows
hierarchy. It never blocks input, never moves layout (transform and opacity only), and disappears
under `prefers-reduced-motion`.

| Interaction | Spec |
| --- | --- |
| Tokens | `--ease-out: cubic-bezier(0.16,1,0.3,1)` (from the preset), `--ease-in-out: cubic-bezier(0.65,0,0.35,1)`; durations 120 (colour), 200 (controls), 280 (drawers, preset `cw`), 420 ms (image and section reveals) |
| Image load | LQIP / dominant colour → full image opacity fade 280 ms after `decode()` |
| Card hover | image `scale(1.03)` 420 ms; name underline grows from the left; fine pointer only |
| Section entrance | IntersectionObserver adds `data-inview`: opacity 0→1, translateY 12→0 px, 420 ms, once; stagger ≤ 40 ms × 6. Content is visible without JS (the hidden state applies only with `html.js`) |
| Header | condense and reveal with `transform`; mega panel 200 ms fade + 8 px slide |
| Drawers and sheets | 280 ms slide, backdrop fade; bottom sheet with a drag handle (native scroll, no gesture library) |
| Add to cart | button: label → spinner → check (1.2 s); cart badge bump (scale 1→1.15→1, 240 ms); mini cart opens; live-region message |
| Wishlist | heart fill + 200 ms pop; `aria-pressed` |
| Gallery | CSS scroll-snap on touch; crossfade on desktop thumbnail change; lightbox zoom with transform |
| Page transitions | none in v1. Optional later: the View Transitions API for a shared card→PDP image, as a progressive enhancement behind a flag and only if Core Web Vitals hold |
| Custom cursor | **no global custom cursor.** It hurts usability and accessibility, does nothing on touch, conflicts with text selection and costs main-thread work. Use native cursors (`zoom-in` on the gallery, `grab` on rails). **No magnetic effects.** |
| Countdown (COUNTDOWN_DEAL) | updates visually each second, but the accessible text is the end time; no live announcements |

Libraries: **none** by default (CSS, WAAPI, IntersectionObserver). This is a deliberate deviation
from constitution §7 ("framer-motion"). Justify any motion library by measured need and bundle cost [A].

---

## S. Image and media strategy

**What exists** [V]:

* Storage keys: `{folder}/{yyyy}/{mm}/{cuid}-{slug}[-{label}].{ext}`, served from
  `PUBLIC_MEDIA_BASE_URL` (local driver `/media/*`, 7-day cache) or S3/CDN later.
* Absolute URLs are returned in card, gallery and PDP payloads (`storage.url()`).
* The rendition ladder is in §B; the processor never upscales.
* Placeholders: blurhash, LQIP data URI (≤ 1.5 KB), dominant colour.
* Focal point in basis points; alt text on the media row and a per-product override.
* The minimum shortest side for product gallery images is 1024 px.
* `MAX_IMAGE_DIMENSION` is 4000 px.

**Reusable ClearWood-owned assets** [V]: **none suitable for production.** Demo rasters are
abstract placeholders; there is no logo file, OG image or favicon. The owner must supply the
wordmark or logo (SVG), favicon and app icons, a default OG image (1200×630), and product and
lifestyle photography (brief in §K). Until then, the storefront ships a typographic wordmark
("ClearWood" in Fraunces with "FURNITURES" in small caps), clearly marked as provisional [A].
Third-party imagery is never hotlinked or scraped.

**Rendering approach** [R]:

* **Do not use Next's image optimizer.** It would duplicate the backend pipeline and spend VPS CPU.
  Build one `<ResponsiveImage>` that emits `<picture>` with a `<source type="image/avif|webp">`
  srcset from the API `sources` and an `<img>` fallback (source format), with `width`/`height`,
  `sizes`, `loading`, `decoding="async"`, `fetchpriority`, and the `lqip`/dominant colour as the
  background.
* **LCP**: the first hero slide and the first PDP image get `fetchpriority="high"` and no lazy
  loading. Everything below the fold is lazy.
* **Sizes**: card `(min-width:1280px) 330px, (min-width:768px) 31vw, 48vw`; PDP main
  `(min-width:1024px) 58vw, 100vw`; hero `100vw`.
* **Retina gap**: cards only offer up to 640 px, while a 3-column card at 1440 px wants ~880 px on
  2× screens. Use MEDIUM now and ask for LARGE in card payloads (G6).
* **CMS media** (G2): **never build URLs from storage paths.** Until the backend returns a `url`
  per rendition (backend change BC-1), CMS images use only the API-provided `media.url` (the
  original file), lazy-loaded with known dimensions, and the gap is logged in development.
* **Media IDs with no URL** (G1): do not render (no broken frames). Fall back to typography or
  colour blocks.
* **Video**: product VIDEO plays as `<video preload="none" controls playsinline>`. VIDEO_EMBED
  blocks use a click-to-load facade (poster plus play button), then a `youtube-nocookie` or Vimeo
  iframe on click.
* CSP `img-src` covers `self`, `data:` (LQIP) and the media host(s). The backend root `.env`
  points `S3_PUBLIC_BASE_URL` at `clearwoodfurnituresmumbai.s3.ap-south-1.amazonaws.com`
  (1-year immutable uploads), while `backend/.env` uses the local driver. **[A]** The production
  media host is whichever `storage.url()` returns on the VPS; always take URLs from the API.

---

## T. Performance architecture [R]

### T.1 Topology

```
Browser ──TLS──▶ nginx (storefront host, e.g. www.clearwoodfurnitures.shop)
                  ├─ /_next/static/*        → Next server (immutable, 1 y)
                  ├─ /api/*, /media/*, /media-signed/*, /sitemap*.xml, /robots.txt → API 127.0.0.1:7180
                  └─ /*                      → Next.js standalone server 127.0.0.1:7190 (PM2)
Next server ──loopback HTTP──▶ API 127.0.0.1:7180 (server-side fetches)
```

* Same origin means: no CORS preflights, host-only cookies, a readable CSRF cookie, readable
  `Retry-After`, and CSP `connect-src 'self'`.
* **[A] Topology is not decided.** `infra/README.md` states nginx, TLS and DNS are deliberately
  not configured and the API is loopback-only. The layout above (Option A, same VPS) is the
  recommendation. Option B (storefront on another host, Next rewrites `/api` to the API host)
  needs the API reachable over TLS and loses per-client rate limiting unless the proxy's IP is
  trusted. Option C (browser calls `api.` cross-origin) needs `COOKIE_DOMAIN=.clearwoodfurnitures.shop`
  so the CSRF cookie is readable, and hides `Retry-After`. Confirm with the owner before P10.
* **Storefront route handlers must not live under `/api`**, because nginx sends `/api` to the
  backend. Use `/_cw/*` (for example `/_cw/revalidate`).
* **[A]** The VPS has capacity for a Next process (~250–400 MB RSS), Node ≥ 20.9, nginx and
  IPv6. Confirm this.

### T.2 Rendering split

* **Server Components** for everything anonymous and cacheable: layout (settings, navigation,
  announcement), home and CMS, category, collection, PDP (anonymous prices), FAQ, help, stores.
* **Client islands** only for interaction: header menus, search box, cart and wishlist badges,
  facets, option picker, add to cart, gallery, cart, checkout, account, forms.
* **Personal pages** (cart, checkout, account, wishlist) render in the browser against `/api` with
  `cache: 'no-store'`. The server never refreshes tokens or forwards customer cookies.
* **Personal pricing** (customer groups) [R]: server-rendered prices are the default-group prices,
  exactly what anonymous shoppers see. For signed-in shoppers, the PDP fetches `/price` and cards
  refresh via `POST /catalog/products/batch {ids}` **only when** a probe shows `pricingBasis ≠
  DEFAULT_GROUP`. The cart is always authoritative. **[A]** Confirm whether customer groups will
  be used at all; if not, skip the refresh entirely.

### T.3 Caching

| Data | TTL (server) | Tags |
| --- | --- | --- |
| `/settings/public`, `/version` | 300 s | `settings` |
| Navigation menus | 300 s | `nav` |
| Announcement | 60 s | `cms` |
| CMS home and pages (per device class) | 300 s | `cms`, `cms:{slug}` |
| Category tree | 300 s | `catalog` |
| Category landing + listing page 1 (anonymous) | 60 s | `catalog`, `category:{slug}` |
| Collection | 60 s | `catalog`, `collection:{slug}` |
| PDP + gallery + product FAQs (anonymous) | 120 s | `product:{slug}` |
| Search, cart, wishlist, account, checkout | never | — |

* Use Next 16 **Cache Components** (`"use cache"` + `cacheLife` + `cacheTag`) if the Phase 0 spike
  confirms it works with the chosen fetch layer. Otherwise use `fetch(…, { next: { revalidate,
  tags } })`. Wrap fetch helpers in React `cache()` so metadata, layout and page share one call.
* **Device class** for CMS [G12]: `proxy.ts` (Next 16's renamed middleware) classifies the
  user-agent into mobile or desktop and passes it as a segment or header so the cache splits by
  device. The announcement fetch sends a user-agent containing "Mobile" for the mobile class.
* **On-demand revalidation**: `POST /_cw/revalidate` (HMAC or secret header, tags). Owner-triggered
  for now, backend webhook later (G23).

### T.4 Budgets (enforced in CI)

| Metric | Budget |
| --- | --- |
| LCP (p75, mobile, 4G) | ≤ 2.5 s (target 2.0 s on PLP, PDP, home) |
| CLS | ≤ 0.05 |
| INP | ≤ 200 ms |
| Initial JS per route (gzip) | ≤ 150 KB for home, PLP, PDP and CMS; ≤ 220 KB for cart, checkout and account |
| CSS (gzip) | ≤ 35 KB |
| Fonts | ≤ 2 preloaded files; total ≤ 160 KB; `font-display: swap` + metric-adjusted fallbacks |
| API fan-out per SSR page | ≤ 3 parallel calls beyond the cached layout data |

### T.5 Request budget (rate-limit defence) [R]

A fresh anonymous visitor on a catalog page should make **≤ 2 browser→API calls**:

* No `/cart/summary` until a local "has cart" hint exists (set after the first add).
* No `/wishlists` until a hint exists or the shopper is signed in.
* Recently viewed only when its rail scrolls into view.
* One view beacon per PDP.
* Banner impressions once per banner per session.
* No prefetch of `/search` or personal routes.
* Link prefetch only for in-viewport links on fast connections (skip when `saveData` is set).

---

## U. Proposed design system [R] (derived from `shared/tailwind-preset.cjs` [V])

### U.1 Colour

| Token | Value | Use |
| --- | --- | --- |
| `--cw-ivory` (bg) | `#FAF7F2` | page background (foundation) |
| `--cw-cream` (surface-2) | `#F2ECE3` | section bands, footer, image placeholder panels |
| `--cw-paper` (surface) | `#FFFFFF` | inputs, drawers, dialogs, popovers |
| `--cw-sand` (line) | `#E3DACE` | hairlines and dividers (decorative only) |
| `--cw-ink` | `#1E1A16` | text, dark UI, secondary buttons (outline) |
| `--cw-ink-soft` | `#6B6058` | secondary text (5.7:1) |
| `--cw-input` (admin) | `#8F847A` | form control borders (3.65:1 against white) |
| `--cw-clay` | `#B4613A` | accents, focus ring, active indicators (non-text) |
| `--cw-clay-dark` | `#8F4A2B` | **primary CTA fill** (white text 6.6:1), text links |
| `--cw-clay-deep` (admin hover) | `#7A3F24` | CTA hover and pressed |
| `--cw-walnut` | `#8A5A3B` | wood accent, eyebrows, icons |
| `--cw-sage` | `#7E8C77` | natural accent (non-text) |
| status | success `#24664A`, warning `#8A5300`, danger `#B23B3B`, info `#1F5A8A` (admin values, AA) | stock, errors, notices |

Avoid gradients (except the LQIP blur), neon colours, glass effects and large shadows. Shadows only
on overlays: `0 10px 30px rgba(30,26,22,.08)` and `0 18px 48px rgba(30,26,22,.12)`.

### U.2 Typography

* **Display**: Fraunces Variable (OFL), weight 400–500, `opsz` auto, SOFT ≈ 50, tracking
  −0.01 to −0.02 em; used for headings, hero, product name on the PDP and prices on the PDP.
* **Text and UI**: Inter Variable (OFL), 400 / 500 / 600, `cv11` + `ss01` like the admin, and
  `tabular-nums` for prices and quantities.
* **Self-hosting**: `@fontsource-variable/*` through `next/font/local` (works behind the corporate
  proxy). Include the **latin-ext range for ₹ (U+20B9)** or ship a custom subset: the rupee sign is
  not in the basic latin subset.
* **Scale** (fluid `clamp`):

  | Style | Size / line height |
  | --- | --- |
  | Display | 40 → 72 px / 1.05 |
  | H1 | 32 → 48 px / 1.1 |
  | H2 | 26 → 36 px / 1.15 |
  | H3 | 22 px / 1.25 |
  | Eyebrow | 12 px Inter 600, +0.12 em uppercase |
  | Body L | 18 px / 1.6 |
  | Body | 16 px / 1.6 |
  | Small | 14 px / 1.5 |
  | Caption | 13 px (minimum) |

  Prose width ≤ 68 ch.

### U.3 Space, layout and shape

* 4 px base unit; section rhythm 96 px desktop / 56 px mobile (preset).
* Containers: 1280 px for text and editorial, 1440 px for grids, full-bleed for heroes.
* Gutters: 20 px mobile, 32 px from `md`, 40 px from `xl`.
* 12-column grid on desktop, 8 on tablet, 4 on mobile.
* Breakpoints (preset): 360, 640, 768, 1024, 1280, 1536; test the 11 target widths in §O.
* Radii (preset, used sparingly):

  | Element | Radius |
  | --- | --- |
  | Buttons, chips, badges | pill (999) |
  | Inputs, product and editorial images | sm (8) |
  | Drawers, dialogs, bottom-sheet top corners | md (14) |
  | Large promo tiles only | lg (22) |
  | Full-bleed media | 0 |

### U.4 Components and states

* **Buttons**: primary (clay-dark fill, white text), secondary (ink outline), tertiary (text with
  underline on hover), icon buttons (44 px). Sizes: 48 px default and 40 px compact. Loading,
  disabled and `aria-disabled` states.
* **Inputs**: 48 px height, 16 px text (prevents iOS zoom), paper fill, `--cw-input` border, clay
  focus ring, error state with danger border and message.
* **Badges**: small pill; uses the API colour when AA-safe, otherwise walnut on cream.
* **Toasts**: minimal, bottom-centre on mobile and bottom-left on desktop, polite live region.
  Cart feedback uses the mini-cart drawer instead of toasts.
* **Icons**: lucide-react at 1.5 stroke, 20 / 24 px, `aria-hidden` unless standalone.
* **Imagery**: calm and editorial; consistent frames; no drop shadows on photos; captions in
  ink-soft.

---

## V. Required reusable components [R]

| Area | Components |
| --- | --- |
| Foundation | `SiteShell`, `Container`, `Section`, `Stack/Cluster`, `VisuallyHidden`, `SkipLink`, `ResponsiveImage`, `Price` (paise → ₹ via shared `formatINR`), `CompareAtPrice`, `SavingsTag`, `Badge`, `Icon`, `Spinner`, `Skeleton*`, `LiveRegion`, `RichHtml` (server-side re-sanitised allowlist renderer) |
| Controls | `Button`, `IconButton`, `LinkButton`, `TextField`, `Select`, `Checkbox`, `Radio`, `QuantityStepper`, `PincodeField`, `SwatchGroup`, `OptionChips`, `Accordion` (native `details`), `Tabs`, `Dialog`, `Drawer/BottomSheet`, `Tooltip` (minimal), `Toast` |
| Navigation | `AnnouncementBar`, `UtilityBar`, `Header`, `MegaMenu`, `MobileNavDrawer`, `SearchBox` + `SuggestList`, `CartBadge`, `WishlistBadge`, `AccountMenu`, `Breadcrumbs`, `Footer`, `WhatsAppFab`, `Pagination/ShowMore` |
| Catalog | `ProductCard`, `ProductGrid`, `ProductRail`, `CategoryIndex`, `CategoryHeader`, `FacetPanel` (+ `PriceFacet`, `SwatchFacet`, `CheckboxFacet`), `AppliedFilters`, `SortSelect`, `ResultCount`, `EmptyListing` |
| PDP | `Gallery`, `Lightbox`, `VariantPicker`, `AvailabilityLine`, `DeliveryCheck`, `AddToCart`, `StickyBuyBar`, `SpecsTable`, `Dimensions`, `CareWarranty`, `ProductFaqs`, `CustomiseCta`, `RecentlyViewed` |
| Commerce | `MiniCart`, `CartLine`, `CartIssues`, `PriceChangesNotice`, `CouponField`, `OrderSummary` (breakdown renderer), `SavedForLater`, `WishlistList`, `ShareWishlist`, `CheckoutSteps`, `ContactStep`, `AddressForm`, `AddressPicker`, `ReviewStep`, `PaymentMethods`, `NoPaymentMethodHelp`, `OrderConfirmation`, `OrderTimeline`, `ShipmentList`, `TrackOrderForm` |
| Content | `CmsBlocks` (registry → 21 renderers; NEWSLETTER_SIGNUP renders nothing, G9), `HeroSlider`, `CategoryCircles`, `CollectionFeature`, `SplitBanner`, `FullBanner`, `DealCountdown`, `UspStrip`, `ImageWithText`, `VideoFacade`, `Testimonials`, `FaqAccordion`, `TrustBadges`, `StoreList`, `LeadFormCta`, `InstagramGrid`, `BrandStrip`, `Spacer`, `CustomHtml`, `HomeFallback`, `EnquiryDialog/EnquiryForm`, `HelpArticle`, `HelpfulVote` |
| System | `NotFound`, `ErrorBoundary`/`GlobalError` (with `traceId`), `OfflineBanner`, `SessionProvider` (refresh single-flight), `ApiClient` (browser) + `apiServer` (server, cached), `ErrorMessages` registry |

---

## W. Backend gaps [G]

Classification: **B** = blocks a production launch · **I** = important for a premium storefront ·
**O** = optional · **D** = data/config fix (no code). "Workaround" = what the storefront does
until it is fixed. Nothing is faked.

| ID | Gap | Class | Why it matters | Workaround |
| --- | --- | --- | --- | --- |
| G1 | Public DTOs return media **IDs** without URLs (category icon/banner/mobile banner, collection image/banner, banner-placement media, swatch images, nav icons, `seo.og_default_media_id`, store/testimonial media outside CMS hydration). No public media-by-id endpoint | I | category and collection heroes, banner placements (HOME_STRIP, CATEGORY_TOP, CART_PROMO…), wood-finish swatches and OG images cannot render | typography and colour; CMS blocks (hydrated) for editorial imagery |
| G2 | CMS hydrated media: `sources[].path` (storage key) and the stored `url` column, not driver-resolved URLs | I | no responsive renditions for CMS imagery; breaks if the storage base changes | use the API `url` (original) only; never join paths (BC-1 fixes it) |
| G3 | Navigation resolves CATEGORY to `/c/{slug}`; sitemap, canonical and resolver use `/{slug}`; PDP breadcrumbs use the nested path | I | duplicate URLs, crawl waste | build URLs from `categorySlug`; 301 `/c/*` and nested paths |
| G4 | Seeded footer URLs (`/about`, `/contact`, `/shipping`, `/returns`, `/warranty`, `/privacy`, `/terms`) do not match page slugs; `/returns` has no page | D | dead footer links | fix the URLs in the admin navigation editor before launch |
| G5 | All named limiters are 10/min/IP (`cart-write`, `product-view`, `pincode-lookup`, `coupon-validate`, `checkout*`, `order-track`, `enquiry`); global 120/min/IP; server-rendered traffic from one IP | **B** | carrier NAT and office networks share IPs; crawls and cache misses from the Next server share one bucket → 429s and broken pages | request budget (§T.5), shared server cache. Backend: exempt the trusted loopback SSR client (secret header), key cart/beacon limits per cart session or customer, raise limits, `TRUST_PROXY=loopback`, enable IPv6 |
| G6 | Card has only the PRIMARY image and SMALL/MEDIUM renditions | I | no hover or alternate image; soft images on large retina grids | MEDIUM only; add HOVER + LARGE to the card payload later |
| G7 | PDP `gallery` items have no `role` (video and 360 look like images) | O | wrong rendering | use `/gallery` (roles) |
| G8 | No reviews system; ratings 0 in production | O | no social proof | hide ratings; no Review/AggregateRating markup |
| G9 | No newsletter endpoint (block and setting exist) | O | block cannot work | hide the block |
| G10 | No lead-form field definitions (Prompt 10B) | O | forms are generic | base enquiry schema only |
| G11 | No "Make your own" configurator (Prompt 11) | O | customisation not purchasable | WhatsApp/phone CTA; MAKE_YOUR_OWN categories list products |
| G12 | CMS `device` is DESKTOP/MOBILE only and filters server-side; `RenderedBlock` lacks `deviceVisibility`; the announcement has no `device` param | O | cache split by device; UA sniffing | device class in `proxy.ts`; ask for `device=ALL` + `deviceVisibility` |
| G13 | `Cache-Control: public` on personalised optional-auth responses with no `Vary` | I (latent) | a future CDN could serve one customer group's prices to everyone | never put a shared cache in front of the API for signed-in traffic; ask for `private` when `req.auth` is set |
| G14 | Checkout reads COD enablement/limit from **env**, while `payment.cod.*` settings are editable and public | I | admin edits have no effect; public hints can lie | trust only `session.methods` |
| G15 | Online payment on hold + COD cap default ₹50,000 | **B (business)** | high-ticket orders cannot be placed | honest assisted-order panel (§N.3); owner decision needed |
| G16 | OTP (SMS) and SMTP on hold | I | OTP login, forgot password and email verify unusable | hide via `/version` drivers |
| G17 | Customer returns frozen | O | — | no returns UI or page |
| G18 | `/auth/me` has no customer group or pricing audience | O | personal-price detection is indirect | `pricingBasis` probe |
| G19 | Sitemap lists products regardless of visibility/`publishedAt`, and categories regardless of ancestor activity | I | soft-404 URLs in the sitemap | none in the storefront (proxied as-is); fix the predicates |
| G20 | JSON-LD and `canonicalPath` use relative URLs; Offer lacks shipping and return details | O | structured-data warnings | absolutise in the storefront |
| G21 | No brand listing or brand page endpoint (the resolver maps BRAND to `/brands`) | O | — | no brand pages |
| G22 | Seller legal details and grievance officer not public (`seller.*` private) | I [A] | Indian e-commerce disclosures | a CMS page for now |
| G23 | No outbound cache-invalidation hook to the storefront | O | admin changes appear after the TTL | time-based revalidation + `/_cw/revalidate` |
| G24 | Order numbers contain `/` | O | path encoding through proxies | `%2F` in API calls; catch-all page route; keep nginx `proxy_pass` without a URI part |
| G25 | No popular-searches public endpoint | O | weaker empty-search state | category suggestions |
| G26 | MOBILE menu not seeded | D | — | fall back to MAIN |
| G27 | No reserved-slug protection for storefront route names | O | a category named `search` would be unreachable | document the reserved list for admins |
| G28 | `OrderDto` has no `cancellable` flag | O | the UI must guess | status hint + graceful 409 |
| G29 | Storefront origin missing from backend env (`WEB_ORIGIN`, `CORS_ORIGINS`, `COOKIE_DOMAIN`, `SITEMAP_BASE_URL`, `PUBLIC_MEDIA_BASE_URL`); local stack lacks `:3001` in `CORS_ORIGINS` | D | every POST gets 403 `CORS_ORIGIN_NOT_ALLOWED` | set config; add `http://localhost:3001` to the local stack |
| G30 | Silent downgrade to guest when the access cookie expires (no signal) | I | carts split silently | proactive refresh + merge (§N.4); optional backend header `X-Session-State: expired` |
| G31 | No "notify me when back in stock" and no customer session list or account deletion | O | — | not offered |
| G32 | Default OG media is an ID | O | — | static brand OG image |

**Backend change requests to raise with the backend owner** (not to be done from the storefront
session), in priority order: G5 (rate limits and SSR trust), G15 (payment/COD decision), G1 and G2
(media URLs), G3 (nav URL one-liner), G19 (sitemap predicates), G13 (private caching), G6 (card
hover + LARGE), G12, G14, G20, G28. Data fixes G4, G26 and G29 are admin or config work.

---

## X. Risks and open questions

### X.1 Risks

| # | Risk | Likelihood / impact | Mitigation |
| --- | --- | --- | --- |
| R1 | Production catalog and home are empty; launch quality depends on admin data entry and photography | High / High | empty-state design, home fallback, photography brief, launch checklist |
| R2 | Rate limiting under carrier NAT and SSR (G5) | High / High | request budget, server cache, backend exemption, load test before launch |
| R3 | Orders above the COD cap are impossible while Razorpay is on hold (G15) | High / High | assisted-order path; owner decision |
| R4 | Deployed backend commit and API liveness unknown (proxy blocks checks; §49 said "API not running") | Medium / High | pin contracts to the deployed commit; smoke-test from an unrestricted network |
| R5 | URL scheme conflicts (G3, G4, new-arrivals duplication) | High / Medium | canonical rules, redirects, data fixes |
| R6 | Silent guest downgrade after 15 minutes (G30) | High / Medium | session design §N.4 + e2e test that waits past expiry (short TTL in the local stack) |
| R7 | Next 16 caching model (Cache Components, `proxy.ts`) is new; wrong setup can leak personal data or serve stale prices | Medium / High | server fetches are anonymous only; Phase 0 spike; tests that fail on any `Cookie` header in server fetches |
| R8 | Placeholder testimonials, stores or copy shown as real claims | Medium / High (trust, legal) | confirm with the owner; feature flags per section |
| R9 | Fonts without the ₹ glyph render inconsistently | Medium / Low | latin-ext or custom subset; visual test |
| R10 | Mega menu with ~300 links bloats HTML and hurts usability | Medium / Medium | truncate to 8 per group; render the panel HTML only on desktop |
| R11 | CMS HTML (RICH_TEXT, CUSTOM_HTML, help) rendered raw | Low / High | backend sanitises at write [V]; the storefront re-sanitises on the server with the same allowlist |
| R12 | Contract drift after backend changes | Medium / Medium | vendored contracts + `contracts:check` + endpoint registry gate |
| R13 | `%2F` in order numbers decoded by a proxy or router | Medium / Medium | e2e through nginx preview; keep `proxy_pass` URI-less |
| R14 | Browser caches public API responses across sign-in (60–120 s) | Medium / Low | `cache:'no-store'` on client fetches of personalised endpoints |
| R15 | Performance of cold PDP renders over the network (72–79 queries) | Medium / Medium | server cache 120 s; warm the top pages after deploy |

### X.2 Open questions for the owner [A]

1. Which backend commit is deployed on the VPS, and is the API live at
   `https://api.clearwoodfurnitures.shop`? Production `.env` values for origins, cookies, storage,
   media base URL, COD limit, `TRUST_PROXY`, Redis?
2. Storefront hostname: `www.clearwoodfurnitures.shop` (recommended canonical) or the apex?
3. Logo or wordmark files, favicon, default OG image, and a timeline for product and lifestyle
   photography.
4. Are the seeded testimonials (8 people) and stores (Peenya, Indiranagar) real and approved for
   publication?
5. Payment go-live date (Razorpay) and the intended COD cap. How should orders above the cap be
   handled until then?
6. SMS (OTP) and SMTP go-live dates.
7. Will customer groups (trade, wholesale) be used on the storefront?
8. Approval for the backend change requests in §W.
9. Is there a reference website to study (none was found in the project history)? It would be used
   for principles only, never cloned.
10. Legal disclosures (seller legal name, address, grievance officer) and the "Returns &
    Cancellation" footer wording.
11. Analytics and consent approach (none recommended until decided; no third-party scripts).
12. VPS resources (RAM/CPU), Node version, IPv6 availability.
13. Should `new-arrivals` be promoted as the category (recommended) or the collection?

---

## Y. Recommended dependencies

| Package | Why it earns its bytes | Scope |
| --- | --- | --- |
| `next` 16.3.x, `react` / `react-dom` 19.x, `typescript` 5.9 | SSR, streaming, route splitting, metadata; same versions as the admin | runtime |
| `tailwindcss` 4 + `@tailwindcss/postcss` | zero-runtime styling, house standard, tokens as CSS variables | build |
| `@tanstack/react-query` 5 | cart, wishlist, account and checkout server state (dedupe, invalidation, optimistic updates, retry rules); loaded only in client islands that need it | client |
| `zod` 3.25.76 (pinned like the admin) | reuse the backend's own request schemas for forms | client, form routes only |
| `react-hook-form` + `@hookform/resolvers` | checkout, address, auth and enquiry forms with minimal re-renders | client, lazy |
| `radix-ui` (Dialog, Popover; others only if needed) | robust focus management for drawers and dialogs | client, lazy where possible |
| `lucide-react` | tree-shaken icons, same as the admin | client |
| `clsx`, `tailwind-merge`, `class-variance-authority` | variant classes (tiny) | client |
| `@fontsource-variable/inter`, `@fontsource-variable/fraunces` | self-hosted OFL fonts that install behind the corporate proxy | build |
| `sanitize-html` (server only) | defence-in-depth re-sanitising of CMS and help HTML in server components; never shipped to the client | server |
| Dev: `vitest`, `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `msw`, `axe-core`, `@axe-core/playwright`, `@playwright/test`, `eslint` + `eslint-config-next`, `prettier` + `prettier-plugin-tailwindcss`, `tsx`, `@lhci/cli` (Lighthouse CI) | the admin's QA bar plus performance checks | dev |

**Deliberately not used**: framer-motion or motion (CSS/WAAPI suffice), carousel libraries
(scroll-snap), Redux/Zustand (React state + Query), axios/ky (fetch wrapper), lodash, date
libraries (`Intl`), image-zoom libraries, blurhash decoders (the LQIP data URI is already
provided), i18n libraries (single locale `en-IN`), analytics SDKs, the Next image optimizer, and
sonner (the mini cart and live region cover feedback; add later if a toast system is needed).

---

## Z. Implementation phases (in order)

Each phase ends with its gate green: typecheck, lint, format, unit/component tests, build, bundle
budget and relevant e2e. Re-run the whole pipeline at phase close.

| Phase | Scope | Exit criteria |
| --- | --- | --- |
| **P0: Foundation and spikes** | Next 16 app scaffold (TS strict, Tailwind 4, ESLint, Prettier), `contracts:sync/check` vendoring backend `shared/src` + the non-admin route inventory pinned to the **deployed** commit, endpoint registry + coverage gate (auth/CSRF/idempotency/rate limit; never call returns, webhooks or on-hold verify), env config, server API client (cached, anonymous, loopback) and browser client (same-origin, CSRF, idempotency, refresh single flight), error-message registry, dev rewrites for `/api` + `/media` to the local stack (`:7181`) on port `3001`, CSP/security headers, `proxy.ts` device class. **Spikes**: Cache Components vs `fetch` revalidate; inclusive-GST breakdown samples; `%2F` order numbers through the proxy; ₹ glyph subsetting | `npm run verify` green; `/_cw/health` page shows API version and drivers; local stack reachable with `CORS_ORIGINS` including `:3001` |
| **P1: Design system** | tokens, fonts, type scale, primitives (§V Foundation + Controls), `ResponsiveImage`, `Price`, skeletons, dialogs and drawers; a dev-only design-system page (excluded from production) | axe clean; visual snapshots at 375/1280; contrast tests |
| **P2: Global shell** | announcement, utility bar, header, mega menu, mobile drawer, search box shell, footer, WhatsApp FAB, 404/error/offline pages, metadata base, Organization/WebSite JSON-LD, robots/sitemap proxy in dev | keyboard e2e for nav; no overflow at 11 widths; LCP-neutral header |
| **P3: Catalog browse** | root `[slug]` resolver (category → page → resolve → 404), `/c/*` and nested redirects, category landing + PLP, `/products`, collections index and detail, facets/sort/pagination with URL state, SERVICE landing with the enquiry form, empty states | PLP e2e (filters, back button, share URL); ≤ 150 KB JS |
| **P4: PDP** | gallery + lightbox, variant picker (local resolution + price/gallery fetch), price, availability, delivery check, add to cart (idempotent) + mini cart, wishlist toggle, specs, dimensions, care, FAQs, rails, JSON-LD (absolute), view beacon, sticky buy bar | PDP e2e including out-of-stock, made-to-order and variant URLs; LCP ≤ 2.5 s in Lighthouse CI |
| **P5: CMS and content** | block renderer (21 types), home (CMS or fallback), CMS pages, FAQ, help centre, stores, enquiry dialogs (4 form keys + honeypot), track order + AWB | every block type rendered from fixtures; publish-to-live within the TTL on the local stack |
| **P6: Search** | typeahead, `/search` with facets and groups, zero-results, click tracking | combobox a11y; no prefetch of search |
| **P7: Cart and wishlist** | `/cart` (issues, autoFix, price changes, coupon, pincode, save for later), wishlist lists, share, shared view, badges with request budget | e2e: guest add → cart → edit → coupon → pincode |
| **P8: Auth and account** | login, register, capability-gated OTP/forgot/verify, session provider (Web Locks + BroadcastChannel), merge handling, profile, addresses, orders (detail, timeline, shipments, invoice, cancel) | e2e: guest cart merges on login; refresh past access expiry keeps the customer cart |
| **P9: Checkout** | steps, addresses, methods from the API, place with Idempotency-Key, `PRICE_CHANGED`, expiry, no-method assisted path, COD confirmation, guest confirmation via tracking; Razorpay path behind availability (not enabled) | e2e: guest COD order on the local stack; retry does not double-place; >₹50k shows the assisted path |
| **P10: Hardening and release** | performance tuning, bundle and Lighthouse budgets, full a11y audit (axe + manual screen reader), SEO audit (metadata, canonicals, JSON-LD validation, sitemap/robots via nginx preview), responsive screenshot matrix (11 widths × key templates), error-state matrix (401/403/404/409/413/415/422/429/5xx/offline via the fake API), security review (CSP, cookies, no storage of tokens), nginx vhost + PM2 config + release/rollback runbook, launch checklist (data fixes G4/G26/G29, photography, confirmations §X.2) | all gates green; go-live checklist signed by the owner |

### Test strategy (applies to every phase) [R]

* **Unit**: formatters (paise → ₹, mm → cm/in, IST dates), URL builders and canonical rules,
  facet ↔ URL serialisation (CSV rule), error mapper, image srcset/sizes builder, device classifier,
  session refresh state machine.
* **API contract**: vendored contracts pinned by sha256; endpoint registry checked against the
  route inventory (method, path, auth, CSRF, idempotency, rate limit); MSW handlers typed from
  DTOs; a gate that fails if an on-hold or frozen route is referenced; a test that server fetches
  never carry `Cookie` or `Authorization`.
* **Component** (Vitest + Testing Library + axe): card, price, variant picker, facets, cart line,
  summary, forms (422 mapping), header and mega menu keyboard, dialogs (focus trap and return), CMS
  blocks from fixtures.
* **Integration**: server data layer with MSW (node); `generateMetadata` snapshots; JSON-LD parse
  and required fields.
* **E2E, fake API** (contract-faithful, deterministic): empty catalog, all error codes and 429 with
  `Retry-After`, offline, slow network, expired session, price changed, no payment method.
* **E2E, real local backend** (`admin_clearwood/local-stack`, `SEED_DEMO=true`, Edge channel,
  desktop + Pixel 7): browse → filter → PDP → add → cart → guest COD checkout → confirmation →
  track; login merge; wishlist share; search; enquiry; CMS publish → visible after the TTL.
* **Responsive**: Playwright screenshots at 320/375/390/412/768/820/1024/1280/1366/1440/1920 for
  home, PLP, PDP, cart, checkout, account, a CMS page, 404; assert
  `scrollWidth - documentElement.clientWidth ≤ 0`.
* **Accessibility**: axe (including colour contrast) on every e2e state; keyboard-only journeys;
  reduced-motion run; one manual screen-reader pass per release.
* **Visual regression**: `toHaveScreenshot` for the design-system page and key templates with
  dynamic data masked.
* **Performance**: Lighthouse CI budgets (mobile) for home, PLP and PDP; bundle report per route;
  optional RUM via `web-vitals` sent to our own endpoint later.
* **SEO**: per-template title, description, canonical and robots assertions; real 404 statuses;
  resolver 301s; sitemap and robots served on the storefront host.
* **Security**: CSP violation report check in e2e, cookie flags, CSRF header present on signed-in
  mutations, no tokens or personal data in `localStorage`/`sessionStorage`.

---

## Appendix 1: Environment variables for the storefront [R]

| Variable | Scope | Example | Notes |
| --- | --- | --- | --- |
| `CLEARWOOD_API_ORIGIN` | server | `http://127.0.0.1:7180` (prod) / `http://127.0.0.1:7181` (local stack) | server fetch base and dev rewrites |
| `CLEARWOOD_INTERNAL_TOKEN` | server | secret | only once the backend accepts a trusted-SSR header (G5) |
| `CLEARWOOD_REVALIDATE_SECRET` | server | secret | `/_cw/revalidate` |
| `NEXT_PUBLIC_SITE_URL` | public | `https://www.clearwoodfurnitures.shop` | must equal the backend `SITEMAP_BASE_URL` |
| `NEXT_PUBLIC_API_BASE_URL` | public | `/api/v1` | same origin |
| `NEXT_PUBLIC_APP_ENV` | public | `production` / `staging` / `development` | non-production → `noindex` + environment badge |

Backend `.env` for the storefront host (configuration, not code; owner action):
`WEB_ORIGIN`, `CORS_ORIGINS` (+ storefront origin), `COOKIE_DOMAIN` (storefront host, host-only
isolation from `admin.`), `SITEMAP_BASE_URL`, `PUBLIC_MEDIA_BASE_URL`, `AUTH_COOKIE_SECURE=true`,
`TRUST_PROXY=loopback`, `CACHE_DRIVER=redis`.

## Appendix 2: Known pitfalls from earlier ClearWood work (carry into implementation)

* Browsers send `Origin` on same-origin POSTs, so an origin missing from `CORS_ORIGINS` makes
  every mutation 403.
* When the access cookie's max-age equals the token TTL, expiry shows up as a missing cookie
  (`NOT_AUTHENTICATED`, or a silent guest on optional routes), not as `TOKEN_EXPIRED`. Refresh on
  both and serialise refresh across tabs (Web Locks), because refresh-token reuse revokes the
  whole family.
* Next.js dev breaks under a strict `script-src 'self'` CSP. Apply the CSP per mode.
* Playwright: `locator.isVisible({timeout})` does not wait; use `waitFor`. `aria-disabled` needs
  `click({force:true})` to prove a no-op. A closed `<details>` still reports child boxes.
* An `sr-only` absolute element inside an `overflow-x:auto` strip widened the whole page on
  mobile. Test overflow with `scrollWidth - documentElement.clientWidth`.
* Run e2e only against a fresh build (a stale build once hid new UI).
* An explicit `undefined` argument triggers a default parameter value; use sentinels (`null`,
  `Infinity`).
* Two native `<dialog>` drawers: closing A to open B fires A's `close`; only close when the
  current id matches.
* Windows PowerShell 5.1: never rewrite source files from PowerShell (encoding corruption); use the
  editor tools or Node.
* `npm install` behind the corporate proxy needs `NODE_OPTIONS=--use-system-ca`.
