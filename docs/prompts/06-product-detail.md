# PROMPT 06 — Product Detail Page

> **Status: READY. Run it after Prompt 05** (finalised by the lead on 2026-11-30 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §4.5 and the lead's 14 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified by the lead on 2026-11-30)**: Prompt 05 is complete at HEAD `d9f6a38`
> (= `origin/main`): `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real`
> green. The local stack must be up (RULES §9), **including the admin UI** at
> `http://localhost:3000`, because the proofs in B9 use it; backend `main` at `7a87ffb` with
> instant revalidation pointed at `:3001`; contracts pinned (`npm run contracts:check`).
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10):
> never a placeholder photo, never an empty frame.
>
> **Two parts, one hard checkpoint.** Part A (route, data, state) must be complete, green and
> committed before Part B (the UI) starts. If the session runs short, stop at a green commit, write
> the exact next step in `docs/PROGRESS.md`, and mark the REPORT **PARTIAL**. The owner resumes
> with: `Resume: read docs/PROGRESS.md, then continue docs/prompts/06-product-detail.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. The
product page is where a shopper decides. It must answer, on the first screen and in plain words:
**what is it, what does it cost, can I have it, when, and how do I buy it**. It must be fast on a
mid-range phone, honest about availability, and never invent a number: every price, saving, tax
line, stock state and delivery promise comes from the backend.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Arrive, phone** (390×844, cold) | the first image, the name, the price and the availability line are visible without scrolling; the primary action is on screen (in the buy box or the sticky bar); exactly one priority image; nothing shifts | e2e geometry; CLS = 0 |
| **Arrive, desktop** (1440×900) | gallery left, buy box right: name, price, availability, the options and "Add to cart" visible without scrolling | e2e geometry |
| **Open an old or wrong URL** | a renamed slug 301s to the current one (query kept); an unknown, inactive or deleted product is the branded 404 with status 404, rendered on the server | proxy unit tests; e2e on both stacks, JS disabled |
| **Choose an option** | the control changes in the same frame; price, gallery and availability follow without a page load (`/price` and `/gallery` fetched in parallel); `?variant=` follows with `replaceState`; the canonical never carries it | unit tests (resolution) + e2e (request log, URL, canonical) |
| **An impossible combination** | it is visibly disabled but still focusable, and says why ("Not available in Grey") | component test + e2e keyboard |
| **No JavaScript** | the default variant renders correctly; every option is a link (`GET ?variant=`) that renders that variant on the server | JS-disabled e2e |
| **Is it available?** | In stock / Only a few left / Out of stock / Made to order (with the lead time) / Pre-order, said **once**, in plain words; `stockQty` is never shown | component tests + fixtures + baselines |
| **Look closely** | a lightbox at the largest rendition; 2× zoom with pointer pan and pinch; arrow keys; Esc closes; focus returns to the opener | e2e keyboard + axe with the lightbox open |
| **Read the details** | description, care and the manufacturing note are plain-text paragraphs; specifications are a table; dimensions in cm **and** inches; FAQs from the API (none: no section) | component tests (HTML-looking text stays text) + e2e |
| **Will it reach me?** | a pincode check (6 digits, first 1–9) shows the delivery days and COD exactly as returned; the pincode is remembered on this device | unit + e2e on both stacks |
| **Add to cart** | one Idempotency-Key per click (a double-click adds once); a small mini cart opens with the lines, quantities, the subtotal from the API and "Remove"; focus moves in and returns; errors (out of stock, limit, network) are calm and in place | fake e2e (request log) + real e2e (cart lines) |
| **Make it mine** | a customisable product shows "Customise this" with WhatsApp (product name, slug and chosen variant pre-filled) and the enquiry when a form is offered | component + e2e |
| **Scroll on a phone** | a sticky add-to-cart bar appears once the main button leaves the screen; it never covers content, the WhatsApp button or the bottom safe area | e2e geometry at 390 |
| **Leave for a product, come back** | the listing is restored exactly (filters, pages, scroll), as D29 proved | e2e on both stacks |
| **Something fails** | a failed `/price` or `/gallery` keeps the last good state and says so calmly; the rest of the page works | fake-API error e2e |
| **Keyboard or screen reader** | options are named radio groups; price and availability changes and "Added to cart" are announced; visible focus everywhere | axe (page, lightbox, mini cart) + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Product-page rules:

1. **The server renders every state that has a URL**: the default variant and `?variant=<id>`.
   JavaScript only makes changes instant.
2. **Never compute money in the browser.** Prices, savings, tax and totals come from the API in
   integer paise and are formatted to INR only at render (`formatINR`).
3. **One always-loaded island for the buy box.** The lightbox and the mini cart load on demand
   (`next/dynamic` on first use). Budgets: initial JS ≤ `/` + **8 KB gzip** (and under the 150 KB
   hard cap); HTML ≤ **60 KB gzip**; LCP ≤ 2.5 s and CLS 0 at 390 (4× CPU, 150 ms RTT).
4. **Exactly one priority image**: the first gallery image.
5. **Explicit non-goals** (don't build them): writing or listing reviews (no API), wishlist (09),
   the cart page and checkout (09), compare, AR or 3D viewers, recently viewed, Q&A, share widgets,
   zoom or carousel libraries, autoplaying anything.

### The lead's decisions (binding)

1. **Route**: `/products/{slug}` is decided in `src/proxy.ts` before rendering (D27): a live
   product renders; a renamed slug 301s to the current slug; unknown, inactive or deleted is the
   server-rendered branded 404. Flip `PRODUCT_PAGES_LIVE` so cards link and hover-prefetch to it
   (D31).
2. **Data**: `GET /catalog/products/{slug}`, `/options`, `/gallery`, `/price`, `/related`,
   `/content/faqs?productSlug=`, and `POST /view` (`sendBeacon`, once per view, 429 ignored).
   Cache tags from the umbrella set (`catalog`). Read the pinned contracts first; never guess a
   field.
3. **Price**: **always** from `/price` (the backend pricing engine). Never compute prices,
   savings, tax or totals in the browser. Money is integer paise, formatted to INR at render. Show
   savings (MRP struck through, "% off") only when the API returns them **and** the settings allow
   it.
4. **Variants**: resolve the selection locally from `options.combinations`; unavailable
   combinations are visibly disabled but focusable, with a reason; on change fetch `/price` and
   `/gallery` in parallel; `?variant=<id>` via `replaceState`; the canonical never carries
   `?variant`. Without JavaScript the default variant renders correctly and option choices work as
   links (`GET`).
5. **Availability**: In stock / Out of stock / Made to order (with lead time) / Pre-order, stated
   once in plain words. Never show `stockQty` numbers.
6. **Customisation** ("Make your own"): when `allowCustomization` is true, show a clear
   "Customise this" block with a WhatsApp link and an enquiry link carrying the product name, slug
   and chosen variant. The shop's phone and WhatsApp come from settings, never hardcoded.
7. **Gallery**: roles from `/gallery`; the lightbox at XLARGE (the largest rendition the payload
   has), 2× zoom with pointer pan and pinch, arrow keys, Esc, focus returns; DIMENSION_SHEET goes
   to the Dimensions section; VIDEO as `<video>` (no autoplay with sound); THREE_SIXTY as a still.
   No photos: the designed empty state (D10). The first image is the only priority image.
8. **Content**: description, care and the manufacturing note are **plain text** split on blank
   lines, never HTML (F2). Specifications as a table; dimensions in cm and inches. FAQs from the API
   (hidden when none). Relation rails (`relationGroups` + `related`) lazy below the fold. Ratings
   and reviews hidden unless the API returns them.
9. **Delivery**: a pincode check through the serviceability endpoint; 6 digits, first digit 1–9;
   the pincode remembered in `localStorage` on this device; ETA days and COD shown only as
   returned.
10. **Cart** (Prompt 09 has not landed): "Add to cart" calls the cart API with **one
    Idempotency-Key per click** (double-click safe), guest carts supported through the existing
    session core, then opens a small mini-cart drawer (lines, quantity, the subtotal from the API
    breakdown, remove). "View cart / Checkout" stays hidden behind a `CART_PAGE_LIVE` flag until
    Prompt 09. Errors (out of stock, limit, network) are calm, in place, never raw backend text.
11. **Phones**: a sticky add-to-cart bar that never covers content, the WhatsApp button or the
    cookie bar, and respects safe-area insets.
12. **SEO**: title and description from the SEO fields with fallbacks; absolute JSON-LD Product +
    Offer (price from `/price`, availability mapped) + BreadcrumbList via the primary category
    path.
13. **Back** from the PDP restores the listing (filters, pages, scroll) exactly as D29 proved; add
    an e2e.
14. **Missing backend data**: never work around it with fake data. Record it as a backend gap
    (BC-xx) in the REPORT and render the designed fallback.

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§4 API, §6 D1–D13, §8 security incl. the HTML rule, §11–§14), and
   "The three standards" in `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §5 (PDP); `docs/design/DESIGN_LANGUAGE.md` §5.9–§5.17 (gallery,
   buy box, options, price, availability, delivery, drawers, toasts, live regions), §6.2 (rails),
   §8 (states), §9 (SEO); `docs/DECISIONS.md` D6, D10, D21, D27–D32.
