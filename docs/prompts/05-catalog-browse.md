# PROMPT 05 — Catalog: Category Landings, Listings, Filters and Collections

> **Status: FINAL. Run it after Prompt 03B** (the structure and responsiveness pass). There are no
> stand-in photos (the owner will upload real ones through the admin later), so the catalog is
> built and reviewed with the flat demo images and must also look finished with no image. Open
> a **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified by the lead on 2026-10-07)**: Prompt 03B is complete at HEAD `1fa70b2`:
> `npm run verify` green (193 tests, 7/7 gates, `/` 142.8 KB JS gzip) and `npm run e2e:dev` 2/2.
> The local stack must be up (RULES §9), **including the admin UI** (`.\local-stack\stack.ps1 admin`
> → `http://localhost:3000`), because the proofs in B9 use it. Restart any `next dev` still running
> on :3001 from before 03B, since it serves outdated security headers.
>
> **No photos exist yet.** Every image slot without data stays in its designed empty state (D10):
> never a placeholder photo, never an empty frame.
>
> **Two parts, one hard checkpoint.** Part A (routing, URL state, data) must be complete, green and
> committed before Part B (the UI) starts. If the session runs short, stop at a green commit, write
> the exact next step in `docs/PROGRESS.md`, and mark the REPORT **PARTIAL**. The owner resumes
> with: `Resume: read docs/PROGRESS.md, then continue docs/prompts/05-catalog-browse.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. The
catalog is where shoppers spend most of their time: they scan, compare, narrow down and come back.
It must feel **instant**, read as **calm and editorial**, and never lie. Every product, count,
price, facet and sort comes from the backend.

## 1. What the shopper must experience (every row is tested)

This is the specification. Everything below it exists to make these rows true.

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Arrive on a category, phone** (390×844, cold) | the `h1`, the product count and **the top of the first product row** are visible without scrolling; exactly one priority image; nothing shifts | e2e: first card's top edge < 844 px; CLS = 0 |
| **Arrive, desktop** (1440×900) | at least 30% of the first row's image height is visible without scrolling | e2e measurement |
| **Tap a filter** | the control shows its new state in the same frame; the old grid dims; new results commit in **≤ 300 ms (median of 10)** on the local stack; the new count is announced; the URL is shareable; the page does not jump | e2e plus performance marks |
| **Filter on a phone** | the sheet's button reads "Show N products" as values change, or "No matching products" (disabled) at zero; closing it lands on the top of the results, with focus back on the Filters button | e2e |
| **Sort** | behaves exactly like filtering | e2e |
| **Show more** | the button says what remains ("Show 24 more · 84 left"); a skeleton row appears within 100 ms; new cards fade in once; focus moves to the first new card; the scroll position doesn't jump | e2e |
| **Leave for a product, come back** | the full list and the scroll position are restored | e2e |
| **Hover a card** (mouse) | crossfade to the room shot in ≤ 280 ms; zero JavaScript; no layout shift | component plus e2e |
| **Swipe a card** (touch) | the room shot slides in; it downloads only after the first touch on that card; vertical scrolling is never hijacked | e2e with touch emulation plus the network log |
| **Scan a row of cards** | names, prices and availability lines line up across the row | e2e: the price baselines in one row share the same y (±1 px) |
| **No JavaScript** | filters, sort, chips and "Show more" all work through normal page loads | JS-disabled e2e |
| **Keyboard or screen reader** | a "Skip to products" link; every filter reachable; announcements for counts and appended items; visible focus everywhere | axe plus a keyboard e2e |
| **Something fails** | a calm message and a retry, never raw backend text; the rest of the page keeps working | fake-API error e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim.** Read "The three standards" at the top of
`docs/prompts/03-foundation.md` first. Catalog-specific rules:

1. **The server renders every URL state.** Filters, sort and pagination work with JavaScript
   **disabled** (a real `GET` form and real links); JavaScript only makes them instant.
2. **Never filter, sort, count or page on the client.** Items, facets, counts, sorts and applied
   filters come from the backend response for that exact URL.
3. **Cards stay Server Components.** One small delegated island per grid handles both the touch
   image track and desktop hover-intent prefetch. No per-card islands, and no prefetch on
   viewport entry: a 24-card grid must not trigger 24 page renders.
4. **Budgets.** Initial JS on listing routes may add **at most 7 KB gzip** over `/` (142.8 KB
   today), so it stays under the 150 KB cap. HTML for a 24-card page stays **≤ 60 KB gzip**. The
   mobile filter sheet and anything heavy load on demand. No new runtime dependency without a
   `DECISIONS.md` entry that justifies its bytes.
5. **Exactly one priority image per page**: the category banner if there is one, otherwise the
   first card.
6. **Explicit non-goals** (don't build them): quick view, wishlist hearts (Prompt 09), compare,
   infinite scroll, a price slider, search (08), the product page (06), CMS FAQ and rich-text
   blocks (07), page transitions, animation libraries, client-side filtering. A promo tile appears
   only when a CATEGORY_TOP banner with media exists.

### The owner's direction and the lead's design decisions (binding)

* **Soft curves.** Product, category and collection **image frames use `--r-md` (14 px)**. Badges,
  chips and swatches stay pill-shaped, inputs stay `--r-sm`, and full-bleed banners stay square.
* **Image sliding on touch.** When a card has a `hoverImage`, coarse pointers get a 2-slide
  scroll-snap track (PRIMARY, then HOVER) with two small decorative dots (`aria-hidden`). The
  second image loads only after the first touch or scroll on that track. The track never steals
  vertical scrolling (`touch-action: pan-x pan-y`), and a tap still opens the product page. Fine
  pointers keep Prompt 03's zero-JavaScript crossfade.
* **Rows that line up.** The grid uses CSS subgrid, so each card's eyebrow, name, price and
  availability rows align across a row, whatever the name length. Browsers without subgrid fall
  back to natural heights.
* **Products above the fold.** On listing pages the category banner is a **band**, not a hero:
  capped at 320 px tall on desktop (cover crop of the 24:7 banner) and 200 px on phones (cover
  crop of the mobile banner, using the focal point), with the `h1` on it under the §6.3 scrim
  rule. Below 768 px, sub-categories become a compact chip rail (a 40 px round thumbnail when an
  image exists, the name and the count) instead of 4:5 tiles. The home hero keeps its full size.
* **Fast, calm motion.** Only the `DESIGN_LANGUAGE.md` §4 tokens. Nothing waits on an animation to
  become usable.
* **Images at their best.** SQUARE-aware card `srcset`s; art-directed banners; the swatch image
  when `swatchImage` exists, otherwise a labelled chip. `content-visibility: auto` with a matching
  `contain-intrinsic-size` on grid rows beyond the first two (prove CLS stays 0).

Amend `DESIGN_LANGUAGE.md` (§1.4 radius, §3.1 category banner on listing pages, §5.7 card, §5.8
pagination) and `PAGE_BLUEPRINTS.md` §4 (the mobile sub-category rail, and "plain-text
description" instead of "RICH text") with a changelog line each ("owner and lead decision,
2026-09-30"), and add one `DECISIONS.md` entry that explains them.

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md`, and "The three standards" in `docs/prompts/03-foundation.md`.
2. `docs/STOREFRONT_BLUEPRINT.md` §G (IA and the root namespace), §H, §K (card), §M (search and
   filter strategy), §Q (SEO).