3. Contracts: `src/contracts/shared/types/storefront.ts` (`ProductDetailDto`,
   `OptionAvailabilityDto`, `StorefrontVariantDto`, `SpecGroupDto`, `DimensionsDto`),
   `types/media.ts` (`ProductGalleryDto`), the pricing `PriceBreakdown`, the cart DTO and schemas,
   and `src/lib/api/endpoints.ts` (`product`, `gallery`, `options`, `price`, `related`, `view`,
   `serviceability`, `faqs`, `cart.*`).
4. The code you extend: `src/proxy.ts` and `src/lib/catalog/resolve-root.ts` (D27);
   `src/lib/api/{server,browser,endpoints}.ts`; `src/lib/data/catalog.ts`; `src/lib/urls.ts`
   (`PRODUCT_PAGES_LIVE`); `src/components/product/{product-card,card-interactions}.tsx`;
   `src/components/media/responsive-image.tsx` and `src/lib/media/{resolve,sizes}.ts`;
   `src/components/ui/{button,overlay,price}.tsx`; `src/components/enquiry/*`;
   `src/components/seo/structured-data.tsx`; the WhatsApp button and `telHref`/`whatsappHref` in
   `src/components/shell/`; `src/lib/format`; `src/lib/announce.ts`.

## 4. Decided facts (verified by the lead; don't rediscover them)

| # | Fact | Source |
| --- | --- | --- |
| 1 | `GET /catalog/resolve?path=/products/{slug}` resolves the **last** segment, products first. Reachable = not deleted, `ACTIVE`, visibility reachable, `publishedAt` ≤ now → `{type: 'PRODUCT', entity}`. A renamed slug → `{type: 'REDIRECT', redirectTo: '/products/{new}', statusCode: 301}` (up to 3 hops). Anything else → `NOT_FOUND` | `backend/src/modules/storefront/redirect.service.ts`; `storefront.repository.ts:40` |
| 2 | `GET /catalog/products/{slug}`: 404 when unknown; `Cache-Control: public, max-age=120, stale-while-revalidate=60`; query `variantId`, `optionValueIds` (CSV), `qty`, `pincode`, `couponCode`. The DTO embeds `options` (identical to `/options`), `price` (the default variant's breakdown), `related` (8), `relationGroups`, `frequentlyBoughtTogether`, `specs`, `dimensions` (mm, grams), `delivery` (null without a pincode), `seo`, `jsonLd`, `badges`, `showSavingsBadge`, `ratingAvgBp` (44000 = 4.4) and `ratingCount` | contracts; `storefront.controller.ts` |
| 3 | The backend `jsonLd` Product has a **relative** offer `url`, absolute API-origin image URLs and `aggregateRating`; its BreadcrumbList uses nested paths and the root crumb's `name` can be the raw slug ("sofas"). Use the category tree's names for crumbs and flat `/{slug}` links (as the landings do) | local API |
| 4 | `GET …/price?variantId=&qty=` returns a `PriceBreakdown`: `lines[0]` has `unitPricePaise` (the price), `listPricePaise` (MRP), `savingsPaise`, `savingsPercentBp`, `taxRateBp`, `isMadeToOrder`, `leadTimeDays`; `pricesIncludeTax` is **false** locally (GST is added on top, 18%). `grandTotalPaise` includes default shipping: never show totals on the PDP. A `variantId` of another product → 404. No cache headers | `pricing.controller.ts`; local API |
| 5 | `GET …/gallery?variantId=&device=` items: `role` (PRIMARY, HOVER, GALLERY, LIFESTYLE, DIMENSION_SHEET, VIDEO, THREE_SIXTY), `position`, `deviceTarget`, `variantId`, `attributeValueId`, `width`, `height`, renditions. Local data has only the first four roles and renditions up to LARGE (the originals are 1200×900, so no XLARGE exists) | `media.routes.ts:502`; local API |
| 6 | `options.combinations` has one entry per sellable variant (`{variantId, valueIds, isInStock}`) and can be **sparse** (Amber: Grey+Linen, Navy+Velvet, Beige+Cotton out of stock), so a naïve per-attribute choice dead-ends. Made-to-order variants report `inStock: true`, `stockStatus: MADE_TO_ORDER` and their own `leadTimeDays` (28, 28, 35). No PREORDER product exists locally: cover it with fixtures | local API |
| 7 | `/content/faqs?productSlug=X` returns the product's FAQs **plus every untargeted FAQ** (34 locally); add `&visibility=PRODUCT` for the product's own (1 locally). Answers are HTML (sanitised by the backend at write); RULES §8 requires a server-side re-sanitise with the backend allowlist (`sanitize-html`, server only) | `faq.service.ts`; RULES §8 |
| 8 | `GET /shipping/serviceability/{pincode}` (`^[1-9][0-9]{5}$`) → `{isServiceable, codAvailable, etaMinDays, etaMaxDays, city, state, zoneName, matchedBy}`. Unknown pincodes fall into the default zone (999999: serviceable, no COD) | `pricing.routes.ts:296` |
| 9 | `POST …/view` takes `{sessionId?, variantId?}`, needs no CSRF and is rate-limited (`product-view`) | `storefront.routes.ts` |
| 10 | Cart: `POST /cart/items` (`{slug, variantId, optionValueIds, qty}`; CSRF when the cookie exists; an Idempotency-Key) → 201 and an httpOnly `cw_cart` guest cookie; the **same key replays** the same result. `PATCH /cart/items/{id}` `{qty}` clamps and returns `issues[]` (e.g. `INSUFFICIENT_STOCK`, BLOCKING, whose backend message contains the stock number: never show it); `DELETE /cart/items/{id}`. Adding an out-of-stock variant → 404 "That option is not available". `CartDto`: `lines` (name, variantName, options, image, qty, unit and line totals), `breakdown.subtotalPaise`, `itemCount`, `issues`, `version` | `cart.routes.ts`; local API through `:3001` |
| 11 | An enquiry `formKey` must be **offered by a live surface** (an active nav LEAD_FORM item, a live category's `leadFormKey`, or an active LEAD_FORM_CTA block). There is no product-level form key, and none of the six customisable products' categories has one today | `enquiry.repository.ts:120`; local API |
| 12 | Locally: customisable (all made to order) = the three `make-your-own-*` products, `kala-inlay-coffee-table`, `atelier-6-seater-dining-set`, `swapna-custom-mattress`; out of stock = `rajwada-diwan`, `jodi-2-seater-dining-set`; sampled `relationGroups` are empty (`related` falls back to best sellers) | local API |
| 13 | Settings carry `phone`, `whatsapp`, `businessHours`, `showSavingsBadge`; there is no tax-display setting, so use the breakdown's `pricesIncludeTax` | `src/lib/data/settings.ts` |
| 14 | There is no session core beyond `browserRequest` (CSRF header when the cookie exists, Idempotency-Key, same-origin, `no-store`); every shopper is a guest until Prompt 10 | `src/lib/api/browser.ts` |

## 5. Routes (under `src/app/[device]/`)

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/products/{slug}` | `proxy.ts` → `products/[slug]/page.tsx` | live → render (`instant = false`, no `loading.tsx`: D28) |
| `/products/{slug}?variant={id}` | the same page | renders that variant when it belongs to the product, else the default; canonical without `?variant` |
| `/products/{old}` | `proxy.ts` | 301 → `/products/{current}`, query kept, same-site guard |
| `/products/{unknown}`, inactive, deleted, `/products/{slug}/x` | `proxy.ts` | the branded 404, status 404, server-rendered |

---

## Part A — Route, data and state

Commit after each task once its gates pass; every commit typechecks.

### A1. The product decision in the proxy

A pure `decideProduct(resolution, slug)` next to `decideRoot` (render / redirect / not found), unit
tested; `proxy.ts` calls the cached resolver for `/products/{slug}` (the path cache cleared by the
`catalog` tag); resolver failure fails **open** (render). Flip `PRODUCT_PAGES_LIVE`; add
`CART_PAGE_LIVE = false`. Update `verify-production.sh` expectations that assumed no PDP.

### A2. Data readers

Server readers in `src/lib/data/` for the detail, gallery, related, product FAQs
(`visibility=PRODUCT`) and the **price** (cached for a short life with the `catalog` and
`product:{slug}` tags, so warm renders make no API call and admin changes refresh instantly).
Browser calls (`/price`, `/gallery`, serviceability, view, cart) go through `browserRequest`.

### A3. Variant state (pure, unit-tested)

`src/lib/product/variants.ts`: a cascade in attribute order (a value is enabled when a combination
contains it together with the choices made for the attributes before it); choosing a value keeps
later choices when still possible, otherwise the first possible one (in stock first); the reason
text for a disabled value; `?variant` parsing that ignores ids of other products.

### A4. Price and availability (pure, unit-tested)

The price view model from the breakdown line (price, MRP and savings only when present and
allowed, the tax note from `taxRateBp`/`pricesIncludeTax`); availability words from
`stockStatus` + `leadTimeDays` (never `stockQty`); plain-text paragraphs; pincode validation;
dimensions in cm and inches.

### A5. SEO

`generateMetadata` from `seo` with fallbacks (name, short description), the absolute canonical
without query; JSON-LD from the backend Product made absolute with **our** Offer (price from
`/price`, availability mapped: IN_STOCK/LOW_STOCK → InStock, OUT_OF_STOCK → OutOfStock,
MADE_TO_ORDER → MadeToOrder, PREORDER → PreOrder); BreadcrumbList from the primary category path
with tree names.

### A6. Tests for Part A

Unit tests for A1–A5; fake-API e2e for the 200 / 301 / 404 routing, the canonical and the JSON-LD.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 06
Part A complete".

---

## Part B — The product page UI

### B1. Layout and gallery (§5.9)

* ≥ 1024 px: the gallery (58%) and a sticky buy box; below, full-width sections. < 1024 px: the
  gallery as a swipeable track (transforms, as D31) with a counter, then the buy box.
* The gallery is server-rendered from `/gallery` (device-aware), the first image `priority`, the
  others lazy; thumbnails as buttons; VIDEO as `<video controls preload="metadata" playsinline>`
  (never autoplay with sound); THREE_SIXTY as a still; DIMENSION_SHEET moves to Dimensions.
* No images: the designed empty state (D10).

### B2. Lightbox (lazy chunk)

A dialog with the largest rendition, previous/next, a counter, 2× zoom (double-click, a button or
pinch), pointer pan while zoomed, arrow keys, Esc, focus trap and focus return; respects
`prefers-reduced-motion`; axe clean.

### B3. Buy box (the island) and the phone bar

* Eyebrow (brand or primary category), the `h1`, the subtitle, at most two badges, the rating
  text only when `ratingCount > 0`.
* Price from `/price`: tabular, MRP struck through and "% off" only when allowed; the tax note.
* Availability, once. Options as radio groups (swatches for colours, chips otherwise) that are
  links without JavaScript; the selected value named in the legend; disabled values focusable
  with the reason.
* Quantity stepper within `minOrderQty`/`maxOrderQty`; "Add to cart" (aria-disabled with the
  reason when out of stock or the price is missing).
* Below 1024 px: the sticky bar (name, price, the action) once the main button leaves the screen;
  the page reserves its height; the WhatsApp button lifts above it; `env(safe-area-inset-bottom)`.

### B4. Customise this

When `allowCustomization`: a calm panel with WhatsApp (`wa.me` with the product name, slug,
variant and URL pre-filled) and the phone from settings; the enquiry dialog (product context and a
pre-filled message) only when a form key is offered by the product's categories (fact 11);
otherwise record the gap (no product customisation form) and keep WhatsApp and phone.

### B5. Delivery

The pincode form (`inputmode="numeric"`, inline validation), the result in plain words (city,
"Delivery in 5–8 days", "Cash on delivery available" only when returned), the pincode remembered
and re-checked on the next PDP; not serviceable and failure states.

### B6. Add to cart and the mini cart (lazy chunk)

One Idempotency-Key per click (a retry of the same click reuses it); the button busy while
pending; then a right drawer (bottom sheet on phones) with the lines (image, name, options,
quantity stepper, line price), "Remove", the subtotal from `breakdown.subtotalPaise` and a note
that tax and delivery are calculated at checkout; "View cart / Checkout" only when
`CART_PAGE_LIVE`. Errors mapped to our own copy; `issues[]` codes mapped to plain words without
numbers. "Added to cart" announced.

### B7. Information sections

Description (plain text), Specifications (a table per group), Dimensions (L × W × H and seat
height in cm and inches, weight in kg, the dimension sheet), Care, "How it's made"
(manufacturing note, in-house badge), Warranty and assembly facts; FAQs (product-targeted,
sanitised answers, native `<details>`), each section hidden when empty.

### B8. Rails and the view beacon

`relationGroups` as named rails, else `related` ("You may also like"), rendered below the fold
with deferred images; the view beacon once per page view (`sendBeacon`, `fetch` keepalive
fallback, 429 ignored).

### B9. Admin → Backend → Storefront proof (real local stack, no mocked JSON)

Use the **admin UI** at `http://localhost:3000` (Playwright, real clicks and typing; login
without printing credentials, as in Prompt 05 B9). For each row: before and after on the
storefront, the time to appear, then **restore** and prove it with `npm run probe:local` and an
admin-API snapshot diff.

| Change | What the storefront must show |
| --- | --- |
| Change a price | the new price (and savings) on the PDP and the card |
| Reorder gallery images | the new first image and order |
| Edit a specification | the new value in the table |
| Add a product FAQ | the FAQ appears on that product only |
| Set one variant out of stock | that variant says "Out of stock" and cannot be added |
| Toggle `allowCustomization` | the "Customise this" panel appears / disappears |
| Rename the product slug | the new URL renders; the **old URL 301s** |
| Deactivate the product | its URL 404s and it is gone from listings |

### B10. Visual review (image budget: at most 10 views, 2 per message)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/06/` (in stock, out of stock, made to order, customisable, lightbox open,
mini cart open), contact sheets, notes in `NOTES.md`, and the §B10 design checklist from Prompt 05.