3. `docs/design/DESIGN_LANGUAGE.md` §3 (imagery), §4 (motion), §5.7 (card), §5.8 (toolbar and
   filters), §6.2 (rails), §6.3 (scrim), §7 (responsive), §8 (states), §9 (SEO rules);
   `docs/design/PAGE_BLUEPRINTS.md` §4 and §11; `docs/design/ADMIN_CONTROL_MAP.md` (catalog rows);
   `docs/DECISIONS.md` D1, D2, D5, D10, D11–D21.
4. **The code you extend, as Prompt 03B left it**:
   * **There is no catch-all route today.** 03B removed `src/app/[device]/[...rest]`: it raised
     a dev "could not validate `instant`" error, and its `notFound()` was served as a
     client-rendered error shell (`__next_error__`), empty without JavaScript (D21). Unmatched
     URLs now reach `src/app/global-not-found.tsx` (`experimental.globalNotFound`), which renders
     the branded 404 on the server through `src/components/shell/{device-shell,not-found-content}.tsx`.
     `src/app/[device]/not-found.tsx` still exists for a `notFound()` thrown inside a device
     page, but that is exactly the path that went client-side.
     **You recreate the catch-all for the resolver** (§5). First read the local Next docs in
     `node_modules/next/dist/docs/01-app/03-api-reference/`:
     `03-file-conventions/02-route-segment-config/instant.md`, `03-file-conventions/not-found.md`
     and `04-functions/not-found.md`. D21 names two ways out: decide in `proxy.ts`, or make the
     in-page `notFound()` render on the server. Pick one and record it in `DECISIONS.md`. Then
     prove that **every** unknown or retired URL renders the branded 404 on the server, with
     status 404, with JavaScript disabled, and with `npm run e2e:dev` still clean.
   * `src/lib/data/catalog.ts`, `src/lib/api/{server,endpoints,query}.ts`;
   * card v2 from 03B: `src/components/product/product-card.tsx` (`CARD_ROWS`, the three
     densities), `src/components/layout/{grid,rail,section}.tsx` (including the `ProductRail`
     cards variant), `src/components/catalog/category-tile.tsx` (the `CategoryCard` text card);
   * `src/lib/media/{resolve,sizes}.ts`, `src/components/media/responsive-image.tsx`;
   * `src/components/shell/header-behaviour.tsx` (it already publishes `--cw-header-collapse`);
   * `src/lib/{urls,seo}.ts`, `src/components/seo/structured-data.tsx`;
   * `proxy.ts` (it already redirects `/c/*`);
   * `src/components/enquiry/*` (reused by SERVICE categories);
   * the visual baselines in `e2e/visual.spec.ts-snapshots` must stay green.