### B11. Performance (production build against the local API)

JS per route vs `/` (+ 8 KB), the lightbox and mini-cart chunk sizes, HTML gzip (same method as
D30), LCP and CLS at 390×844 (4× CPU, 150 ms RTT) and at 1440×900, server calls per cold and warm
render, browser calls on arrival.

### B12. Tests

* Unit and component: A3–A5, the gallery roles, plain text, the price view, the cart reducer and
  error mapping, the beacon.
* e2e on the fake API (extend it with PDP fixtures: variants, impossible combinations, made to
  order, pre-order, out of stock, customisable, no images, video, dimension sheet, FAQs, and cart
  writes): every §1 row, JS-disabled, axe (page, lightbox, mini cart), keyboard walkthrough,
  failures.
* e2e on the real stack: pick qualifying products from the API (D32), never "the first one".
* `npm run e2e:dev`: a PDP with no console errors or hydration warnings.
* Visual baselines at 1440 and 390: in stock, out of stock, made to order, customisable, lightbox
  open. Existing baselines unchanged.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| Route: 200 / 301 / 404 decided before rendering | unit + e2e on both stacks + `verify-production.sh` (a live product 200, an unknown product 404; read-only, no secrets; documented in `DEPLOY.md`) |
| Money only from the API | unit tests of the price view; no arithmetic on paise in components (review) |
| Admin → storefront | the B9 table with times, restored, `probe:local` identical |
| Budgets | JS ≤ `/` + 8 KB, HTML ≤ 60 KB gzip, LCP ≤ 2.5 s, CLS 0 |
| Accessibility | axe clean on the PDP, the lightbox and the mini cart; the keyboard walkthrough |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 06 (product detail)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Route: URL → decision → rendering → server calls per render (cold / warm)
D. Data: endpoints used, cache tags and lives, browser calls per interaction
E. Variants, price and availability as implemented, and anything the real data contradicted
F. Admin → Backend → Storefront proof: each B9 row → UI → result → time to appear → restored (Y/N)
G. Performance: JS per route (vs / + 8 KB), lazy chunks, HTML gzip, LCP / CLS
H. Accessibility: axe per state; keyboard walkthrough; announcements
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend gaps (BC-xx) and what Prompt 07 needs
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