## 4. Decided facts (verified by the lead; don't rediscover them)

| # | Fact | Source |
| --- | --- | --- |
| 1 | **Facets map to query parameters like this.** ATTRIBUTE: `key` is the attribute code and each value is an attribute-value **id**, so every selected value goes into one CSV `attributeValueIds` (at most 60). BRAND: key `brand`, value = brand id → `brandIds` (hide the group while there is one brand). PRICE: key `price`, with `minPaise`, `maxPaise` and `buckets` → `priceMin` / `priceMax` in paise; **only non-empty buckets are returned**, so position histogram bars by `fromPaise`/`toPaise`, not by index. AVAILABILITY: key `availability`; `IN_STOCK` maps to `inStockOnly=true`; the backend also offers `OUT_OF_STOCK` (`inStockOnly=false`), which a shopper never wants, so don't render it. RATING: key `rating`, values 4 to 1 → `ratingMin`; hidden while every count is 0. FLAG: key `flags`, values `madeToOrder`, `customizable`, `onSale` → the booleans of the same names. Attribute groups whose values all count 0 are omitted by the backend | `backend/src/modules/storefront/facet.service.ts:180-300` |
| 2 | Listing query keys: `page`, `limit` (≤ 100; the catalog default is 24), `categorySlug`, `collectionSlug`, `brandIds`, `attributeValueIds`, `priceMin`, `priceMax`, `inStockOnly`, `madeToOrder`, `customizable`, `isNewArrival`, `isFeatured`, `onSale`, `ratingMin`, `leadTimeMax`, `sort`, `includeFacets`. Arrays are CSV (the backend's `hpp` keeps only the last repeated key). Sorts: RELEVANCE, PRICE_ASC, PRICE_DESC, NEWEST, POPULARITY, BEST_SELLING, RATING, NAME_ASC, CURATED; offer only those `availableSorts` marks available | vendored `@shared` storefront schema |
| 3 | `stockStatus` values: IN_STOCK, LOW_STOCK, OUT_OF_STOCK, PREORDER, MADE_TO_ORDER. They map to the §5.7 availability line; never render `stockQty` | `shared/src/enums.ts:593` |
| 4 | **Category and collection `description` are plain text** (admin textareas, not sanitised by the backend). Render them as paragraphs, never as HTML | `admin_clearwood/src/features/catalog/categories/category-editor.tsx:308` |
| 5 | The landing carries `category` (kind, leadFormKey, name, description, shortDescription, banner images), `breadcrumbs` (nested `path`: link each to its last segment), `children` (each with productCount and a tile image), `facetDefaults`, `featured[]`, `productCount`, `seo` and `jsonLd`. Child tiles carry SMALL and MEDIUM, and tree icons THUMB and SMALL: soft on large tiles until BC-11 (Prompt 02B) adds bigger sizes. The resolver already picks the best candidate that exists | vendored types; `shared/src/constants.ts` `PUBLIC_IMAGE_RENDITIONS` |
| 6 | `GET /catalog/resolve?path=` returns `{type, path, entity, redirectTo, statusCode}`, resolves by the **last** segment, and never returns PAGE | backend resolver |
| 7 | Category and collection banners are `null` in the seed. Without one, the header is a typographic cream band (D10) | seed |
| 8 | Two admin proofs were left over from Prompt 03: **moving a product to another category** and **collection membership**. They belong here | 03 REPORT §M |
| 9 | **Category counts**: the tree's `productCountCache` counts only products listed **directly** under a category, so parent categories often show 0 or too few. Show a count only when it is greater than 0, and prefer the landing's own `productCount` for the current category. Backend change BC-12 (Prompt 02B) adds counts that include descendants | 03B handoff; `backend/src/repositories/product.repository.ts` (`countByCategory`) |

## 5. Routes (all under `src/app/[device]/`; static routes beat the catch-all)

| URL | File | Behaviour |
| --- | --- | --- |
| `/{slug}` | `[...rest]/page.tsx` (one segment) | resolution order: category (from the cached tree) → landing + listing; else a CMS page, which renders `notFound()` until Prompt 07 inserts the renderer (record this); else `/catalog/resolve` → 301 to `redirectTo` (a product slug lands on `/products/{slug}`); else a real 404 |
| `/{a}/{b}/…` | the same file (more segments) | if the last segment is a category → 301 `/{last}`; otherwise resolve by the last segment; otherwise 404 |
| `/c/{slug}` | `proxy.ts` (done in 03) | 301 `/{slug}` |
| `/products` | `products/page.tsx` | the full listing, without a category |
| `/collections` | `collections/page.tsx` | the collections index |
| `/collections/{slug}` | `collections/[slug]/page.tsx` | the collection detail and its listing |

**Open-redirect guard**: follow `redirectTo` only when it is a same-site path (one leading `/`,
not `//`, no scheme). Unit-test it.

---

## Part A — Routing, URL state and data

Commit after each task once its gates pass.

### A1. The root resolver

`src/lib/catalog/resolve-root.ts` returns a discriminated union: `category`, `page`, `redirect`
(with status) or `notFound`. Unit tests cover:

* a category; a nested path; a product slug at the root;
* a renamed slug (the backend's slug-redirect table); a CMS page (→ `notFound` until 07);
* NOT_FOUND; an unsafe `redirectTo`; reserved first segments.

### A2. Listing URL state (one module, pure functions)

`src/lib/catalog/listing-params.ts`:

* **Parse** `searchParams` through the vendored zod schema. Invalid values are dropped (never a
  500), defaults are omitted, and keys come out in canonical order.
* Accept **both** CSV and repeated keys (a no-JavaScript form submits repeated keys), and produce
  CSV.
* Rupee fields from the no-JavaScript price form (`priceMinRupees`, `priceMaxRupees`) are
  normalised by a `redirect()` (307) to the canonical URL in paise.
* **Serialize** back to a canonical URL. Round-trip property tests: parse(serialize(x)) = x.
* `isIndexable(params)`: only the unfiltered, default-sort, first page is indexable.
  `canonicalFor(params)` always points at the base URL.

### A3. The facet model (pure functions)

`src/lib/catalog/facets.ts` maps the response's `FacetDto[]` to UI groups using fact 1:

* every value knows its **toggle URL**, with the page reset to 1;
* long groups show their first 8 values (selected values always shown) and mark the rest for a
  "Show all N" expander;
* price-bar geometry is computed from paise ranges;
* groups are ordered, and a group is open by default when it is among the first three or holds a
  selection.

Test it against a fixture captured from the real local API (fixtures are allowed in tests).

### A4. Data readers

In `src/lib/data/catalog.ts`: `getCategoryLanding(slug)` (without filters, so it is cached once
per category), `getListing(params)`, `getCollections()`, `getCollection(slug, params)`.

* The landing and the listing are fetched **in parallel**.
* TTL 60 s; tags `listing`, `category:{slug}` and `collection:{slug}`.
* The cache key is the canonical query.
* Server calls per landing render: 2 beyond the cached layout data.

### A5. Pagination (decided: cumulative server rendering)

* "Show more" is a real link to `?page=N+1`. JavaScript upgrades it to
  `router.replace(…, {scroll: false})` inside a transition.
* The server renders pages 1 to N **cumulatively** in one request (`limit = 24 × N`, up to the
  96-item cap), and cards are keyed by product id, so existing cards are kept and only new ones
  mount.
* Consequently: refresh, back navigation from a product and shared links all restore the full list
  and a valid scroll position, with no client-side card rendering and no session storage.
* Beyond the cap (N > 4), `?page=N` renders page N alone with a "Show previous" link.
* Measure the RSC bytes per "Show more" click and record them. If one click exceeds 150 KB, stop
  and record the alternative (a server function that returns only the new page) with numbers.

### A6. SEO for catalog routes

* `generateMetadata` from the landing's `seo` (title, description) with an absolute canonical.
* Filtered, sorted or paged URLs get `noindex, follow`, with the canonical pointing at the base.
  Facets are form controls, not links, so crawlers can't wander into filter combinations; chip
  "remove" links carry `rel="nofollow"`.
* JSON-LD: the landing's `jsonLd` made absolute, plus BreadcrumbList from `breadcrumbs`.
* `/products` and the collections pages get the equivalent treatment.

### A7. Tests for Part A

Unit tests for A1–A6, plus fake-API e2e for the routing:

* the 301s: `/c/x`, a nested path, a renamed slug, a product slug at the root;
* the 404s;
* `noindex` and canonical output.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, and `PROGRESS.md` says
"Prompt 05 Part A complete".

---

## Part B — The catalog UI

### B1. Card v2 in the listing (`DESIGN_LANGUAGE.md` §5.7, as amended by 03B)

* **Prompt 03B already delivers the card's structure**: the 14 px frame, subgrid rows, one badge,
  one status line, the swatch row and the three widths. Reuse it unchanged; don't fork it.
* **Add here**: the touch image track (§2), and the delegated grid island for hover-intent
  prefetch.
* Price: tabular numerals, compare-at, and savings only when `pricing.show_savings_badge` allows.
* **Focus**: `:focus-visible` draws the clay ring around the **whole card** (2 px, 4 px offset),
  and it triggers the same crossfade as hover.
* Component tests for what this prompt adds: the touch track loading its second image only after
  interaction, and focus behaviour. 03B's card tests and baselines must stay green.

### B2. The category header band

* Breadcrumbs, then the band from §2: the banner (desktop ≤ 320 px, phone 200 px, cover crop with
  the focal point, the priority image, the scrim rule) or the typographic cream band (D10).
* The eyebrow (the parent from `breadcrumbs`), the `h1` in Fraunces, the product count, and
  `shortDescription` (≤ 68ch).
* The full `description` (plain text) sits near the foot of the page, collapsed after about 6
  lines with a "Read more" toggle (native `<details>`).

### B3. Sub-categories

* **≥ 768 px**: a 4:5 tile rail from `children`, with the image when present, otherwise the
  typographic tile; each tile shows its product count. Arrows on fine pointers (§6.2).
* **< 768 px**: the compact chip rail from §2, scroll-snapped.
* SERVICE children render as service tiles (B7).

### B4. The toolbar, chips and sort (§5.8)

* A 56 px toolbar, sticky under the header. It follows the header's condensed or hidden state
  through the existing `--cw-header-collapse` variable, updated in the same animation frame (no
  jitter, no gap).
* Contents: a filters toggle (desktop) or button (phone) with the applied count; "Showing X of Y";
  a native `<select>` labelled "Sort by", styled as a chip.
* One removable chip per `appliedFilters` value (real `rel="nofollow"` links), plus "Clear all".
* An `aria-live="polite"` region announces the new count, debounced by 400 ms.
* A "Skip to products" link before the filters, for keyboard users.

### B5. Filters: one server-rendered form, two presentations

* **One `GET` form** holds every facet group (a native `<details>` inside a `<fieldset>` with a
  `<legend>`), rendered once on the server:
  * **swatches** are real checkboxes styled as colour dots or swatch images, with the name and the
    count in the accessible name, and a 2 px ink ring with a 2 px gap when selected;
  * **checkboxes** show their counts; zero-count values stay in place, `aria-disabled` and
    focusable;
  * **long groups** show 8 values and a "Show all N" expander (no fetch);
  * **price**: the histogram (bars positioned by paise range, heights proportional to the count)
    plus two ₹ inputs, validated (min ≤ max, within `priceBounds`), with no slider;
  * **"In stock"** and the flags; RATING hidden.
* A visually hidden "Apply" button makes it work without JavaScript.
* **≥ 1024 px**: the form is a 264 px sticky rail with its own scroll and a soft fade where it
  overflows; the toolbar toggle hides or shows it. **< 1024 px**: the **same markup** becomes a
  bottom sheet (§5.8: `min(88dvh, 720px)`, `--r-md` top corners, a sticky footer button). Choose
  between the native `<dialog>` and a small island for the modal behaviour (focus trap, Esc,
  backdrop, inert page, focus return), and record the choice. **Never duplicate the facet HTML.**
* **Enhancement island** (small; measure it):
  * intercepts changes and calls `router.replace` inside `useTransition`;
  * toggles are optimistic and results dim to 0.55 (`aria-busy`) while the transition runs;
  * the price inputs debounce 500 ms and commit on blur or Enter;
  * the sheet's button follows the pending count; closing the sheet scrolls to the top of the
    results and returns focus to the Filters button.

### B6. The grid, "Show more" and states (§8)

* `ProductGrid` (2 / 3 / 4 columns, subgrid rows), cumulative "Show more" (A5) labelled with what
  remains, a skeleton row while appending, new cards fading in once, and **focus moved to the
  first new card**.
* **Empty category** (not SERVICE): a calm message, its children, a link to `/products`, and the
  enquiry CTA when `leadFormKey` is set.
* **Zero filtered results**: keep the facets visible; "No products match these filters", plus
  actions to remove the last filter and to clear all.
* **API failure**: the error-registry message and a retry.

### B7. Category kinds (PAGE_BLUEPRINTS §4)

| Kind | Page |
| --- | --- |
| SERVICE | no grid: the header band, the description, children as service tiles, then `EnquiryForm(leadFormKey)` with the category as context, plus phone and WhatsApp from settings |
| INTERIOR_SOLUTION | the grid, plus an enquiry panel when `leadFormKey` is set |
| MAKE_YOUR_OWN | the grid, plus a "want it your way?" panel (WhatsApp and phone from settings; no claims in code) |
| STANDARD, ALL, NEW_ARRIVALS, SPECIAL_COLLECTION | the ordinary listing |

Sibling categories appear as text links at the foot of the page (internal linking).

### B8. `/products` and the collections

* `/products`: the listing without a category. The `h1` is UI copy.
* `/collections`: 4:5 tiles from each collection's `image` (typographic otherwise), with product
  counts, and nothing for collections outside their window.
* `/collections/{slug}`: the header band from its banner, the plain-text description, and the full
  listing with facets (`collectionSlug`).

### B9. Admin → Backend → Storefront proof (real local stack, no mocked JSON)

**Work like the owner: use the admin UI** at `http://localhost:3000`, driven by Playwright with
real clicks and typing, for every change that has a field there. Use the local admin API only
where the UI has no field (the category banner), and say which you used for each row.

* **Login without printing credentials**: in PowerShell, capture them in the same command and
  never echo them, for example
  `$o = & { & .\local-stack\stack.ps1 print-login } *>&1 | Out-String`, then parse `$o` into
  environment variables for the Playwright run and remove `$o`. Clear the variables at the end.
* After each change, show the storefront page before and after.

| Change | What the storefront must show |
| --- | --- |
| Rename a category's name **and** slug | the new name everywhere (menu, footer, tiles, `h1`); the **old URL 301s** to the new one |
| **Move a product** to another category (left over from 03) | it leaves one listing and appears in the other; counts update |
| **Collection membership** (left over from 03): create a new MANUAL collection called "Proof collection" in the admin, add 3 products, then delete it afterwards | `/collections/{slug}` lists exactly those 3 |
| Reorder a category's curated products | `sort=CURATED` follows the new order |
| Make an attribute non-filterable | its facet group disappears |
| Set a product out of stock | its availability line changes, and "In stock" excludes it |
| Deactivate a child category | it disappears from tiles and chips, and its URL 404s (effective visibility) |
| Set a category banner (admin API) | the banner band replaces the typographic band |

Measure the time to appear, after the TTL or right after `/_cw/revalidate`. **Restore everything
afterwards** and prove it with a `probe:local` diff.

### B10. Visual review and design QA (image budget: at most 10 views, 2 per message)

* **Capture** at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812:
  * a landing with a banner, and one without;
  * a filtered state with chips;
  * the mobile filter sheet open;
  * zero results; a SERVICE category;
  * the collections index and a collection detail;
  * the touch card track after a swipe;
  * a 404 on a nested path.
* **Tile** the captures into contact sheets, write notes to `.artifacts/screens/05/NOTES.md` right
  after each view, and never reopen an image.
* **Design QA checklist** (answer each, with the fix when "no"):

  | Check | Question |
  | --- | --- |
  | Grid | do the rail, the toolbar and the grid share one column system and one left edge? |
  | Rhythm | is every gap a spacing token, and is the section rhythm consistent? |
  | Type | does every text use the type scale, with one `h1` and tabular prices? |
  | Images | do all frames share one radius, one ratio and similar crops; is anything soft at 2×? |
  | States | do hover, focus, active, disabled, loading, empty and error each look designed? |
  | Density | does the page feel calm at 1920 and uncramped at 375? |
  | Hierarchy | is the count or the sort ever louder than the products? |
  | Touch | are all targets ≥ 44 px, and does nothing sit under the WhatsApp button? |

### B11. Performance (production build against the local API, preview tools on)

* **Bundles**: initial JS per new route (≤ `/` + 8 KB), CSS, and the size of the enhancement
  island, the grid island and the sheet chunk.
* **HTML**: the gzip size of a 24-card landing.
* **Vitals**: LCP on a landing with a banner at 390×844 (4× CPU, 150 ms RTT; target ≤ 2.0 s, hard
  limit 2.5 s) and at 1440×900; CLS = 0 (including `content-visibility` rows and "Show more").
* **Filter latency**: toggle to committed results, with performance marks; report the median of
  10.
* **API calls**: server calls per landing render (2 beyond the layout), a warm render (0), and
  browser calls on a fresh landing visit (0).

### B12. Tests

* **Unit and component**: everything above, including the aligned-row test and the touch-track
  loading test.
* **e2e, both stacks**: every row of §1, plus a shared URL opened in a new context showing the same
  results; the 301s and 404s from A7 on the real stack; `noindex` on filtered URLs.
* **On every page tested**: no console errors, no hydration warnings, no requests to non-local
  hosts, no overflow at all 12 widths.
* **Visual regression** (fake API, deterministic fixtures): Playwright `toHaveScreenshot` with
  animations disabled and fonts loaded, `maxDiffPixelRatio: 0.01`, at 1440 and 390, for the
  listing, a filtered state with chips, the open sheet, zero results and a SERVICE page. Commit
  the baselines (they show only our own UI and fixture images); they guard the look for every
  later prompt.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of the §1 experience table | the e2e assertions named in its Proof column |
| Routing, redirects, 404s, open-redirect guard | unit tests plus e2e on both stacks |
| URL state is canonical, shareable and works without JavaScript | round-trip tests plus the JS-disabled e2e |
| Facets map correctly to the backend | fixture tests from a real response, plus the real-stack e2e |
| Card v2: curves, aligned rows, touch slide, swatch images | component tests, visual regression and the visual review |
| Admin → storefront | the B9 table, restored afterwards |
| Budgets | JS ≤ `/` + 8 KB per route, HTML ≤ 60 KB gzip, LCP targets, CLS 0 |
| Accessibility | axe clean on a landing, a filtered landing, the open sheet, a collection and a SERVICE page; the keyboard walkthrough |
| Hygiene | `npm run verify` and gates G-A…G-G green; the fake e2e, the real e2e, `npm run e2e:dev` and the visual regression green |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 05 (catalog)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → file → rendering → server calls per render (cold / warm)
D. URL state: parameters supported, normalisations, the indexability rule
E. Facet mapping as implemented (fact 1) and anything the real data contradicted
F. Admin → Backend → Storefront proof: each B9 row → UI or API → result → time to appear → restored (Y/N)
G. Performance: JS per route (gzip, vs / + 8 KB), island and chunk sizes, HTML gzip, LCP / CLS, filter latency median, RSC bytes per "Show more"
H. Accessibility: axe per page; keyboard walkthrough; announcements
I. Tests and gates: command → counts (unit, component, e2e fake, e2e real, e2e:dev, JS-disabled, visual regression, verify, G-A…G-G)
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids) and DESIGN_LANGUAGE / PAGE_BLUEPRINTS amendments
L. Known gaps and what Prompt 06 (product page) needs
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
