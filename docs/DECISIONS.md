# DECISIONS

> One entry per decision that is not already fixed by `docs/prompts/00-RULES.md`.
> Format: **context · options considered · decision · evidence · consequence for the build prompts**.
> Reopening an entry requires a new entry with new evidence (RULES §6).

---

## D1 — Product-card image ratio, card width, and BC-2b

**Context.** One ratio must serve every product grid and rail: wide pieces (sofas, dining sets,
beds) and tall ones (wardrobes, bookcases, chairs). The backend gives cards only the **SMALL
(320 px)** and **MEDIUM (640 px)** renditions (`shared/src/constants.ts:131`
`CARD_RENDITION_LABELS`), so a card image is at most 640 px wide. Renditions use `fit: inside`
(width-bounded, never upscaled), so when the source ratio differs from the card frame and the frame
uses `object-fit: cover`, usable pixels are lost.

**Options considered.**

| Option | For | Against |
| --- | --- | --- |
| **1 : 1** | every reachable reference uses it (Castlery 264 ² and 177 ², Goodee 436 ², Globus 260 ²/256 ²/176 ²); a square frame normalises a 2.1 m sofa and a 2.2 m wardrobe; the backend already has a dedicated `SQUARE 800×800` rendition | a wide sofa gets more empty side margin than in a 4:3 frame |
| 4 : 3 landscape | flatters sofas and dining sets | wardrobes and bookcases become tiny; no matching rendition; no reference uses it for cards |
| 3 : 4 portrait | flatters tall pieces | the opposite problem; a 2-up mobile grid becomes very tall |
| 4 : 5 | good compromise | no rendition matches; and it is the ratio already chosen for *category* tiles, so cards and tiles would be indistinguishable |

**Decision.**

1. **Every product card is 1 : 1**, with `object-fit: cover`, `object-position` from the API focal
   point, on an `--cw-oat` panel with `--r-sm`. No border, no shadow.
2. **No card is ever wider than 330 CSS px** at any width, in any grid or rail (the computed
   maximum is **322 px** at 1440 — see `DESIGN_LANGUAGE.md` §2.2). A rail therefore always shows at
   least 4 whole cards at ≥ 1280. The CMS `columns` setting is clamped to 4.
3. **4 : 5 portrait** is used for *category, room and collection tiles*, so a place never looks
   like a thing.
4. **Recommend BC-2b = add `SQUARE` (not `LARGE`) to `CARD_RENDITION_LABELS`.**

**Evidence.**

* At 1440 the widest card is `(1440 − 80 gutters − 72 gaps) / 4 = 322 px`. At 2× that needs 644 px;
  MEDIUM is 640 px — **99.4 % of what is needed, i.e. sharp** *provided the source is square*.
* If the source is **not** square (say 3 : 2), `fit: inside` produces a 640 × 427 rendition, and
  `object-fit: cover` into a square frame then uses only 427 px — about **213 CSS px at 2×**,
  visibly soft in a 322 px card. This is the real risk, and the owner will upload non-square images.
* `SQUARE` is **800 × 800, `fit: cover`, quality 82** (`shared/src/constants.ts:112-121`), so it
  guarantees an 800 px square candidate **whatever the source ratio is**, at roughly 50–90 KB.
  `LARGE` is 1024 wide but still `inside`, so for a 3 : 2 source it yields only 683 px of height —
  it costs more bytes and solves less for a square frame.
* Caveat: `SQUARE` is cropped by sharp's saliency detector (`position: 'attention'`,
  `backend/src/modules/media/image.processor.ts:207`) and therefore **ignores the admin's focal
  point**. This is mitigated, not ignored: `MEDIA_BRIEF.md` requires **square PRIMARY sources**, for
  which the saliency crop is a no-op.
* Payload: SQUARE adds one `sources[]` entry per format per card. Prompt 02A must measure the
  24-card JSON before and after against its ≤ 35 % gzip budget and skip BC-2b with a recorded reason
  if it fails (note that the budget is about the **JSON**, not the image bytes — extra srcset
  candidates are only downloaded when chosen).

**Consequence.** Prompt 02A sets BC-2b to `SQUARE`. Prompt 04 builds `ResponsiveImage` with a
square card variant. Prompt 05 sizes every grid and rail to the table in `DESIGN_LANGUAGE.md` §2.2
and adds a test that no card exceeds 330 CSS px at any target width. `MEDIA_BRIEF.md` mandates
square PRIMARY and HOVER images.

---

## D2 — Hero ratios, text placement and the scrim rule

**Context.** `HERO_SLIDER` slides carry an admin-chosen image, an optional mobile image, a headline,
a sub-headline, CTAs and a **`textHex` colour the admin picks**. The storefront cannot know what
the photograph looks like, yet must guarantee WCAG AA.

**Options considered.** (a) no scrim, trust the admin — rejected, it cannot be guaranteed;
(b) a flat 40 % overlay everywhere — a fixed 40 % does **not** reach AA over a pale image, and it
dulls every photograph; (c) put the text on a solid panel beside the image — safe but it wastes the
photograph, which is the whole point of a furniture hero; (d) **a directional gradient scrim with a
solved minimum alpha under the text box**.

**Decision.** (d). Desktop **16 : 9** capped at 640 px tall with the text in the left 46 %; mobile
**4 : 5** with the text at the bottom and stacked full-width CTAs. The gradient's alpha must be
**≥ 0.62** under the text box for light `textHex`, **≥ 0.53** for dark, fading to 0 outside it. A
`textHex` that cannot reach 4.5 : 1 against the solved composited backdrop is **substituted**
(white, or `--cw-ink`) and logged in development.

**Evidence.** Solved numerically against the worst possible photograph (pure white for light text,
pure black for dark): ink scrim at **0.60** gives white text 4.53 : 1 and at **0.62** gives ivory
text 4.55 : 1; ivory scrim at **0.53** gives ink text 4.57 : 1. The published gradients hold 0.62
and 0.86, measuring **4.85 : 1** and **11.71 : 1**. Script and full table:
`DESIGN_LANGUAGE.md` §14.2.

**Consequence.** Prompt 04 implements the scrim as a token and asserts the gradient's alpha at the
text box corners. Prompt 07 renders `HERO_SLIDER` with the substitution rule and a pause control.
`MEDIA_BRIEF.md` tells the photographer to keep the left 46 % (desktop) and bottom 40 % (mobile)
visually calm.

---

## D3 — Header heights, stickiness, and the mega menu for 14 groups

**Context.** The MAIN menu is one "Furnitures" item containing "All Products" plus **14 category
groups** spread over `menuColumn` 1–10, each with up to 21 children — roughly 300 links — plus
"New Arrivals", "Contract Based Work" and three LEAD_FORM items.

**Options considered.** A West Elm-style flat row of 14–17 top-level items (measured at **177 px**
of header, and unreadable at that count); a classic 4-column mega menu (cannot hold 14 groups);
a Globus-style full-height catalogue panel (3,646 px tall, with its own scroll); a **12-column
panel laid out by `menuColumn`, truncated to 8 children per group**.

**Decision.** Announcement **40 px** + utility bar **40 px** (≥ 1024 only) + main bar **72 px**,
condensing to **60 px** on scroll down and revealing on scroll up (transform only). The header is
**never transparent over the hero**. One "Furnitures" trigger opens a 12-column disclosure panel,
`max-height: min(72vh, 620px)` with internal scroll, each group showing its heading (the root
category link), its **first 8 children** and "View all {name}", and the panel ends with an enquiry
strip. "New Arrivals", "Contract Based Work" and the three lead forms sit as siblings of
"Furnitures"; the lead forms are `<button>`s that open the enquiry dialog (they have no URL).
The panel's HTML is rendered **only at ≥ 1024**.

**Evidence.** West Elm's header is 177 px before its announcement (`westelm/home-1440.json`), i.e.
20 % of a 900 px fold; ClearWood's full stack is **152 px**, leaving 748 px. Globus's catalogue
panel is 1440 × 3646 and needs its own scrollbar (`globus/category-menu-catalog-1440.json`), and
ends with "Request quote"/"Ask a Question" — the enquiry strip is adapted from it. Truncating to
8 children per group keeps ~120 links in the panel instead of ~300 (blueprint risk R10).

**Consequence.** Prompt 04 builds the header, the disclosure panel (WAI-ARIA disclosure navigation,
not `role="menu"`), the `matchMedia` gate, and the mobile drill-down drawer. Category hrefs are
built from `categorySlug`, never from the item's `url` (`/c/{slug}` until BC-4).

---

## D4 — Footer information architecture, and the admin data fix it needs

**Context.** The owner specifically values Globus's footer completeness. ClearWood's footer must
reach the same completeness **from data**, with no hardcoded link.

**Options considered.** A minimal three-column footer (fast, but it hides the company); mirroring
Globus's exact groups (their groups describe a sourcing agency); **a data-driven five-region footer
whose column count follows the shape of FOOTER_PRIMARY**.

**Decision.** Brand (USP lines + one story sentence) · **Shop** (the MAIN "Furnitures" groups) ·
**FOOTER_PRIMARY columns** (a top-level item *with children* becomes a column headed by that item;
a **flat** menu becomes one column headed by the menu's `name`) · **Visit us** (up to 2 stores) ·
**Contact** (phone, WhatsApp, email, address, hours, GSTIN, socials) · an optional full-width
**image panel** from the `FOOTER` banner placement (after BC-3) · a **legal strip** from
FOOTER_SECONDARY plus `© {year} {site.name}`. Mobile collapses every link column into a native
`<details>`. Newsletter and payment logos are **not rendered**.

**Evidence.** Globus's footer is x24 y8000 w1392 **h308**, five columns at pitch 285 px, 21 links,
5 social icons, address and opening hours, collapsing to accordions on mobile
(`globus/home-footer-1440.json`). Castlery's is four themed columns plus socials, a review score
and a legal row (`castlery/all-products-1440.json`). Both confirm the shape. ClearWood's
FOOTER_PRIMARY and FOOTER_SECONDARY are currently **flat, five items each**
(`backend/prisma/seed/data/navigation.ts:55-89`), which is why the rule must handle both shapes.

**Admin data changes required** (the seeded URLs do not match the page slugs — G4; full table in
`DESIGN_LANGUAGE.md` §5.6.1): Help Center / FAQ / Track Order must become **URL** items (they are
application routes, not CMS pages); `/contact` → `/contact-us`; `/about` → `/about-us`;
`/shipping` → `/shipping-policy`; **`/returns` → `/cancellation-policy`, relabelled** (there is no
returns page and customer returns are frozen); `/warranty` → `/warranty-policy`;
`/privacy` → `/privacy-policy`; `/terms` → `/terms-and-conditions`; both TOP_BAR items' URLs.
Recommended: group FOOTER_PRIMARY into two parents so the footer becomes multi-column with no code
change.

**Consequence.** Prompt 04 builds the footer to this spec and proves the grouping rule by
restructuring FOOTER_PRIMARY in the local admin. The data fix is owner work, listed in the report.

---

## D5 — Listing filter pattern

**Context.** Facets come fully formed from the backend (`FacetDto` with `kind`, `inputType`,
`values[].count`, `.disabled`, price `buckets` and `priceBounds`). The storefront never filters.

**Options considered.** Goodee's **off-canvas drawer at every width** (calm, one code path, but it
wastes 1440 px of space and hides the facets that justify a large catalogue); a **top bar of
popovers** (compact, but each popover is a focus trap and the price histogram does not fit); a
**sticky left rail on desktop + a bottom sheet on mobile** (two code paths, but it matches the two
strongest references).

**Decision.** **Desktop ≥ 1024: a sticky 264 px left rail**, open by default, collapsible via a
"Hide filters" toggle, with native `<details>` facet groups. **Below 1024: a bottom sheet** that
applies live and closes with a **"Show {totalCount} products"** button. In both: a one-line toolbar
(**filters · count · sort**), removable applied chips with "Clear all", counts on every value, and
**zero-count values kept in place, disabled and focusable**.

**Evidence.** Globus: sticky 260 px rail with counted facets over a 4-column grid
(`globus/category-sofas-1440.json`); at 390 the filters move behind chips and the grid drops to 2.
Castlery: sticky **224 px** rail with a **"HIDE FILTERS" 138 × 50** toggle, ~18 accordion facet
groups, colour dots and a price slider (`castlery-nav-1440` eval). Goodee: `"Filter" 494 × 48` ·
`"124 products"` · `"Sort" 77 × 44` on one row, with a 303 px off-canvas panel used at **both**
1440 and 390 (`goodee/filters-open-*.json`). The count-between-the-controls placement is Goodee's
and is adopted; the desktop drawer is not.

**Consequence.** Prompt 05 builds `FacetPanel`, the toolbar, chips and the sheet; the facet→URL
serialiser uses the backend's own query names with **comma-separated** values (the `hpp`
middleware keeps only the last repeated key) and rupees in the UI against paise in the URL.
Filtered, sorted and paged URLs are `noindex, follow`.

---

## D6 — PDP layout

**Context.** ClearWood products are large, configurable and often made to order. The gallery has
roles only on `GET /catalog/products/{slug}/gallery`; the PDP `gallery` array has none.

**Options considered.** Gallery: a vertical thumbnail rail (Globus, compact but it shows one image
at a time); a stacked grid (Castlery, shows more of a large object but is long); **a hybrid**.
Detail: tabs above the fold (hides content from in-page search and print, and Castlery's fixed tab
bar fights the header) vs **accordions below the purchase panel**.

**Decision.** Two sticky columns at ≥ 1024 (**gallery 58 %, panel 38 %**). A **hybrid gallery**:
a stacked 4 : 3 grid with a thumbnail rail appearing at ≥ 1280; full-bleed scroll-snap swipe on
mobile; a lightbox at `XLARGE` with 2× zoom. Panel order: breadcrumbs → badges/name/subtitle →
price → **options (each with its option count, helper text and price delta)** → **the
made-to-order notice** → quantity → Add to cart → pincode delivery check → customise panel →
an assurance row built only from real fields. **Native `<details>` accordions** below the panel
(Description, Specifications, Dimensions, Materials & care, Made in our workshop, Delivery &
warranty, Questions), then relation rails and recently viewed. A sticky bottom buy bar on mobile.

**Evidence.** Castlery's PDP: sticky 880 / 480 columns, an 880 × 704 hero image then 432 × 346
pairs, option groups labelled "6 configurations available" with the current value's dimensions and
a **per-option arrival estimate**, accordions under the CTA, then editorial and three rails
(`castlery-pdp2-1440` eval). Globus: sticky 940 px gallery, 824 × 824 main image with a 100 × 100
thumbnail rail, a "Customize this product" button, and a mobile sticky bar with price + CTA
(`globus/product-1440.json`, `product-390.json`). Goodee: a production-time notice and a
"made to order → not eligible for returns" line (`goodee/pdp-bench-1440.png`).
Every one of those facts maps to an existing ClearWood field — `options.attributes[].values[]`
(`label`, `description`, `colorHex`, `priceDeltaPaise`, `isAvailable`), `dimensions`,
`isMadeToOrder`, `leadTimeDays`, `manufacturingNote`, `delivery.message`.

**Consequence.** Prompt 06 builds it. `description`, `careInstructions` and `manufacturingNote` are
**plain text** and are rendered as paragraphs, never as HTML. Ratings are omitted entirely. The
assurance row makes **no returns promise** (returns are frozen); it links the published
cancellation policy.

---

## D7 — Homepage composition and its fallback

**Context.** Production's HOME page is published with **zero blocks**, and there are no products.
The design must be excellent both when the CMS is full and when it is empty — without inventing
anything.

**Options considered.** A hardcoded homepage with CMS override (violates RULES §3.1); CMS-only with
a bare "coming soon" when empty (embarrassing at launch); **a 13-section CMS composition plus an
8-section fallback built entirely from live endpoints, each section self-hiding when empty**.

**Decision.** The 13-section CMS order in `DESIGN_LANGUAGE.md` §6.4 (hero → shop by category → why
ClearWood → new arrivals → workshop story → services & rooms → best sellers → made to order →
film → testimonials → stores → questions → enquiry close), and the fallback in
`PAGE_BLUEPRINTS.md` §3b. Any block in `/content/home` replaces the fallback entirely.
Testimonials and stores are **excluded from the fallback** until the owner confirms they are real.
Rules: no two consecutive product blocks; at most one cream band in any three sections; every
section hides itself when its data is empty.

**Evidence.** Globus's home argues hook → discovery → trust → services → proof → conversion, with
section starts 670–950 px apart (`globus/home-1440.json` H2s at y948, 1620, 3377, 6327). Its
category rail is the **second** block, before any trust argument. The ClearWood translation
replaces "274 manufacturers" with the workshop story, which must come from CMS copy and
`site.usp_lines`, never from code.

**Consequence.** Prompt 07 builds both compositions and the block renderer.
`HOME_CMS_RECIPE.md` is the owner's instructions for producing the CMS version, including the
registry limits.

---

## D8 — Motion spec, and no contextual pointer label

**Context.** RULES §7 fixes the easing curves, the durations and "no global custom cursor", and
leaves open whether to adopt **one** contextual pointer label (for example "View" on editorial
tiles or "Zoom" on the PDP gallery, fine pointer only).

**Options considered.** Adopt one label on the PDP gallery only; adopt it on editorial tiles;
**adopt none**.

**Decision.** **None.** The full per-interaction motion table is `DESIGN_LANGUAGE.md` §4; the
cursor spec is §4.1 — `zoom-in` on the PDP gallery, `grab`/`grabbing` in the lightbox,
`not-allowed` on disabled controls, browser default everywhere else.

**Evidence.** A floating label requires a `pointermove` listener on the main thread (against the
INP ≤ 200 ms budget), is invisible to every touch user (the majority of Indian traffic), and
duplicates information the native `zoom-in` cursor and the visible caption already convey. None of
the four references used one, and all four still read as premium.

**Consequence.** Prompt 04 implements §4 exactly, with a reduced-motion variant for every row, and
adds a test that no keyframe animates a layout property.

---

## D9 — Type scale, spacing scale, grid and containers

**Context.** RULES §8 lists twelve target widths that must all be correct.

**Decision.** The fluid type scale in `DESIGN_LANGUAGE.md` §1.2 (display 36 → 64, h1 30 → 44,
h2 24 → 32, h3 20 → 24, body 16/1.6, caption 13 as the floor); the 4 px spacing scale and the
section rhythm 56 / 72 / 96 in §1.3; containers **1440** (grids), **1280** (default) and **68ch**
(prose) in §2.1; and the per-width gutter / column / product-grid table in §2.2. CSS breakpoints
are **480, 768, 1024, 1280**, mobile-first.

**Evidence.** Reference type is comparable: Globus h2 36/44 at 1440 dropping to 26/32 at 390;
Castlery h1 34/40.8; Goodee h1 67/73.7 (an outlier — a collection page with a single word). Globus
gutters are 24 px at 1440 and 16 px at 390. The chosen table keeps the largest card at **322 px**
(D1) and prose at ≤ 68 ch at every width.

**Consequence.** Prompt 04 implements the tokens and a `/_cw/design` page showing every step.
Prompt 12 tests all twelve widths for overflow (`scrollWidth − documentElement.clientWidth ≤ 0`)
and tap-target size.

---

## D10 — Empty states and missing media

**Context.** Production has no products, no photography, several ID-only media references and
placeholder settings. Most pages will be partly empty at launch.

**Decision.** The table in `DESIGN_LANGUAGE.md` §8, plus the fallback ladder in §12. The governing
rules: **a missing image renders a typographic or oat-panel treatment, never a broken frame and
never stock photography**; **an empty section renders nothing, never "coming soon"**; an empty
category is a **200** with its real header and an enquiry CTA, never a 404; ratings are omitted
entirely rather than showing "No reviews yet"; and when no payment method is available (over the
COD cap) the shopper gets an **assisted-order panel** (WhatsApp, phone, `bulk-order` enquiry) with
the order summary retained — never a disabled Pay button.

**Evidence.** RULES §3.3 and §3.4. The demo seed's images are synthetic sharp colour blocks
(`backend/prisma/seed/media-assets.ts`), so every fallback will be exercised in local review before
any real photograph exists. Category icon, collection banner, store photo, swatch image, nav icon
and default OG are all ID-only today, and several have **no admin field at all**, so the fallbacks
are the *normal* path for months, not an edge case.

**Consequence.** Every build prompt implements the slot's fallback at the same time as the slot.
Prompt 05 and 07 add component tests for the null-media path; Prompt 12 screenshots the empty
states.

---

## D11 — The browser calls the API same-origin; there is no public API URL

**Context.** The reviewer asked for one central, env-driven API configuration with production
values only in deployment env (Prompt 03 §2).

**Options.** (a) `NEXT_PUBLIC_CLEARWOOD_API_URL` and direct browser → API calls; (b) the browser
always calls the relative `/api/v1`, which a rewrite (development, local preview, Option B) or
nginx (Option A) forwards to `CLEARWOOD_API_ORIGIN`.

**Decision.** (b). `src/lib/config.ts` (server-only, zod-validated at startup) holds the one API
origin; `src/lib/api/browser.ts` only ever builds relative `/api/v1/...` URLs; `next.config.ts`
rewrites `/api/:path*`, `/robots.txt`, `/sitemap*.xml`, `/health` and `/ready`.

**Evidence.** (a) would make `cw_cart` / `cw_cus_*` third-party cookies (host-only on the API
host), hide the readable `cw_cus_csrf` cookie from `document.cookie`, add a CORS preflight to every
write, and bake an API host into the JS bundle. Measured with (b): the same-origin guest
`POST /api/v1/cart/items` succeeds from a page on `:3001` (A11, REPORT §H).

**Consequence.** No `NEXT_PUBLIC_*` API variable may be added. Development and tests refuse a
non-loopback API origin unless `CLEARWOOD_ALLOW_REMOTE_API=1` (config test).

---

## D12 — Caching model: Cache Components (`'use cache'` + `cacheLife` + `cacheTag`)

**Context.** Spike A10(a). RULES §8 fixes TTLs (settings/menus/tree/CMS 300 s, listing/landing/
collections 60 s, PDP/gallery 120 s, search and personal data never) and tags. Fact 11: until
BC-5, every server fetch shares one IP's 120/min limit, so the cache must be hard.

**Options.** (a) Cache Components: `cacheComponents: true`; one cached read function with
`cacheLife({stale, revalidate: ttl, expire})` and `cacheTag(...)`. (b) `fetch(url, {next:
{revalidate, tags}})` without Cache Components (the Next 15 model, still documented in
`caching-without-cache-components.md`).

**Decision.** (a). `src/lib/api/server.ts` `cachedRead()` is the only cached function: TTL from the
registry entry, `expire = max(3600, ttl × 12)` (never "short-lived", so pages stay prerenderable),
tags filled from the path params. A 404 is cached as an answer (`serverGetOrNull`), every other
failure is thrown and never cached. React `cache()` dedupes identical reads within one render.
Personal data can never enter it: the server client sends no cookie/Authorization, refuses `cus`
endpoints and non-GETs (unit-tested), and the proxy is cookie-free.

**Evidence** (production build on `:3101`, local API; `/_cw/status` call log):

* The build prerenders `/desktop` and `/mobile` as **static**, `Revalidate 5m, Expire 1h`
  inherited from the settings read.
* TTL: `/settings/public` fetched at 03:32:59.058Z; a render at 03:35:36Z (+157 s) made **no**
  new call; the first render after the 300 s TTL (03:38:05.9Z, +306.9 s) re-fetched it, and only
  once.
* Tags: `POST /_cw/revalidate {"tags":["settings"]}` → 200; the next render re-fetched
  `/settings/public` and `/version` (both tagged `settings`), and `/` answered
  `x-nextjs-cache: MISS` once, then `HIT` — the prerendered page follows its data's tag.
* Nothing personal: `/` with `Cookie: cw_cus_at=…; cw_cart=…; cw_cus_csrf=…` returned
  byte-identical HTML to the cookie-less request (6,260 bytes), no `Set-Cookie`, same
  `cache-control: s-maxage=300, stale-while-revalidate=3300`.

**Consequence.** Pages never read cookies or headers outside a `<Suspense>` dynamic hole; data
modules call `serverGet`/`serverGetOrNull` only. Telemetry timestamps use the timing API
(`performance.timeOrigin + now()`), because Cache Components refuses `new Date()` in a prerender.

---

## D13 — Contract gaps: CMS and content DTOs are declared at the boundary

**Context.** The vendored shared package (cad49c2) types catalog, media, enquiry and API
envelopes, but **not**: the rendered CMS page and its blocks, CMS media, announcement, banners,
stores, testimonials, FAQ/help, public settings, `/version`.

**Decision.** Each untyped payload gets exactly one boundary module that declares the shape from
the backend source at the pinned commit and reads it defensively: CMS media in
`src/lib/media/cms-media.ts` (from `pageRenderer.service.ts` `mediaDto()` + Prisma nullability),
settings in `src/lib/data/settings.ts` (zod record, admin-editable key wins per RULES §4). Later
prompts add the rest the same way. Proposal **BC-39** (backend): export these DTOs from
`shared/src/types` so the storefront can vendor them. (First written here as "BC-11"; the
backend's register, `docs/BC_REGISTER.md`, gives BC-11 to the tile renditions and this ask
BC-39, Phase 8. Renamed in 12B, D77.)

**Consequence.** No component reads an untyped payload directly; when BC-39 lands, the boundary
modules switch to the vendored types and their tests keep the behaviour.

---

## D14 — Device class: a proxy rewrite to a device segment

**Context.** Spike A10(b). CMS blocks (`DESKTOP_ONLY`/`MOBILE_ONLY`), banners and the announcement
vary by device; the backend classifies with `/mobile|android|iphone|ipad/i`
(`cms.controller.ts:48-49`). Pages must stay static and cookie-free.

**Options.** (a) `src/proxy.ts` rewrites every page to `/{desktop|mobile}/…`; `app/[device]` has
`generateStaticParams` for both values, so every page is prerendered per device. (b) A dynamic hole
(`headers()` in `<Suspense>`) for the device-dependent parts only.

**Decision.** (a), with the backend's regex verbatim (`src/lib/device.ts`). The proxy also answers
`/c/{slug}` (what the navigation API emits) with a **301** to `/{slug}` (last segment), passes
`/api`, `/_next`, `/health`, `/ready`, `/robots.txt`, `/sitemap*.xml` and files through, and 404s
`/_cw/*` (except `/_cw/revalidate`) unless preview tools are on — read at request time.

**Evidence** (production build, 60 sequential requests each after 5 warm-ups, same content):

| Page | TTFB p50 / p95 | Full response p50 / p95 | Bytes |
| --- | --- | --- | --- |
| `/` static, device rewrite | 15.4 / 16.6 ms | 15.8 / 17.0 ms | 6,256 |
| the same page rendered per request | 14.1 / 16.1 ms | **29.5 / 33.7 ms** | 7,898 |

Per-request rendering doubles the response time even with every API read already cached, adds
server CPU per view, and streams the device-dependent part late — for the announcement bar that
means a layout shift above the fold. `/c/sofas` → 301 `/sofas`; `/c/furniture/sofas` → 301
`/sofas`; `/desktop` → 404; `/_cw/nope` → 404.

**Consequence.** Page files live under `src/app/[device]/`; a page reads its device from `params`.
The HTML differs by device, so no shared cache may store HTML without keying on the device
(nginx Option A does not cache HTML).

---

## D15 — `POST /_cw/revalidate`

**Context.** Spike A10(c). The admin/backend must be able to expire storefront caches the moment
content changes.

**Decision.** `src/app/%5Fcw/revalidate/route.ts`: `POST` only; the secret in the
`x-cw-revalidate-secret` header (never the URL), compared in constant time against
`CLEARWOOD_REVALIDATE_SECRET`; body `{"tags": [...]}` (1–50 tags, `[A-Za-z0-9:_-]{1,120}`);
`revalidateTag(tag, {expire: 0})` for each (the documented form for webhooks: the next request
renders fresh instead of serving stale once more). No secret configured → 404. Outside `/api`,
which nginx sends to the backend.

**Evidence.** Wrong secret → 401; invalid tag → 400; right secret → 200 `{"revalidated":["settings"]}`;
`GET` → 405; the refetch and page regeneration quoted in D12.

**Consequence.** The tag vocabulary is the registry's (`settings`, `nav`, `nav:{key}`, `catalog`,
`tree`, `category:{slug}`, `listing`, `rails`, `collections`, `collection:{slug}`,
`product:{slug}`, `resolve`, `cms`, `cms:{slug}`, `banners`, `announcement`, `faqs`, `help`,
`stores`, `testimonials`). A backend webhook calling it is a later backend change.

---

## D16 — CSP: `'self'` + `'unsafe-inline'` for scripts, everything else strict

**Context.** Spike A10(d).

**Options.** (a) A per-request nonce with `'strict-dynamic'`; (b) `'self'` plus hashes; (c)
`'self' 'unsafe-inline'` for scripts with every other directive strict.

**Decision.** (c), per mode (`src/lib/security/headers.ts`): `default-src 'self'`; `script-src
'self' 'unsafe-inline'` (+ `'unsafe-eval'` in development only); `style-src 'self'
'unsafe-inline'`; `img-src 'self' data: blob:` + `CLEARWOOD_MEDIA_ORIGINS`; `font-src 'self'`;
`connect-src 'self'` (+ `ws:` in development); `frame-src` = the backend's iframe allow-list;
`frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; HSTS in
production only.

**Evidence.** A nonce must differ per response, so every page would render per request: the D14
table measures that at 2× the response time with warm data, and it forfeits the prerendered HTML
entirely. Hashes cannot work: Next streams the RSC payload as inline scripts whose content changes
per page and per deploy. The residual risk of `'unsafe-inline'` is limited because the storefront
renders no HTML from the API in this session (fact 9), React escapes all text, and `object-src`,
`base-uri`, `form-action`, `frame-ancestors` and `connect-src` stay closed.

**Consequence.** Rendering CMS HTML (Prompt 07) must go through one sanitised component. Revisit
(a) if Next ships static-compatible nonces or hashes for its inline payload.

---

## D17 — The ₹ glyph needs a custom font subset

**Context.** Spike A10(e); DESIGN_LANGUAGE §1.2 caps fonts at 160 KB with two preloads.

**Evidence.** In `@fontsource-variable/inter@5.3.0`, U+20B9 is **not** in the latin file
(`U+0000-00FF, …, U+20AC, …`); it is in latin-ext (`U+20AD-20C0`). Sizes: Inter latin 48,256 B,
Inter latin-ext 85,068 B; Fraunces latin `wght` 36,620 B, `soft` 62,432 B, `full` 121,016 B.
latin + latin-ext for Inter alone is 133 KB, and every price page would need both.

**Decision.** Build one subset per family from the fontsource files (latin + U+20B9, only the axes
and weight ranges §1.2 uses) with `subset-font` (harfbuzz), commit the two woff2 files, and load
them with `next/font/local`. A unit test reads each file's cmap and fails if U+20B9 is missing or
the total exceeds 160 KB. Implemented in B2; the rendered glyph is checked in the browser in B17.

**As built (B2).** fontsource ships each subset as a separate file, and harfbuzz cannot merge
fonts, so one file cannot hold Latin and ₹. `scripts/fonts/build.mjs` therefore emits, per family,
a **latin** file (preloaded) and a **Latin Extended** file (U+0100–024F, U+1E00–1EFF, U+20A0–20C0;
downloaded only by a page that uses those characters), plus **Inter's ₹ alone (1,080 B) inlined as
a data URI** (`src/app/fonts/rupee.css`, `unicode-range: U+20B9`) and placed second in both stacks,
so every price renders Inter's own ₹ from the first paint with no request and no swap. Axes: Inter
wght 400–600; Fraunces SOFT pinned 50, WONK pinned 0, wght 400–500, opsz kept (`auto`). Sizes:
Inter latin 30,072 B, Fraunces latin 52,952 B, Latin Extended 33,248 B / 45,412 B → a typical
page 84,104 B (82 KB), every file together 162,764 B (159 KB ≤ 160). The two latin files are the
only preloads (sent as a `Link` header on prerendered pages). **`cv11` and `ss01` do not exist in
the `@fontsource-variable/inter@5.3.0` files** (their GSUB has `calt ccmp dnom frac locl numr pnum
tnum`), so §1.2's two stylistic features cannot be applied; `tnum` is kept and used for prices.
The unit test asserts ₹ coverage, the axes, that every source feature survives, and the budget.

---

## D18 — Media resolver: frame-exact renditions, and never the original upload

**Context.** A8. DESIGN_LANGUAGE §12 allowed "the original `url` (only if no rendition exists)"
for cards; fact 10 says the original can be several MB. Renditions are `fit: inside` except SQUARE
(`cover`), and SQUARE is `min(w,800) × min(h,800)`, so its real ratio must be checked.

**Decision.** `src/lib/media/resolve.ts` offers only renditions whose **real** ratio is within ±2%
of the frame (or all renditions of the image's own ratio for `natural` frames), ordered by width,
grouped AVIF → WebP → source format; `src` is the largest source-format candidate ≤ 1024 px.
It **never** returns the original `url` — not as a candidate and not as a last resort. When nothing
matches (null, ID-only, no renditions, or no rendition at the frame's ratio) it returns `null` with
one development warning, and the slot renders its §8/§12 fallback (oat panel + monogram,
typographic tile, …). MEDIA_BRIEF already requires uploads at the slot's exact ratio.

**Evidence.** Local demo cards: original 1200×900, SMALL 320×240, MEDIUM 640×480, SQUARE
800×800 → a 1:1 card gets only SQUARE (JPEG + WebP). 100% branch coverage; a test fails if any
returned URL is not a `sources[].url` exactly as sent, or if the source builds a URL.

**Consequence.** DESIGN_LANGUAGE §12's product-card 2nd rung is removed (changelog line added).

---

## D19 — Engineering choices made in Prompt 03

* **Session state machine → Prompt 09.** The browser client (A6) sends the CSRF echo and
  idempotency keys, but refresh/`TOKEN_REUSE` handling moves to Prompt 09, where cart and wishlist
  are its first consumers and can test it end to end.
* **Retries.** One jittered retry for GETs on network errors and 502/503/504 only; never on 4xx,
  429, 500 or a timeout (8 s server, 15 s browser — a timeout retry would double the wait).
  Mutations are never retried automatically; the caller retries with the same idempotency key.
* **Diagnostics.** `/_cw/*` exists in development and in a production build with
  `CLEARWOOD_PREVIEW_TOOLS=1`; the proxy decides at request time, so a build never bakes it in.
  The call log counts per-render reads (after React `cache()` dedupe) and every call that left the
  server.
* **Dependencies added** (exact): `server-only@0.0.1` (build-time guard for server modules),
  `@vitest/coverage-v8@5.0.2` (the media resolver's 100% branch threshold). Fonts:
  `@fontsource-variable/inter@5.3.0` and `@fontsource-variable/fraunces@5.3.0` (current 5.x).

## D20 — Choices made building the brand shell (Prompt 03 Part B)

* **`export const instant = false` on `[device]/layout.tsx`.** Cache Components otherwise treats
  the `params` read as blocking outside Suspense; the shell is cached data, so nothing is lost.
* **`loading.tsx` lives in `(home)`, not `[device]`.** At `[device]` it streamed a 200 before
  `notFound()` could set 404. (Superseded on 2026-12-01: the home has no `loading.tsx`, D39.)
* **`font-src 'self' data:`.** The only `data:` font is the inline `'CW Rupee'` face (D17 as built).
* **tailwind-merge only on the server.** Client islands use `clsx`; this kept `/` under the JS
  budget (150.3 → 141.7 KB gzip).
* **Badges come only from the API.** No label is synthesised from `isNewArrival`/`isFeatured`.
* **Footer story** is `seo.default_description` (a setting), not an excerpt of the about-us page
  (one fewer read per render).
* **Social links are text.** lucide 1.x ships no brand icons; no icon set was added for five links.
* **Empty favicon (`data:,`).** Stops the `/favicon.ico` 404; the owner supplies the real icon.
* **Home reads.** `/` asks for 4 reads beyond the layout (`content/home`, category tree,
  new-arrivals, best-sellers), one more than the target of 3; all are tag-cached, so a warm
  request makes no upstream call. Revisit when the home CMS recipe lands.
* **B16 was driven through the local admin API**, not the admin UI (same endpoints the UI calls;
  scripted for exact before/after evidence). The footer and top-bar data fix (DESIGN_LANGUAGE
  §5.6.1 / D4) was applied the same way and kept.

## D21 — Design-QA pass: structure and responsiveness (Prompt 03B, 2026-10-07)

**Context.** The owner found the catalog menu and the listings cluttered and not responsive; the
lead measured it (03B §1, P1–P10). Specs that proved wrong are amended (DESIGN_LANGUAGE §15).

**Decisions.**

* **Dev console guard.** `npm run e2e:dev` runs `next dev` (:3301, `.next-dev-e2e`) against the
  local stack at 1440 and 390 and fails on any console error or warning; it is a required
  end-of-session check (RULES §11). Next dev replays server `console.warn` in the browser, so the
  media resolver no longer warns for a plainly empty slot (normal per D10); an ID without media
  (a contract gap) still warns.
* **Image fade kept.** `suppressHydrationWarning` on fading `<img>` elements only: the pre-paint
  script adds `data-loaded` before hydration on purpose. Server snapshots are module constants.
* **Branded 404, server-rendered.** Under Cache Components a catch-all page calling `notFound()`
  was served as a client-rendered error shell (`__next_error__`), which also re-created the
  pre-paint script on the client (a dev error). A root `not-found.tsx` would be embedded in every
  page's RSC payload (+20 KB gzip measured). Unmatched URLs therefore use
  `app/global-not-found.tsx` (`experimental.globalNotFound`) with the shared `DeviceShell` in its
  desktop variant; `[device]/not-found.tsx` stays for `notFound()` inside device pages.
* **Mega panel.** Vertical tabs, every pane server-rendered and `hidden` when inactive. Rows flex
  from 40 px down to 32 px so the 14 groups fit the 520 px pane without scrolling (03B asked for
  40 px rows; 14 × 40 px does not fit 520 px). Product counts come from the tree (one cached read,
  desktop only); `productCountCache` counts a category's own listing, so most groups show none.
* **Card v2.** At most one badge: the first the API lists, skipping `SALE` when a compare-at
  shows the saving and `MADE_TO_ORDER` when the status line says it. Status priority: out of
  stock > only a few left > made to order > pre-order. The status line stays at every density:
  availability decides a tap even on a 124 px card.
* **Home fallback.** "Shop by category" lists the shelf roots: not `NEW_ARRIVALS` (its own rail
  sits below) and not `SERVICE` (an enquiry, not a shelf). Headline size by length (display XL,
  L, M). The announcement is 36 px on phones so the header is ≤ 100 px.

**Evidence.** `.artifacts/03b/before.json` and `after.json`; home 5,915 → 3,739 px at 390 and
4,768 → 3,359 px at 1440; mega 96 → 23 links visible, 7 → 0 wrapped labels, 1–10 → 0
intersecting text boxes; card price baselines spread 0 px at 1440, 820 and 390 (was up to
25.6 px); header 140 → 97 px at 320.

**Consequence.** Prompt 05 builds on card v2 (`ProductGrid`, `ProductRail`, `CARD_ROWS`) and on
the visual baselines in `e2e/visual.spec.ts-snapshots`; Prompt 05's own 404s for unknown slugs
need the same care (check in the proxy or keep the global page).

## D22 — What the owner uploads is shown (production review, 2026-11-12)

**Context.** Owner requirement: an image uploaded in the admin must be visible on the storefront.
Measured on the local stack against a production build (docs/PRODUCTION_REVIEW.md §2): with one
of 15 shelf categories given a 4:5 image, the home kept its text cards (they switched to tiles only
when every shelf had an image); a 4:3 category image and a 16:9 footer banner were hidden, because
D18 offers only renditions at the slot's exact ratio.

**Decision.**

* "Shop by category" shows 4:5 tiles as soon as one shelf has an image; the others keep the
  typographic tile (D10).
* `resolveImage(…, { crop: true })`: when no rendition has the frame's ratio, the renditions at
  the image's own ratio are offered and the slot crops them (`object-fit: cover`, focal point).
  Still never the original upload; still `null` for an ID without media or an image without
  renditions. The category tile and the footer panel (now a 3:2 frame) opt in; product cards keep
  the exact SQUARE rendition. D18 stands for every slot that does not opt in.
* The development warning stays, so MEDIA_BRIEF's ratio is still asked for: a cropped fallback is
  softer than an exact rendition (the tree carries tile renditions up to SMALL until BC-11).

**Evidence.** Before: the 4:5 image of one category, a 4:3 category image and a 16:9 footer
banner were all absent from `/`. After: all three render in Edge (tile 283 × 354, panel
1345 × 897), every change undone; `npm run verify` green (195 tests, 7/7 gates, `/` 142.8 KB JS).

**Consequence.** A photo tile carries its name below the image and a typographic tile inside it,
so a mixed rail has uneven captions: a design-QA item for Prompts 05/07, together with an admin
hint that names each slot's ratio and an upload crop step.

## D23 — The whole FOOTER banner, and up to three showrooms (fix-up, 2026-11-30)

**Context.** The footer rendered a FOOTER banner's image and headline only, although the admin
also sets a subheadline, a button (label, URL, style) and colours; at full width a 3:2 image was
about 900 px tall at 1440 (PRODUCTION_REVIEW §5.1). "Visit us" showed `stores.slice(0, 2)`, and
`getStores()` re-sorted the API's flagship-first order by `position`, so a flagship with a higher
position could be hidden.

**Decision.**

* The banner renders image, headline, subheadline and button, each only when set; a text-only
  banner renders without an image (the first banner with any content is used). With any text the
  image takes 7 of 12 columns and the text sits beside it (stacked below 768), which also caps the
  panel at about 530 px tall at 1440. An image-only banner keeps the full-width 3:2 frame.
* Button: `ctaLabel` + `safeHref(ctaUrl)`; `PRIMARY | SECONDARY | LINK` → the `primary |
  secondary | tertiary` button variants (`null` → primary). With a button, the image links to the
  same place, `aria-hidden` and out of the tab order (the button is the one named link).
* Colours: `readableColours()` — the announcement's rule (both hex, ≥ 4.5:1) — else ink on oat.
  On admin colours the button uses `buttonClasses({ tone: 'panel' })`: primary filled with the
  text colour and labelled in the background colour, secondary and link in the text colour, so
  every variant inherits the pair's AA contrast whatever the admin picks.
* Stores: flagship first, then the API's order (no re-sort), at most three, then "+N more
  showrooms" as text; it links to `STORES_PATH` once Prompt 07 builds the store page.

**Evidence.** `footer.test.tsx` (9 tests incl. axe); the local QA banner (`#1E1A16` / `#FFFFFF`,
PRIMARY → `/contact-us`) renders in its colours; 4 local stores → 3 + "+1 more showroom".

**Consequence.** Prompt 07 reuses `bannerCta()`, `readableColours()` and the `panel` tone for the
other banner placements; it sets `STORES_PATH`.

## D24 — Category tile sharpness (fix-up, 2026-11-30)

**Context.** Home tiles looked soft on 2× desktop screens; their `srcset` held only 160w and
320w. The resolver already offers every rendition at the frame's ratio: the category tree simply
sends THUMB and SMALL (`PUBLIC_IMAGE_RENDITIONS.icon`); landing children send SMALL and MEDIUM.
The tile's `sizes` said `25vw` from 1024 (480 px at 1920) for a tile that is 286 px at most.

**Decision.** `sizes.tile` follows the home rail (46 % / 30 % / 4.5 visible, 287 px at the
1360 px container). No `sizes` entry uses `var()` any more (a `sizes` attribute cannot read
custom properties; the footer slots were silently `100vw`). `category-tile.test.tsx` proves a
≥ 640w candidate is offered whenever the payload has one.

**Evidence.** Test: THUMB/SMALL/MEDIUM/LARGE → `160w, 320w, 640w, 1024w` in both formats.

**Consequence.** Home tiles stay at 320w until backend **BC-11** (`treeTile: SMALL, MEDIUM,
LARGE`, 02B) — nothing in the storefront changes when it lands. Landing sub-category tiles
(Prompt 05) get MEDIUM (640w) today.

## D25 — Priority+ main navigation (fix-up, 2026-11-30)

**Context.** With 7 MAIN items the desktop labels wrapped onto two lines at 1024–1440.

**Decision.** Labels are `whitespace-nowrap` and items `shrink-0`. An inline script placed right
after the list (CSP already allows inline scripts, D16) measures before the first paint, on every
resize (ResizeObserver on the `<nav>`) and once the fonts load, and writes `data-visible` on the
list (`suppressHydrationWarning` there only). CSS generated for the item count hides items past
k and shows a **More** disclosure (NavDisclosure, list panel aligned to its end) whose list holds
every item but shows only the moved ones, one level of children deep. Without the script all
items show and More stays hidden. Items move from the end, so the admin's order decides priority.

**Evidence.** Live header: 3 / 5 / 6 of 7 items in the row at 1024 / 1280 / 1440;
`/_cw/design` specimens of 6, 7 and 9 items: `e2e-dev/nav-overflow.spec.ts` (no wrapped label,
the row inside the nav, More = exactly the moved items, Enter / Tab / Escape) under the console
guard; `desktop-nav.test.tsx` runs the shipped measuring source on given geometry.

**Consequence.** No React state or extra client JS; each desktop page carries about 1.1 KB of
inline script and 1.3 KB of generated CSS (7 items), before compression. The design board
carries the 6/7/9 specimens for future checks.

## D26 — Admin links, backend refresh, enquiry confirmation (fix-up, 2026-11-30)

* **tel: and mailto:** (backend `linkUrlSchema`, 7a87ffb) are accepted by `safeHref` as before
  (no wider allowlist). `isDeviceHref` marks them: never `target=_blank` (the admin's new-tab flag
  is dropped for them in `toNavEntries`), never prefetched. `AdminLink` renders admin hrefs: site
  paths via `next/link` (no prefetch), anything else as a plain anchor.
* **Backend-driven refresh** (backend e591889): the API posts `{tags}` from exactly `catalog`,
  `nav`, `cms`, `settings` to `POST /_cw/revalidate`. `UMBRELLA_TAGS` documents the set and
  `endpoints.test.ts` fails for any cached endpoint without one of them. Production:
  `STOREFRONT_REVALIDATE_URL=http://localhost:7190/_cw/revalidate`, secret equal to
  `CLEARWOOD_REVALIDATE_SECRET`, one storefront process (DEPLOY.md step 4).
* **Enquiry confirmation**: "Thank you — our workshop will contact you soon." plus the shop phone
  and hours from the settings; the receipt's `reference` (a database id) is never shown. The phone
  and hours reach the lazy dialog through `EnquiryContactProvider`, set once by `DeviceShell`.
* **Admin-only route** `GET /admin/catalog/categories/{id}/attributes/resolved` (backend bc3c7a2)
  is not for the storefront: excluded from the pinned inventory (admin prefix) and refused by
  `coverage:check` if declared, pinned by `scripts/coverage/check.test.ts`.

## D27 — Catalog routes are decided in the proxy (Prompt 05, 2026-11-30)

**Context.** D21: a page that streams cannot turn into a 404 (Next sends 200 for streamed
responses; `notFound()` then becomes a client-rendered error shell). Every root slug may be a
category, a renamed slug, a product, a CMS page or nothing.

**Decision.** `src/proxy.ts` resolves every path whose first segment is not a storefront route
(`RESERVED_SEGMENTS`) with the backend resolver (`/catalog/resolve`, by the last segment) BEFORE
rendering: a live category is rewritten to the internal `/{device}/c/{slug}` page; a nested path,
a product slug at the root and a renamed slug answer 301 (the query is kept; `redirectTo` only
when `safeRedirectPath` accepts it); anything else keeps a path no route matches, so
`global-not-found` renders the branded 404 on the server. `/collections/{slug}` is checked the
same way; the no-JavaScript rupee fields get a 307 to the canonical paise URL. Answers are cached
60 s on `globalThis` (`src/lib/catalog/path-cache.ts`) and cleared by `/_cw/revalidate` when
`catalog` is revalidated (one process, D15). Failures are never cached and fail open (a
one-segment path tries the landing, which shows a retry). CMS pages (`kind: 'page'`) are wired by
Prompt 07; until then they are 404s.

**Evidence.** `proxy.test.ts` (9), `resolve-root.test.ts` (16), `e2e/catalog.spec.ts`; curl on
the local stack: `/sofas/fabric-sofas` 301, `/trikon-nesting-tables` 301 → `/products/…`,
`/no-such-thing`, `/a/b/no-such-thing`, `/collections/no-such` 404, rupees 307.

**Consequence.** One resolver call per distinct path per minute, from 127.0.0.1 (BC-5 matters
before launch). Prompt 06 adds `/products/{slug}` the same way.

## D28 — Listing choices (Prompt 05, 2026-11-30)

* **Blocking pages, no `loading.tsx`.** With a Suspense fallback the content streams in a hidden
  segment that only JavaScript reveals: without JavaScript a shopper saw the skeleton forever
  (caught by the no-JavaScript e2e). The listing pages set `instant = false` and render the whole
  document at once; 404s and 301s are already decided in the proxy.
* **Page size from the admin** (`catalog.default_page_size`, RULES §3), not 24 in code. Pages
  1…N render in one request (`limit = size × N`) while that stays within the API's 100; beyond
  it `?page=N` renders alone with "Show previous". Without the setting, pages render one by one.
* **One form, two presentations.** The sheet below 1024 opens by `#filters` (`:target`) without
  JavaScript and by `data-open` with it (Esc, backdrop, focus return, scroll lock); no
  `<dialog>`, no duplicated facet HTML. The desktop Apply button is visually hidden until focused.
* **The enhancer carries no zod**: it builds the canonical query from `FormData` with the same
  rules as `listing-params.ts` (budget: listing routes measured at 144.3 KB vs `/` 143.0 KB).
* **Sub-categories**: 4:5 tiles only when a child has an image (DESIGN_LANGUAGE §12); otherwise
  the compact chip rail at every width, which keeps the first product row in view.
* **Frames**: tiles and the header band use `--r-md` (14 px) (owner direction, 2026-09-30).

The rest of Part B (B1, B4, B9–B12) was finished in the next session: D29–D32.

## D29 — Listings next to Next's preserved pages (Prompt 05, 2026-11-30)

**Context.** With `cacheComponents`, Next keeps a visited page's DOM, hidden (React
`<Activity>`), for back/forward: after `/sofas` → `/chairs` the document holds two listings, two
`#listing-form`, two `#results` (measured: 31 cards in the DOM, 13 visible). Back on `/sofas`, the
hidden copy could come first, so `getElementById` bound the enhancer to the wrong form. Three more
findings from the new e2e rows: `useTransition` never became pending (`router.replace` returns no
promise), so the grid never dimmed and "Show more" never moved focus; the listing's links are Next
`<Link>`s, whose React handler navigates (a push) before a bubbling document listener runs; and
on back the browser's own scroll restoration (an element anchor) landed inside the hidden page.

**Decision.** (1) Element ids are unique per rendered state: `listingIds(state)`, an FNV-1a hash
of the state URL (`listing-form-…`, `filters-…`, `results-…`). (2) The enhancer attaches its
listeners once, resolves elements by the current ids when an event happens, and only acts on its
own listing (`[data-listing]` contains the link). (3) Clicks are taken in the capture phase, so
listing links become `router.replace` (no history entry per filter) and Link sees
`defaultPrevented`. (4) The grid is `aria-busy` from the click until the server's answer is on
screen: an effect keyed on the state's ids runs the follow-up (focus the first new card after
"Show more", the first new value after "Show all", re-sync uncontrolled inputs), with a 10 s
fallback. (5) The scroll position is kept in the listing's own history entry
(`history.replaceState({...state, cwY})`, after scrolling settles and synchronously on any link
click). When that state is shown again the listing restores it, with `scrollRestoration` set to
`manual` for that one traversal and once more after the swap's layout.

**Evidence.** `e2e/catalog.spec.ts`: "Show more" keeps the scroll and focuses card 13; back
navigation restores the filtered page-2 listing and its scroll (± 80 px) and the restored listing
filters itself; "Show all" focuses value 9 and stays expanded when a value is toggled.

## D30 — The listing HTML budget (Prompt 05, 2026-11-30)

Every server-rendered byte ships twice (the HTML and the RSC payload, ~2/3 of the page's gzip).
The 24-card `/products` went from 60.5 KB to 54.8 KB gzip (budget 60 KB; `/` 48.8 → 44.8 KB):
* facet options are one compact `<label class="cw-opt">` each (classes in `globals.css`);
* a long facet group renders 8 values plus its selected ones; "Show all N" is a real `nofollow`
  link to `?more=KEY#facet-KEY` (view state: not canonical, kept through the form's hidden
  field and the proxy's rupee 307, validated `[A-Za-z0-9_-]{1,64}`);
* the mobile drawer's client props carry only what it renders (`DrawerEntry`: no ids, no empty
  fields; rows keyed by position, panels by depth);
* card heading ids come from the slug, already in the href (gzip back-reference), not the id;
* the More panel no longer repeats mega-item children.

## D31 — One card island, and a toolbar that follows the header (Prompt 05, 2026-11-30)

* **One shell-level island** (`CardInteractions`, mounted once in `DeviceShell`) for every card
  and tile: on touch, a card with a room shot slides between its two images under a horizontal
  swipe. The slides move by transform, following the finger, and snap on release; there is no
  scroll container, because a scrollable region needs its own tab stop (axe
  `scrollable-region-focusable`, caught on the phone listing) inside the card's link. Vertical
  scrolling and pinch-zoom stay the browser's (`touch-action: pan-y pinch-zoom`), and the click
  that ends a swipe does not open the product. The room shot is fetched only when a swipe starts
  (a finger scrolling the page past a card costs nothing); dots follow the slide; the frame never
  moves (no layout shift); reduced motion makes the snap instant. With a mouse, links marked
  `data-prefetch` (category tiles, sub-category chips, related categories) prefetch after 150 ms
  of hover intent, once, site paths only. Product cards are not prefetched until
  `/products/{slug}` exists (`PRODUCT_PAGES_LIVE`, Prompt 06): a prefetched 404 costs a render.
* **Sticky toolbar** (B4): the page's own header publishes `--cw-header-height`,
  `--cw-header-collapse` and `data-header-condensed` on `:root` (`HeaderBehaviour publish`); the
  toolbar sticks under it and the desktop rail under the toolbar, both moving with the same
  transform, duration and easing (no overlap, CLS 0). On phones the toolbar is one row (Filters ·
  count · sort; "Sort by" is screen-reader text below 768).

## D32 — Tests that do not depend on local data (Prompt 05, 2026-11-30)

* `e2e:real` picks the new arrival that meets each test's precondition (a non-square upload with
  SQUARE renditions; a hover image the square frame can show) from the API, finds it on `/` by its
  link, and fails with the slugs it checked when none qualifies. Local QA data is never edited.
* The fake API's listing behaves like the API: a 40-piece pool, `page`/`limit`, finish, stock and
  price filters with counts that ignore their own group, a 10-value swatch facet (folding), a
  zero-results finish, a SERVICE category outside the tree (home and menus unchanged), and the
  admin page size (12), so "Show more", back navigation and the B12 baselines run against it.

## D33 — The product page: route, data and the price (Prompt 06, 2026-11-30)

* `/products/{slug}` is decided in `src/proxy.ts` (D27) by `decideProduct`: a live product renders,
  a renamed slug 301s to the current one (query kept, through the open-redirect guard), anything
  else (unknown, hidden, inactive, deleted, or a category's slug under `/products`) is the
  server-rendered 404. An unreachable resolver fails open (the page shows its own state).
  `PRODUCT_PAGES_LIVE` is on, so cards prefetch on hover intent.
* A render reads four endpoints, not six: the detail (it embeds `options` and `related`, identical
  to `/options` and `/related`), the gallery for the device class and variant, the price and the
  product's FAQs (`visibility=PRODUCT`: `productSlug` alone also returns every untargeted FAQ).
  All are `'use cache'` with the `catalog` (FAQs: `cms`) tag, so a warm render calls the API zero
  times and an admin write shows in 1–2 s (B9).
* **Every price comes from the pricing engine's `/price`**: the server reads it for the variant it
  renders (cached 60 s with the product's tags), the browser asks again on each variant change;
  the detail's embedded `price` is not displayed. MRP and "% off" show only when the breakdown has
  a saving and both `pricing.show_savings_badge` and the product's `showSavingsBadge` allow it.
  The tax note comes from `pricesIncludeTax` / `taxRateBp`; totals (which include delivery) are
  never shown on the page.
* JSON-LD: the backend's Product made absolute, with our Offer (the `/price` unit price, the
  rendered variant's availability mapped to schema.org) and no Offer at all without a price;
  BreadcrumbList from the primary category path, named from the category tree (the API's root
  crumb can carry the slug) and linked flat (`/{slug}`).

## D34 — Variants, availability and the gallery order (Prompt 06, 2026-11-30)

* Options cascade in attribute order (`src/lib/product/variants.ts`): a value is possible when a
  sellable combination has it with the choices before it; choosing keeps later choices that still
  fit, else takes the first that does (in stock first). Sparse combinations never dead-end.
  Impossible values stay focusable, `aria-disabled`, with the reason ("Not available in Grey").
* Option groups are radio groups whose values are `GET ?variant=` links without JavaScript; once
  hydrated, roving focus and arrow keys choose, `replaceState` keeps the URL, and `/price` and
  `/gallery` load in parallel. `?variant` is honoured only for a sellable variant of the product;
  the canonical never carries it.
* Availability is one plain line from `stockStatus` and the lead time (made to order and
  pre-order in weeks or days); `stockQty` never reaches the browser.
* The gallery follows the API's order exactly: specificity (variant, then colour), then role
  (PRIMARY, HOVER, GALLERY…), then position. So the admin's "Move image earlier/later" only
  reorders photos of the same role, and "Make primary" is what changes the first photo (B9; see
  BC-18). DIMENSION_SHEET moves to Dimensions, VIDEO plays only on request, THREE_SIXTY is a still.

## D35 — The cart until Prompt 09 (Prompt 06, 2026-11-30)

* "Add to cart" sends one Idempotency-Key per click; a click while one is in flight does nothing,
  so a double-click adds once. The guest cart lives in the API's httpOnly `cw_cart` cookie.
* The mini cart (a lazy drawer) shows the API's lines, quantities, line subtotals and
  `breakdown.subtotalPaise`, with "Remove" and a stepper; "GST and delivery are calculated at
  checkout". "View cart" and "Checkout" stay hidden behind `CART_PAGE_LIVE` until Prompt 09.
* Errors are our own words: an unavailable option, a quantity the API refuses, then the error
  registry for everything else; cart `issues[]` are mapped by code, never their backend message
  (it can contain stock numbers).

## D36 — Customise, delivery and the phone's sticky bar (Prompt 06, 2026-11-30)

* "Customise this" (when `allowCustomization`): WhatsApp with the product name, the chosen values
  and the canonical URL with `?variant`, and the shop's phone, both from settings. The enquiry is
  offered only when a live category of the product has a `leadFormKey` (the API refuses form keys
  no live surface offers); none does today, so customisable pieces show WhatsApp and call (BC-17).
* Delivery: a pincode (`^[1-9][0-9]{5}$`) checked against `/shipping/serviceability`, the ETA days
  and COD exactly as returned, remembered on the device (`src/lib/preferences.ts`) and re-checked
  on the next product page. The form is `method="dialog"`, so a submit before hydration does
  nothing instead of reloading the page.
* Phones get a sticky add-to-cart bar once the main button is out of view: the WhatsApp button
  rides above it and the page reserves its height (both without layout shift). From 1024 the
  purchase panel sticks under the header, or by its bottom edge when it is taller than the
  viewport, so nothing in it scrolls on its own.
* The B9 "deactivate" proof hides the product (Where it can be found: Hidden), because Unpublish
  clears `publishedAt` and publishing again makes the piece a new arrival: not restorable.

## D37 — The product page's JavaScript (Prompt 06, 2026-11-30)

* Budgets: `/` + 8 KB gzip and the 150 KB per-page cap (DESIGN_LANGUAGE §11). Measured like
  `bundle:report` (the scripts the HTML loads, `noModule` excluded, gzip level 9): **149.9 KB**
  against `/` 144.4 (+5.5), 0.1 KB under the cap. In the browser until network idle (gzip level
  6) it is 151.3 KB against 144.7: the gzip level, plus the relation rails' 1.1 KB chunk, which
  loads when the rails come within 600 px.
* `bundle:report` sees only prerendered pages, so an e2e test on the production build measures
  the product page the same way and fails above either budget or above 60 KB of HTML
  (`e2e/product.spec.ts`, "product page budgets"). The margin under the cap is thin: growth in
  the shared shell reaches the product page first.
* How: client islands use `clsx`, not tailwind-merge (8.6 KB; `ResponsiveImage` keeps its exact
  class output); picture helpers (`src/lib/media/markup.ts`) and a dependency-free number and
  money formatter (`formatPaise`, pinned to `formatINR` by a test) stay apart from heavier
  modules; the first gallery and the swatches are drawn on the server (the image component loads
  with the first variant change); each variant's availability line is worded on the server, and
  the price view for a variant change is built in the lazy API chunk; the lightbox, mini cart,
  API client, customise panel and sticky bar load on first use; the delivery check (first focus,
  a remembered pincode, or 4 s) and the relation rails (near the viewport) hydrate through a
  gated `React.lazy` that keeps the server's HTML in place. `ProductRail` moved to its own
  module, so listings no longer reference the rail's client code (`/products` 147.6 → 146.8 KB
  in the browser).

## D38 — CMS HTML is sanitised again on the server (Prompt 06, 2026-11-30)

* FAQ answers (and Prompt 07's rich text) render only after `sanitizeCmsHtml`
  (`src/lib/security/sanitize.ts`, server only): `sanitize-html` 2.17.7, the backend's version,
  with the backend's allowlist mirrored; FAQ answers drop iframes. Product description, care and
  the manufacturing note stay plain text, never HTML (F2).

## D39 — The CMS home and the block registry (Prompt 07, 2026-12-01)

* `/` renders the CMS home when any of its blocks renders something (`isSubstantive`), otherwise
  the fallback composition, unchanged. Both are server-rendered; the CMS home has one `h1` (the
  page title, for screen readers) and exactly one priority image: the first hero's first slide.
* The home has no `loading.tsx` (verification pass, 2026-12-01; this supersedes D20's
  `(home)/loading.tsx`). Its Suspense boundary held the whole page, and React outlines a completed
  boundary that large into a hidden chunk that a script moves into `<main>`. Without JavaScript,
  `<main>` kept the skeleton (no `h1`, no blocks, no products), on the fallback home since
  Prompt 03 and on the CMS home. It is the D28 rule for listings, now on every content page: one
  static document. A client navigation to `/` keeps the current page until the prefetched home
  arrives. A no-JavaScript e2e covers each home (`smoke.spec.ts`, `cms-home.spec.ts`).
* One registry (`src/components/cms/cms-blocks.tsx`) maps every `BlockType` of the pinned
  contracts to a renderer and is typed by `BlockType`, so a type added to the contracts without a
  renderer fails to compile. Blocks keep the admin's order; the API already drops inactive,
  out-of-window and other-device blocks. An unknown type is dropped by the reader
  (`src/lib/cms/blocks.ts`) with one server warning per type and process, never a browser
  message (`serverWarnOnce` keeps what it wrote on `globalThis`: a production server loads the
  module once per route bundle, and a module-level set wrote the same warning twice).
  `NEWSLETTER_SIGNUP` renders nothing until a newsletter API exists; a block whose data
  is empty (no products, no image, no items) renders nothing, never an empty frame.
* Containers follow DESIGN_LANGUAGE §2.1: text-led blocks in `--cw-container`, product rails,
  grids and card rows in `--cw-container-wide`, hero, full banner and spacer edge to edge. Cream
  bands alternate so no two touch (§6.1); the first block under a page header loses its top padding.
* BC-20: the API hydrates every featured testimonial and every store whatever the block chose;
  the reader applies the block's own `testimonialIds` / `featuredOnly` / `limit` and `storeIds`.
  Fixed in the backend on 2026-12-01 (`d75b0f7`): the API now applies the block's selection too.
  The reader keeps applying it, as a defence against an older API (the fake API still sends
  everything, so the e2e proves the defence).
* A scheduled block shows or hides at once when the admin saves (the save revalidates `cms`), but
  nothing revalidates when its window opens or closes on its own: it appears or disappears within
  the CMS cache life (5 minutes).

## D40 — Motion: the hero and the countdown (Prompt 07, 2026-12-01)

* Hero: all slides are server-rendered in one fixed frame (4:5 up to 560 px below 768, 16:9 up to
  640 px from 768), so changing slides never moves the page; slides out of turn are `hidden`, the
  next one is primed `inert` so its image loads before its turn. The control bar (dots or "n / N",
  previous, pause/play, next) has its height reserved before paint (`html.js`). Autoplay waits for
  hydration, never starts under `prefers-reduced-motion` (the shopper can still press play), and
  holds while the pointer or focus is on the hero, while it is off screen and while the tab is
  hidden (WCAG 2.2.2).
* Countdown: the server prints the deadline in the shop's time zone and leaves out a deal already
  over at render time (a 60-second render clock). The live timer is a lazy island (it downloads
  when the deal comes within 600 px) that counts against the API's clock: the `Date` header of one
  `GET /api/v1/version`, carried forward with `performance.now()`, never the device clock. It has
  its own pause button and starts paused under reduced motion. That one call is the only browser
  API call on a home with a deal; the Prompt 03 "no browser API calls on /" test allows exactly it.
* Countdown, after the verification pass (2026-12-01; lead decision 3 asks for pause on hover and
  focus for both blocks): the running timer holds while the pointer or keyboard focus is on it
  (the timer and its button, not the deal's products) and shows the true time again when they
  leave. A press of its button applies at once, even with the pointer or focus still there: the
  button sits inside the area it would hold, so a resume that waited for focus to leave would look
  broken. Its `Suspense` fallback prints the same deadline as the timer's first render: a server
  whose timer chunk has not loaded yet (the first render after a start) sends that instead of an
  empty box, which a page without JavaScript keeps, and a client navigation shows it until the
  gate opens.

## D41 — CMS HTML, links and embeds (Prompt 07, 2026-12-01)

* RICH_TEXT, CUSTOM_HTML, page bodies, help articles and FAQ answers reach the page only through
  `CmsHtml` (`sanitizeCmsHtml` on the server, D38). The storefront's pass also drops `class` (admin
  HTML could otherwise reach utility classes such as `fixed inset-0`), turns `h1` into `h2` (the
  page owns its `h1`) and, on a page, drops a leading heading that repeats the page title.
* Links: a site link (a path, or an absolute URL of this site) becomes a path without `target`
  and is marked for hover prefetch and a client navigation (one delegated listener, `CmsLinks`);
  other http(s) links get `rel="noopener noreferrer"` (plus `nofollow` with `target=_blank`);
  `tel:` and `mailto:` open in place; anything else loses its `href`.
* FAQ answers and help articles never embed (no iframes). VIDEO_EMBED is a facade: the poster and
  a play button (without JavaScript, a link to the video); the frame, from the CSP's `frame-src`
  allow-list only, loads when asked and nothing plays by itself.

## D42 — CMS pages at the root (Prompt 07, 2026-12-01)

* `/{slug}` is decided in `src/proxy.ts` (D27): the resolver first (categories, redirects, and
  `PAGE` once it answers for pages), then a cached existence check of `GET /content/pages/{slug}`;
  a live page is rewritten to `/{device}/pages/{slug}`, anything else is the branded 404. External
  `/pages/{slug}` 301s to `/{slug}`. Unpublished, archived and deleted pages are 404s (the API
  answers 404 for them). The path cache is cleared on `catalog`, `nav` and `cms` revalidation.
* BC-19: a page slug rename writes a PAGE `SlugRedirect`, but the resolver's `findEntity` ignores
  pages, so the old URL is a 404 on the real stack (B9 proof); the storefront already follows a
  resolver `REDIRECT` for pages (fake e2e) and needs no change when the backend fixes it.
  Fixed in the backend on 2026-12-01 (`d75b0f7`): `findEntity` finds live pages, so the resolver
  answers PAGE for `/about-us` and REDIRECT (301) for a renamed page's old slug. Proved through the
  admin UI on 2026-12-03 with no storefront change: renaming `about-us` to `about-us-08` made
  `/about-us-08` answer 200 in 2.9 s and `/about-us` 301 to it in 3.2 s; renaming it back restored
  `/about-us` (2.4 s) and left `/about-us-08` → 301 `/about-us`, the redirect e2e:real now checks.
  The page-API check in the proxy stays for a resolver that does not answer PAGE.
* Metadata: the SEO title as written when it differs from the page title (else the site's title
  template), the description falling back to the excerpt, the canonical the page's own path unless
  the admin set one on this site, `noindex` honoured without turning indexing on anywhere it is off.
* POLICY pages read as documents with "Last updated". The made-to-order "Cancellation terms" link
  goes to the backend's protected `cancellation-policy` page and is drawn only while the API
  serves it live.
* Banner placements that need BC-3's image fields (PDP_SIDEBAR, CART_PROMO) are not built; home,
  category and footer placements keep working.

## D43 — FAQ, help centre, stores and lead-form pages (Prompt 07, 2026-12-01)

* `/faq`: the admin's groups in order (questions targeted at products or categories are left to
  those pages; ungrouped ones last), topic jump links, each answer deep-linkable (`#q-{id}` opens
  its `<details>`), FAQPage JSON-LD, and a GET search (`?q=`, the API's own search) that works
  without JavaScript and is `noindex` with the base canonical.
* `/help`, `/help/{category}`, `/help/articles/{slug}`: the API's help centre; unknown or draft
  slugs are rewritten to the 404 in the proxy (cached existence checks).
* `/stores`: every active showroom from `GET /content/stores` (address, phone, email, hours, a
  directions link, no map embed). `STORES_PATH` is set, so the footer's "+N more showrooms" links it.
* `/enquiry/{formKey}`: the enquiry dialog's twin as a page, for keys a live surface offers (MAIN,
  TOP_BAR, FOOTER and MOBILE menus, live categories' `leadFormKey`, the home's LEAD_FORM_CTA
  blocks); others 404 in the proxy. Its title is the offering surface's own words (category name,
  then menu label, then the call to action's headline). The form needs JavaScript (the API takes
  JSON); without it the page says so and offers the shop's phone and WhatsApp. A lead-form call to
  action is a link to this page that opens the dialog in place once hydrated.

## D44 — Prompt 07 tests: the fake CMS scenario and real content by precondition

* The fake API serves every block type (plus an unknown type, empty blocks, a newsletter block and
  a scheduled block) on `/fixture-blocks`, pages (live, renamed via the resolver, retired), FAQs,
  help articles with HTML to sanitise, and stores. Its CMS home, stores and cancellation page sit
  behind a scenario switch (`POST /__control`, plus a fake clock offset for block windows); the
  `cms` Playwright project runs after every other project, switches the scenario, expires the
  storefront's caches through `/_cw/revalidate` (with a random secret per run, set in
  `playwright.config.ts` and handed to the fake stack) and switches back, so the existing
  baselines (fallback home, footer, product pages) never change.
* e2e:real picks its content from the API (live pages from the sitemap, groups and questions,
  featured articles, stores, offered forms); the home test asserts the CMS blocks in the API's
  order, or the fallback, and then skips its CMS-only checks saying why. The Prompt 03
  definition-of-done tests now take their cards from whatever the home shows (CMS rails or the
  fallback rails) and ignore images in hero slides that are out of turn (`hidden`).

## D45 — Prompt 07 budgets: the home's HTML and the shell (Prompt 07, 2026-12-01)

* Measured on the production build against the local API (`bundle:report` method, D30/D37):
  content pages ship 143.1–146.8 KB of initial JS, never more than `/` (146.8 KB: the CMS
  home's hero controls and enquiry link, +2.4 KB against Prompt 06's 144.4); the product page
  149.7 KB (under its 150 KB cap; the e2e guard stays green). HTML gzip: CMS pages, FAQ, help,
  stores and lead-form pages 31–43 KB on desktop, 18–30 KB on phones.
* The desktop CMS home, as the local admin composed it (12 blocks, 28 product cards in three
  rails, 5 hero slides), was **62.7 KB** of HTML gzip against the 60 KB budget; about 30 KB of it
  is the desktop shell (the mega menu's ~150 links, the footer, the router state). Every
  server-rendered byte ships twice (D30), so the longest repeated utility lists are now written
  once: the card's (`cw-rows`, `cw-card-link`, `cw-card-media`, `cw-card-hover`, `cw-card-name`,
  `cw-card-eyebrow`, `cw-swatches`, `cw-swatch`, `cw-badge`) and the shell's mega and footer links
  (`cw-mega-link`, `cw-foot-link`), as `@utility` blocks that `@apply` the very same utilities, so
  every baseline is unchanged. The hover picture keeps only its WebP/AVIF source when it has one
  (Prompt 03's spec: one `<source>`; every supported browser decodes WebP). Result: desktop home
  **59.4 KB** (phones 46.6), `/products` 53.2 KB, a product page 44.6 KB. Each further product
  card costs about 0.4 KB, so the admin's composition decides how close the home stays to the
  budget (recorded as a risk).
* Vitals at 390 px (4× CPU, 150 ms RTT, cache off, median of 3): home LCP 1.49 s (the first hero
  slide, the one priority image), CMS page 1.14 s, FAQ 1.09 s, help article 1.03 s, stores
  1.11 s; CLS 0 on all. At 1440 the home's LCP is 1.84 s; CLS 0.0007 comes from the header's
  priority+ row re-fitting when the web fonts arrive (the centred row narrows), on every page,
  not from the CMS blocks (a known shell risk).
* Verification pass (2026-12-01): without `(home)/loading.tsx` (D39) the home's HTML is 58.3 KB
  gzip on desktop and 45.9 KB on phones, since the skeleton and its reveal script are gone. Home
  LCP at 390 re-measured on a slower machine: medians 1.99–2.50 s, CLS 0. At this throttling the
  home is main-thread bound: first paint = LCP, after the scripts have downloaded (about 1.8 s),
  while the hero image is in by about 0.6 s. An interleaved A/B with `loading.tsx` restored stayed
  within the noise (1.97 vs 2.22 s, 2.28 vs 2.50 s). The 2.5 s budget holds with little margin
  here; what would buy it back is less main-thread work before first paint (less HTML to parse,
  D30, or less script), not a faster image.

## D46 — Fix-ups before Prompt 08 (2026-12-03)

* **Gated islands never hide server HTML** (0.1). A freshly started server's first render of a
  page streamed each `gatedLazy` island's Suspense fallback, with the island's HTML in a hidden
  chunk that only JavaScript reveals. On the product page that cold HTML kept being served (four
  requests in a row: related products and delivery check hidden each time). Now:
  * Rails: the list is plain server HTML outside any boundary (`RailFrame`); only the prev/next
    controls are an island (`RailControls`), eager in `Rail` and lazy in `LazyRail`. The controls
    render nothing on the server or while hydrating, so a no-JavaScript page gets no dead buttons
    and the lazy copy's empty fallback is the same HTML.
  * Delivery check: the form's markup is `DeliveryForm` (server-safe). The product page renders it
    on the server as the live check's fallback, so no form code joins the page's initial JS.
  * Countdown: its fallback already printed the deadline (D40).
  * `e2e/cold-server.spec.ts` starts a second server from the e2e build, where every route is cold,
    and reads each island's page without JavaScript.
* **The WhatsApp button keeps its corner; the hero's call to action leaves its lane** (0.2).
  * The problem: at 390 × 844 the local home's first screen put the full-width hero CTA under the
    floating button (2352 px² overlap; 2912 px² at 375 × 812).
  * The fix: below 640 px, where the shell shows the button (`data-fab`), `.cw-hero-cta` is 4 rem
    narrower than the content box, so it ends before the button's 56 px + 1 rem lane. The button
    never moves.
  * Proof: a geometry e2e puts the CTA on the button's line at 390, 375 and 360. No baseline
    changed: on `home-cms-390` the narrower button stays within the 1 % pixel tolerance.
* **BC-19 and BC-20 are fixed in the backend** (0.3, `d75b0f7`). Recorded in D42 (resolver PAGE and
  301, admin-UI proof) and D39 (the reader's own selection stays as a defence).
* **No enquiry field depends on a form key** (0.4).
  * The problem: `COMMERCIAL_FORMS` / `QUANTITY_FORMS` named `bulk-order`, `contract-work` and
    `become-a-partner`. These are keys the admin types on navigation items, categories and CTA
    blocks, i.e. business data (RULES §3.1), and no API says which fields a form wants.
  * The fix: every form now offers company, quantity and budget (all optional, as the API accepts
    them on every form) in a "Buying for a business?" disclosure. An error in one of them opens
    it and only the shopper closes it (a controlled `open` folded it away mid-typing once the
    error was fixed). DESIGN_LANGUAGE §5.17 is amended to match.
  * Amounts: putting the budget on every form spread a silent failure. A non-number ("50k") made
    `toPaise` throw inside validation (submit did nothing), and a budget the API refuses was
    reported on `budgetPaise`, a field nobody sees. Now "50,000" reads as 50000, a non-number fails
    the schema's own check, budget errors show (and clear) on the rupees field, and quantity and
    budget have plain messages. A dom test proves each of the three (it fails without any one).
  * No baseline changed: the inline form only appears on `/enquiry/{key}` pages, which have none
    (SERVICE pages open the dialog).
* **The CMS home has an HTML budget guard** (0.5). In the `cms` project, the fake CMS home's served
  HTML at the default gzip level must stay within 60 KB for the desktop and the phone user agent,
  like the product page's guard (D30, D37).

## D47 — Search: one search, one log row (Prompt 08, 2026-12-03)

* **Facts (backend `d75b0f7`).** Every `GET /search` writes one `SearchQueryLog` row and never
  de-duplicates (`storefront.facade.ts:231-243`); its products are `listProducts`, the same answer
  as `GET /catalog/products?q=`, which writes no row; suggest writes none. There is no
  popular-search, keyword-redirect or did-you-mean endpoint. A query under
  `SEARCH_MIN_QUERY_LENGTH` is a 422 `SEARCH_QUERY_TOO_SHORT` with `details.min`. The backend's
  `robots.txt` does not disallow `/search`.
* **One search, one row** (lead decision 7). Page 1 of each state (a new query, filter or sort)
  calls `GET /search`, uncached. "Show more" (`page` ≥ 2) reads `/catalog/products?q=` through the
  listing reader (60 s, `catalog`/`listing` tags). Nothing prefetches a `/search` URL (every link
  is `prefetch={false}`); the server sends no `sessionId`; there is no click beacon
  (`POST /search/click`): the backend already records the query. A filter or sort change is a new
  search in the admin's insights, because the backend records the filters with each row.
  *Open question for the lead:* click-through analytics later?
* **`q` belongs to `/search` only** (`parseListingParams(input, { search: true })`). Other listings
  drop a stray `?q=`, so it is never a filter or a cache key there. Canonical URLs put `q` first,
  then the listing's sorted keys; every reset keeps it.
* **What only `/search` returns stays on screen.** "Also showing results for" is `expandedTerms`
  minus the query's own words and adjacent-word joins (the API's number joins). Chips list the
  matched categories, collections and brands; a brand opens `/products?brandIds=`. `KeepWhileQuery`
  keeps both while "Show more" renders later pages; a fresh `?page=N` load shows neither.
* **Nothing invented** (lead decisions 3, 4, 8): no redirect, did-you-mean or popular searches,
  because the API has none. Zero results get the spelling hint, the root categories, the MAIN
  menu's lead form, WhatsApp and phone. The starting page has the field and the root categories.
* **Text-only suggestions** (lead decision 5): `imageUrl` is the original upload
  (`storage.url` of the primary media path), not a rendition (D5). **BC-21**: put a rendition, or
  the media shape, in `SuggestionDto`. Fixed in the backend on 2026-12-03 (`2c9ff81`): `imageUrl`
  is now the primary image's THUMB rendition (160 px), null without an image, shape unchanged.
  Product suggestions show it since Prompt 09's fix-up 0.1 (D48).
* **Budget.** The header search is lazy twice. `HeaderBehaviour` imports `search-trigger.tsx`
  after hydration, so it is in no page's initial JavaScript; the panel (`search-dialog.tsx` plus
  Radix) loads on the link's first hover, focus or touch. Room under the product page's 150 KB cap
  came from two places:
  * the toast region mounts with the first toast (nothing shows one before Prompts 09/10);
  * the recent-search helpers live outside `preferences.ts`, because Turbopack ships a shared
    module with every export that any client code uses.

  Fake build: PDP 149.5 KB (150.3 with an eager trigger), `/` 146.6, `/search` 145.4. Real stack:
  `/search?q=sofa` 52.6 KB HTML gzip on desktop, 40.3 on a phone; LCP 568 ms and CLS 0 at 390.

## D48 — The header search panel (Prompt 08, 2026-12-03)

* **Trigger**: the header's search link (`/search` without JavaScript). JavaScript adds
  `aria-haspopup="dialog"`; a plain click opens the panel; a modified click opens `/search` as a
  link does.
* **Panel**: a Radix dialog in a React root of its own (the router is passed in). Full screen
  below 640 px, a panel from the top above it. Focus is trapped and returns to the link. Escape
  closes the list, then the panel. A history entry lets the back button close it; leaving from the
  panel replaces that entry, so back returns to the page before the search.
* **Combobox** (APG, list autocomplete):
  * the field has `role="combobox"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`;
  * the listbox holds one labelled `group` per type, in the API's order (popular searches first);
  * arrows wrap; Enter opens the active option, else searches the text; a polite count is read;
  * from 2 characters, after a 200 ms pause, with an `AbortController` per request; a failure shows
    nothing; at most 8 suggestions.
* **Targets**: PRODUCT `/products/{slug}`, CATEGORY `/{slug}`, COLLECTION `/collections/{slug}`,
  BRAND `/products?brandIds={id}`, PAGE `/{slug}` (`home` → `/`), HELP_ARTICLE
  `/help/articles/{slug}`, QUERY `/search?q=`.
* **Thumbnails** (Prompt 09 fix-up 0.1, after BC-21): a PRODUCT suggestion shows the API's
  `imageUrl` (the THUMB rendition, used as sent; only http(s) URLs are kept) in a fixed 40 px box
  (`width`/`height` set, `object-fit: cover`, lazy, `alt=""` because the label names the product),
  so nothing moves when it loads. A product without an image, and every other type, stays text
  only. The code lives in the lazy panel only (the product page's guard is unchanged); the CSP's
  `img-src` already lists the media origins. Only the two open-list baselines changed.
* **Recent searches**: `cw:recent-searches` in localStorage (`recent-searches.ts`): 5, most recent
  first, once whatever the case, shown in the empty field, cleared by the shopper, never sent.
  Recorded on submit, on choosing a popular query, and by the results page itself.
* **Admin → storefront (B9)**: through the admin UI and restored; `probe:local` identical; the
  admin snapshot identical apart from price-computation metadata.
  * Rename a product: found by the new word in 0.6 s (search and suggest); restored in 0.6 s.
  * Trash a product: gone from results and suggestions in 0.1–0.2 s. Restore returns a product as
    DRAFT, and "Publish now" refused it (422 `PRODUCT_NOT_PUBLISHABLE`: "Some specifications do
    not belong to the primary category", seed data). Its status was set back to ACTIVE in the local
    database, and its search entry refreshed by renaming it and back in the admin UI (0.3 s).
    **BC-22**: seed products fail the publish gate, so a restored or unpublished seed product
    cannot be published again from the admin.
    *Fixed in the backend on 2026-12-03* (`fc67b3e`, `npm run catalog:backfill-category-attributes`
    applied to the local database: seed products blocked by `INVALID_CATEGORY_ATTRIBUTES` went
    66 → 0). Re-proved through the admin UI alone (Prompt 09 fix-up 0.2, D49), timed on the
    storefront: "Move to trash…" → the product page 404 in 1.2 s, gone from results in 1.3 s and
    from suggestions in 1.4 s; "Restore" → DRAFT (still 404); "Publish now" → 200 with no blocker →
    the product page 200 in 0.8 s, back in results in 0.9 s and in suggestions in 1.0 s;
    `probe:local` identical. **Not restorable**: "Publish now" stamps `publishedAt` with the
    current time (2026-03-15 → 2026-12-03), so the piece is now the newest arrival, and no admin
    screen sets a publish date back (**BC-23**). The proof stopped there (D49).
    * **BC-23** (backend gap, not a storefront change). WHY: a trashed or unpublished product
      cannot be put back as it was: Restore leaves it DRAFT (`product.repository.ts:360-366`), and
      "Publish now", the only way back from the admin, sets `publishedAt` to now
      (`product.admin.service.ts:900-912`), so the piece jumps to the top of new arrivals and the
      "Newest" sort. `activate()` keeps an earlier `publishedAt` (`:925-959`), but no admin screen
      calls it. ENDPOINT: `POST /admin/catalog/products/{id}/publish` (or `…/restore`). RESPONSE
      CHANGE: none; behaviour only: publishing a product that was published before keeps its
      `publishedAt` unless the admin asks for a new date, or Restore offers "restore as it was".
      BACKWARD COMPATIBILITY: first publishes unchanged. TESTS: restore + publish keeps the date;
      unpublish + publish keeps it too (unpublish now clears `publishedAt`, `:962-970`, D36); an
      explicit new date still applies.
      * *Fixed in the backend on 2026-12-04* (`b358026`): "Publish now" keeps a past
        `publishedAt`, and unpublish keeps a past date (DRAFT alone hides the product; a future,
        scheduled date is still cleared); `lastPublishedAt` records each publish. Re-proved
        through the admin UI alone (Prompt 10 fix-up 0.4, `.artifacts/b10/bc23.mjs`) on Chai
        Balcony Table in a guest cart: Unpublish → the cart reports UNAVAILABLE in 0.1 s and
        `/cart` says "No longer available"; "Publish now" → fine again in 0.1 s; `publishedAt`
        identical before and after, the API's new-arrivals order identical (13 slugs), only
        `lastPublishedAt`, `version` and `updatedAt` changed; `probe:local` identical.
        **Local drift, left as it is (D49, no SQL):** this product's seed date (2026-03-15) was
        re-stamped by Prompt 09's proofs before the fix (BC-22 proof, then the two B9 runs; now
        2026-12-03T18:43:58Z), so locally it stays the newest arrival.
  * Synonyms "quokka → jhula": in effect in 0.1 s; the storefront showed "Also showing results
    for jhula, swing, hanging chair, hammock chair" (the API chains synonyms); deleted at once.
  * Each storefront search in proofs, e2e:real, e2e:dev and `verify-production.sh` writes a real
    query-log row: the local admin's Search insights show them.

## D49 — Data changes only through the admin UI or the API (Prompt 09 fix-up 0.3, 2026-12-03)

* **Context.** Prompt 08's trash proof (D48) could not be restored from the admin: "Restore"
  returns a product as DRAFT and "Publish now" refused the seed product (BC-22). Its status was
  set back to ACTIVE with a direct `UPDATE` in the local database. That bypassed every rule the
  backend applies on a write (validation, events, cache expiry, the search index), so the proof
  no longer showed what an admin can actually do. It was a one-time exception.
* **Decision (binding, RULES §11).** Proofs and tests never write to a database directly: no
  SQL, no database client, no `docker exec … mysql`. Every change and every restore goes through
  the admin UI (or, in tests, the public API). If the admin UI cannot restore a state, **stop**,
  restore what the UI can, and report the rest as a backend gap with its evidence.
* **Enforced** for committed code by gate **G-H** (`scripts/gates/g-h-no-database-writes.mjs`,
  in `npm run gates`): SQL writes, database clients, `docker exec` and the local MySQL port fail
  the gate in tests, scripts and source. Proved red with a probe file and green without it.
* **Consequence.** BC-22's fix (backend `fc67b3e`) is re-proved through the admin UI alone
  (D48); Prompt 09's proofs and e2e:real carts are created and removed through the admin UI and
  the API only.

## D50 — Personal pages render per request with the shopper's own API session (Prompt 09)

* **Context.** D2/D3 rendered personal pages in the browser and kept every server fetch
  anonymous. Prompt 09's lead decisions 1 and 6 need `/cart` to read fully without JavaScript and
  its actions to work as plain forms (PRG): the server has to read and change the cart as the
  shopper. This entry reopens D2/D3 for `/cart`, `/wishlist` and their form handlers only.
* **Decision.** One personal client, `src/lib/api/personal.ts` (server only):
  * forwards only the API's own session cookies, `cw_cart`, `cw_cus_at` and `cw_cus_csrf`
    (never `cw_cus_rt`: the server never refreshes a session, D6), and only to `opt` cart and
    wishlist endpoints;
  * `cache: 'no-store'`, never inside `'use cache'`, no shared tag (personal data is never
    cached, lead decision 1); pages read it per request (`cookies()`), are `noindex`, and every
    link to them is `prefetch={false}`;
  * echoes `cw_cus_csrf` as `X-CSRF-Token` on writes when a customer cookie is there (the API's
    rule, backend `csrf.service.ts:43-66`); guests send none;
  * passes the incoming `X-Forwarded-For` on, so behind a trusted proxy (`TRUST_PROXY`) the API's
    per-IP limits key on the shopper, not on the storefront; it sends no internal token (a
    shopper's calls are limited like the browser's);
  * returns the API's `Set-Cookie` headers, which the form handlers relay verbatim.
  Every other server read stays anonymous (D3 unchanged).
* **The no-JavaScript forms**: `POST /_cw/cart/{action}` and `POST /_cw/wishlist/{action}`
  (storefront handlers live under `/_cw`, D4). Same-origin only (`Sec-Fetch-Site`, else
  `Origin` against `Host`), so a cross-site page can never act with the shopper's cookies (the
  API's own CSRF check covers customers only). Fields are checked against the shared schemas'
  rules before any call; the answer is a 303 to the page with one code from a closed set
  (`?done=…` / `?problem=…`), shown in a status region. The proxy lets these two paths through in
  production, like `/_cw/revalidate`.
* **No call without a session.** A visitor with no API cookie gets the empty cart and the empty
  wishlist without an API call: `GET /wishlists` would mint a guest cookie and create a list
  (backend `cart.controller.ts:207-209`).
* **Enforced** by gate G-D: only `personal.ts` reads request cookies or sends a Cookie header,
  and no module that uses it (or `src/lib/data/cart.ts`) is cached. Proved red with a probe.
* **Consequence.** Prompt 10 extends the client to `cus` endpoints and decides what the server
  does with an expired access cookie (the silent-guest trap: the server must not refresh).
  *Done in Prompt 10: D54 (the session, the trap), D55 (the sign-in and account forms).*

## D51 — Cart concurrency without a working `version` (Prompt 09, BC-24)

* **Facts (backend `fc67b3e`).** `CartDto.version` is read from the row, but nothing increments
  it (`cart.repository.ts:52-63`, `updateVersioned`, has no caller): it stays 0 through every
  write. No cart write schema has a `version` (`shared/src/schemas/cart.ts:36-93`), and
  `validate` parses with zod's default strip (`validate.ts:19-35`), so a `version` in a body is
  silently dropped (checked: `PATCH` with `version: 999` answers 200). The only 409
  `CART_CONFLICT` comes from a lost race: a quantity change is a compare-and-set on the quantity
  the request read (`cart.service.ts:186-195`; four parallel PATCHes produced one), or two first
  writes creating the cart (`:86`).
* **Decision.** Lead decision 4 asked every mutation to send `version`. Sending it would be a
  field the API does not declare (RULES §3.2 wins over a prompt), and it would protect nothing.
  So no write sends `version`; the 409s the API does produce are handled as decided: the island
  reads `GET /cart`, describes what changed (pieces added or removed, quantities, prices) in the
  polite live region, and shows the cart as it is; the no-JavaScript form answers
  `?problem=conflict` and the page shows the fresh cart. A control is busy while its request is
  in flight, so a second press never sends a second write; "Add to cart" keeps one
  Idempotency-Key per click (D35).
* **BC-24** (backend gap). WHY: two tabs (or a stale page) can overwrite each other's cart
  changes, except a same-line quantity race. ENDPOINT: every cart write (`PATCH`/`DELETE
  /cart/items/{lineId}`, `…/save-for-later`, `…/move-to-cart`, `…/move-to-wishlist`,
  `PUT /cart/pincode`, `POST`/`DELETE /cart/coupon`, `DELETE /cart`, `POST /cart/validate`).
  RESPONSE CHANGE: `version` increments on every write; an optional `version` in the body (or
  `If-Match`) is compared, and a mismatch answers 409 `CART_CONFLICT` with the current cart.
  BACKWARD COMPATIBILITY: optional; a client that sends none behaves as today. TESTS: two writes
  with the same `version` → the second is 409; a write without one still works; every write kind
  increments it. The storefront then adds the field in one place (`src/lib/cart/actions.ts`).
  * *Fixed in the backend on 2026-12-04* (`bf82c0b`). Every change moves `Cart.version`
    (`cart.repository.ts` recount, pincode, coupon, reorder, autoFix's dropped coupon); reads never
    do; a new or absent cart is 0. Every cart write except add and validate takes an optional
    `If-Match` (`cart.controller.ts:57-72`: `N`, `"N"` or `W/"N"`): any other version answers 409
    `CART_CONFLICT` with `details.currentVersion`, a malformed header 422. Probed on the local
    API (Prompt 10 fix-up 0.2): reads leave the version alone, a stale `If-Match` is refused
    with the current version, no header still works.
  * **Now (Prompt 10 fix-up 0.2).** `CartView.version` is the version the page rendered. Every
    cart write except "Fix my cart" names it: the island and the mini cart send `If-Match` with
    the version they hold; every no-JavaScript form carries it as a hidden `version` field that
    the handler turns into `If-Match` (`planCartAction`, `src/lib/cart/actions.ts`). A refused
    write is the 409 path above (read again, say what changed; or `?problem=conflict`). The fake
    API keeps a real version and the same rule. Proved with two tabs on one guest cookie: tab A
    raises a quantity, tab B's stale Remove is refused and the line survives — on the fake API
    (with and without JavaScript, `e2e/cart.spec.ts`) and on the local stack
    (`e2e-real/cart.spec.ts`: the version moved, B's remove left it and the line unchanged).

## D52 — The shopper's lazy wiring: badges, hearts and recently viewed (Prompt 09)

* **Context.** Lead decisions 5, 7 and 8 add header badges, a wishlist heart on every card and on
  the product page, and recently viewed, while the product page sits at 149.6 KB of its 150 KB
  cap: none of it may grow a page's initial JavaScript.
* **Decision.**
  * Server HTML only. The header's cart and wishlist links carry an empty, absolutely placed count
    (`.cw-count`, hidden); every card and the buy box carry a heart `button` (`aria-pressed`, name
    "Save {name}"), hidden without JavaScript (`html.js`) and absolutely placed on cards. Nothing
    reserves space and nothing moves.
  * After hydration `HeaderBehaviour` imports `header-wiring` (the search trigger's chunk, D48),
    which attaches `shell/shopper.tsx`. Counts are read only when a hint says this browser has a
    cart (`cw:cart`) or a list (`cw:wishlist`): a fresh visitor makes no cart or wishlist call
    (measured: none on a listing; a returning visitor makes `GET /cart/summary` and
    `GET /wishlists`). Hearts work by document click delegation; a guest's first save calls
    `GET /wishlists` (which creates the guest list, fact 16) and then adds. The header's cart link
    opens the mini cart in a React root of its own; a modified click still opens `/cart`.
  * **The wiring never touches markup React may still be hydrating** (streamed segments). Hearts
    are painted outside React, so the heart carries `suppressHydrationWarning` (React leaves the
    painted attribute alone). The recently viewed rail is drawn in a node of the wiring's own at
    the end of `<main>` (hydrated with the header before the wiring runs), never in the page's
    markup; the product page only names its piece (`[data-recently-viewed]`, hidden). Found by
    `e2e:dev`: un-hiding a slot in the page caused a hydration mismatch.
  * Routes left by a client navigation stay in the document, hidden by React's `<Activity>` with
    an inline `display: none` (kept for back and forward). Only the shown page's marker counts,
    and `<main>`'s inline styles are watched, because showing a kept route again adds no node.
  * Recently viewed: up to 12 slugs in `cw:recently-viewed`; the rail is drawn with one
    `POST /catalog/products/batch` when its empty, zero-height node comes within 600 px of the
    viewport; pieces the API no longer returns are left out; nothing is drawn without one.
  * The visual baselines recorded before the hearts hide them (`e2e/support/hide-hearts.css`
    through Playwright's `stylePath`), so they stay unchanged and keep guarding the rest of each
    page; the cart and wishlist baselines show them.
* **Measured.** Product page 149.6 KB JS (cap 150, unchanged), `/` 146.6 KB; CLS 0 at 390 on
  every new page; the 1440 CLS (0.0033) is the header's priority+ re-fit on every page (D25).

## D53 — The cart and the wishlist pages (Prompt 09)

* **`/cart`** (B1, D50): one client island fed the server's view; every action is a form (PRG
  without JavaScript, in place with it; the runtime downloads on the first action; one action at
  a time). Money only from `breakdown`: subtotal, discount (with the code), delivery or "Free",
  GST when not included, rounding, total, savings and "Includes ₹x GST" — each only when the
  breakdown has it. Issues and price changes are said in our words (`src/lib/cart/words.ts`),
  never the API's (stock numbers, D35); "Fix my cart" is `POST /cart/validate?autoFix=true`.
  * **No Checkout until Prompt 11** (`CHECKOUT_PAGE_LIVE = false`; RULES §3.3, no dead
    control): "Ready to order? Talk to us" with the shop's WhatsApp and phone from settings.
  * `CART_PROMO` banners last (cached like the footer's, `cms` tag); the empty cart says so once,
    offers "Shop all furniture" and the new arrivals.
* **`/wishlist`** (B5): read per request; each list as product cards in the product grid's
  subgrid rows (a card needs its parent's rows), with the price-drop note, Move to cart and
  Remove; Share (the absolute link, Copy with JavaScript) and Stop sharing; hearts are hidden on
  the shopper's own list (Remove is there). **The shared view** (B6) `/wishlist/shared/{token}`
  is read per request (`connection()`: a revoked link stops at once), read-only, and the proxy
  answers 404 for an unknown or revoked token.
* **Private and never indexed.** `/cart`, `/wishlist` and the shared view are
  `noindex, nofollow`; the personal pages answer `private, no-cache, no-store`;
  `verify-production.sh` checks both and that a visit sets no cookie (DEPLOY step 8).
* **Keyboard.** An action that takes its own control away (a removed line, save for later, move
  to the wishlist or back, the coupon field giving way, Fix my cart, Share, Stop sharing) moves
  focus to its result notice (`tabIndex=-1`), never to `<body>`; a stepper at its bound hands
  focus to its other button; on `/wishlist` this waits for the refreshed lists (`useTransition`
  around `router.refresh`). The notice is not a live region: `announce()` already speaks every
  result. The mini cart opened from the header updates in place (only a fresh opening starts a
  fresh drawer), so a change keeps the keyboard where it was and closing returns it to the link.
* **BC-25** (backend gap, minor). WHY: after an admin deletes a coupon a cart uses, "Fix my
  cart" drops it, but the response lists only line removals and clamps in `fixes`, so a client
  reading `fixes` says nothing changed (found by the B9 proof). ENDPOINT:
  `POST /cart/validate?autoFix=true` (`cartValidation.service.ts:250-270`). RESPONSE CHANGE: a
  `fixes` entry for the dropped coupon (`{ action: 'COUPON_DROPPED', code }`). BACKWARD
  COMPATIBILITY: additive. TESTS: a cart with an invalid coupon, autoFix → `fixes` names it. Until
  then the storefront counts a reported `COUPON_INVALID` as fixed (`src/lib/cart/actions.ts`).
  * *Fixed in the backend on 2026-12-04* (`bf82c0b`), differently from the ask:
    `CartValidationDto.droppedCoupon` (additive) is the code autoFix took off, else null
    (`cartValidation.service.ts:264-271`). **Now (Prompt 10 fix-up 0.3)** "Fix my cart" says it
    fixed something when `fixes` lists a line or `droppedCoupon` names a code; the
    `COUPON_INVALID` workaround is gone. The fake API's `validate` answers `droppedCoupon`, and
    a test can retire a coupon as if the admin deleted it (`retireCoupon`); e2e: apply, retire,
    Fix my cart → "We updated your cart so it can be ordered." and the cart has no coupon.
* **Measured**: `/cart` 149.2 KB JS (`/` + 2.6 KB, cap + 12; the production-build budget test);
  on the real stack 32.6 KB HTML gzip with 3 lines, LCP 1.22 s and CLS 0 at 390 × 844 (4× CPU,
  150 ms RTT).
  Admin → cart (B9, admin UI only, all restored, `probe:local` identical): a variant's price
  0.09 s, its stock to 0 0.13 s, a new coupon applied 0.30 s and its deletion 0.09 s, unpublish
  0.12 s and publish 0.08 s (BC-23: publishing re-stamps the date). Since BC-23's fix (backend
  `b358026`) the unpublish → Publish now row restores fully: re-run in Prompt 10 fix-up 0.4
  (0.07 s and 0.06 s; `publishedAt` and the new-arrivals order unchanged, D48).

## D54 — The customer session: who is asking, the silent-guest trap, one refresh at a time (Prompt 10)

* **Context.** Lead decisions 1, 4 and 5 of Prompt 10, within D6 (the server never refreshes a
  session and never forwards `cw_cus_rt`). Facts at backend `bf82c0b`: the API's optional auth
  turns any bad token into a guest without saying so (`optionalAuth.ts:17-18`), so a cart or
  wishlist read can never reveal an expired session; refresh rotates the token with **no grace
  window**, so two refreshes with one token are reuse, which revokes the whole family and clears
  the cookies (`token.service.ts:179-248`); customer routes re-check the account on every request
  (`authenticate.ts:59-90`).
* **Decision.**
  * **Who is asking** (`resolveCustomer`, `src/lib/account/session.ts`, never cached). No access
    cookie: a guest, or "refresh" when the refresh cookie is present (the personal client notes
    that it is there and never forwards it). An access cookie: `GET /auth/me` → the customer;
    `ACCOUNT_DISABLED` / `ACCOUNT_LOCKED` → blocked (the login page with its reason); another 401
    → "refresh" (a guest without a refresh cookie); anything else → "failed" (a calm "we couldn't
    load this" with a retry, never a guest page).
  * **The trap** (decision 4). A personal page (`/account/*`, `/cart`, `/wishlist`) in "refresh"
    renders "Signing you in…" (noindex, no-store). Its script calls
    `ensureSession({ since: performance.timeOrigin })` and `location.replace`s the same URL with
    `signed=1`; a page that is still trapped with `signed=1` stops there, so it can never reload
    in a loop. Without JavaScript it says "Please sign in again" with the login and `next`.
  * **Before the page renders** (`src/proxy.ts`, step 5). `/account/*` (not the sign-in pages)
    without any customer cookie is a real 307 to `/account/login?next=…` with `Cache-Control:
    private, no-store`. The proxy asks only whether a cookie is present
    (`src/lib/account/cookies.ts`); only the personal client reads a value. Needed because a
    page streams, so its own `redirect()` keeps status 200 (D21); the page-level redirect stays
    for what the proxy cannot see (an expired or blocked session).
  * **The browser session** (`src/lib/session/browser-session.ts`). Loaded only when the readable
    CSRF cookie says a customer is signed in, so guests never download it. `ensureSession()` runs
    before every non-public browser call (`browserRequest`) and before every account form the
    island sends. It is single-flight: one promise per tab, and `navigator.locks`
    (`cw-customer-refresh`) across tabs. Inside the lock a tab skips the refresh when another tab
    refreshed after it started, or (without `since`) when the access cookie still has 60 s left.
  * **The session hint**: `cw:session` = `<expiresAt>:<refreshedAt>` in localStorage
    (`shopper-hints.ts`, RULES §8). Two times only: no token, no identity.
  * **Only a 401 ends a session in the browser.** A refused refresh (reuse, expired, revoked,
    disabled) clears the hints and goes to the login with its reason: "For your safety we signed
    you out on this device" for `TOKEN_REUSE`. A 403 (CSRF, or the dev stack's CORS) or a network
    error never signs anyone out.
* **Evidence.**
  * Fake API (its refresh takes 150 ms, so tabs that do not wait for each other overlap): the trap
    with and without JavaScript (`cw_cus_at` deleted on `/account`, `/cart`, `/wishlist`); two
    tabs refreshing at once stay signed in; a replayed refresh token → signed out, told why, hints
    cleared.
  * Local stack (e2e:real): the trap on `/account/orders`.
  * Unit tests: `src/lib/account/account.test.ts`, `src/lib/session/browser-session.dom.test.ts`,
    `src/proxy.test.ts`.
* **Consequence.** Prompt 11's browser calls go through `browserRequest`, so they get
  `ensureSession` for free; a checkout page rendered on the server uses `accountState` /
  `resolveCustomer`.

## D55 — Sign-in and account forms: PRG handlers, closed codes, the explicit merge (Prompt 10, BC-26)

* **Context.** Lead decisions 3, 6 and 7. Every sign-in and account form must work without
  JavaScript, never put a password in a URL, never confirm that an account exists, and tell the
  shopper what happened to the guest cart. Fact 5: login, register and OTP verify merge a guest
  cart they are sent, but **discard the report** (`customer-auth.service.ts:79-102`).
* **Decision.**
  * **Handlers**: `POST /_cw/auth/{login|register|logout|forgot|reset|otp-request|otp-verify}`
    and `POST /_cw/account/{profile|password|address-create|-update|-delete|-default}`
    (`src/lib/account/forms.ts`). They are same-origin only (as D50), take an 8 KB form body, and
    check fields against the shared schemas' rules before any call. They call the API through the
    personal client, relay its `Set-Cookie` unchanged, and answer a 303 to the page with closed
    codes (`done`, `problem`, `field`, `max`; never text from the address, `resultOf`). With
    JavaScript the island asks for JSON and shows the same words in place, so nothing typed is
    lost; the server sends the words (`message`), so the island carries no word table.
  * **The same answer for any account**: one sentence for every failed login; forgot-password
    always answers "sent" (only a rate limit or an outage is said); an existing email at register
    is the API's `CONFLICT` in our words. Passwords are read from the body, sent to the API, and
    written nowhere else. The reset page carries the emailed token in its URL, so it is
    `referrer: no-referrer`.
  * **The merge**: sign-in calls login or register **without** `cw_cart` (`anonymousSession`).
    Then, with the guest cookie and the cookies just issued (`sessionAfter`), it calls
    `POST /cart/merge` and turns the report into closed codes (`mergeCodes`): `added`, `lowered`,
    `skipped`, `coupon-kept`, `coupon-dropped`, `saved`. A personal destination gets
    `?welcome=<codes>` (`new.` for a registration). The page says it once in words, never a stock
    number; `PageNotice` then takes the codes out of the address and calls
    `expectShopperData()`, so the badges count the customer's own cart and lists. A merge that
    fails leaves the shopper signed in and the guest cart on its cookie.
* **Evidence.**
  * Fake API: every handler with and without JavaScript; a failed sign-in's address never holds
    the password; the merge notice (pieces added, quantities lowered, saved pieces moved), once,
    and the badges.
  * Local stack (e2e:real): a guest cart merged through the API's explicit merge, said once on
    `/cart`, `cw_cart` cleared, the API's cart holding the product.
  * Unit tests: `src/lib/account/forms.test.ts`, `account.test.ts`.
* **BC-26** (backend gap). WHY: the sign-in answer drops what the merge did, so a client must
  sign in without the guest cookie and merge again to be able to tell the shopper. That is two
  calls, and a window in which the guest cart is neither merged nor shown. ENDPOINT:
  `POST /auth/login`, `/auth/register`, `/auth/otp/verify` (`customer-auth.service.ts:79-102`).
  RESPONSE CHANGE: `mergeReport: CartMergeReportDto | null` beside `{customer, tokens}` (null when
  no guest cart was sent). BACKWARD COMPATIBILITY: additive. TESTS: sign in with a guest cookie
  whose cart has a line → the report says `added: 1` and the cookie is cleared; without one →
  `null`. The storefront would then drop its second call (`signIn` in `forms.ts`).

## D56 — Sign-out (Prompt 10)

* **Decision** (lead decision 8). Sign-out is a POST form everywhere it appears (the account
  sidebar, the phone account menu), so it works without JavaScript.
  * With JavaScript it signs out from the browser (`signOut`, `POST /api/v1/auth/logout` without
    `ensureSession`). The refresh cookie travels with that call, so the API ends this device's
    whole session family.
  * Without JavaScript the handler `POST /_cw/auth/logout` signs out with the access cookie's
    session. The server holds no refresh cookie (D6), and the API revokes that session's family
    (fact 12).
  * Either way the API clears every customer cookie and the shopper lands on `/`. With
    JavaScript the browser also clears `cw:cart`, `cw:wishlist` and `cw:session`, and the badges
    with them (without JavaScript there are none); recently viewed stays.
  * "Sign out everywhere else" is not built: the API has no customer sessions route (BC-27).
    Changing the password signs every other device out (fact 14), and the security page says so.
* **Evidence.** e2e on the fake API with and without JavaScript (session ended, badges cleared,
  recently viewed kept); e2e:real signs out and `GET /auth/me` answers 401.
* **BC-27** (backend gap). WHY: a customer cannot see where they are signed in, nor sign out a
  lost phone without changing the password (lead decisions 8 and 9). ENDPOINT:
  `GET /auth/sessions` and `DELETE /auth/sessions/{id}`, plus `POST /auth/sessions/revoke-others`
  (customer + CSRF), like the admin's (`admin.routes.ts:363-386`). RESPONSE CHANGE: a list of
  `{id, deviceLabel, createdAt, lastUsedAt, current}`. BACKWARD COMPATIBILITY: new routes.
  TESTS: two sign-ins → two sessions, `current` on one; revoke-others → the other's refresh is
  401 `TOKEN_INVALID`. The security page would then add the list and the button.

## D57 — The account pages (Prompt 10)

* **Pages** (decisions 1 and 9): `/account/login`, `/register`, `/forgot-password`,
  `/reset-password`, `/otp`, and the account at `/account`, `/profile`, `/addresses` (`/new`,
  `/{id}`), `/security`, `/orders` and `/orders/{number…}`. They are read per request and never
  cached (`private, no-cache, no-store`), `noindex, nofollow`, and every link to them is
  `prefetch={false}`. The sign-in pages never redirect, so there is no loop.
  * Forms follow DESIGN_LANGUAGE §5.12: one column, labels above, help below, the API's password
    rule said before submit, the password show/hide button inside the field (`aria-pressed`, only
    with JavaScript), and a problem in one message above the form with its field marked and
    focused.
  * The account has a sidebar from 1024 px; on phones the home is the menu and every subpage
    links back.
* **Capabilities** (RULES §3.5). The forgot and reset pages show the form only when `/version`
  reports a mail driver other than `log`, else how to reach the shop (from settings). `/account/otp`
  exists only when the OTP driver is not `log`: otherwise the proxy answers a real 404 (the
  capability is checked there, because the page streams, D21), and the login offers no code
  sign-in.
* **Addresses** (fact 18): default delivery and billing badges; edit, make default and remove
  are text actions; the pincode fills the city and state through the public lookup (loaded only
  when typed); the API's limit is said with its own number (`details.max`).
* **Orders**: statuses in our words. The list goes a page at a time (`?page=`, Newer and Older
  orders as plain links, from the API's `PaginationMeta`); the first version read only page 1,
  so a 21st order was out of reach, fixed before release. An order's number is one segment:
  `/account/orders/CW%2F2026-27%2F000123`, and the plain-slash form is accepted too. Its money
  comes only from the API: the rows add up to its total; GST is a row only when it was added on
  top, otherwise "Includes ₹x GST" under the total.
  * An unknown order shows the branded not-found with status 200: the page streams (D21) and the
    proxy cannot know a customer's orders. It is noindex and never cached.
* **The lead's rulings on Prompt 10's deviations** (Prompt 11 fix-up 0.2):
  * (a) A personal page that streams (the account, checkout) may answer an unknown order with the
    branded not-found and status 200, `noindex`, `private, no-store`; public pages keep real 404s.
  * (b) The two re-recorded mini-cart baselines (`733dcdf`) are accepted.
* **The account link** in the header goes to `/account` (`prefetch={false}`), which sends a
  guest to the login (D54).
* **Measured** (final build).
  * JS: every account page loads no more than `/` (cap `/` + 10 KB): `/account/login` 145.5 KB,
    `/account` 144.7 KB, `/account/addresses/new` 146.0 KB, `/` 146.6 KB; `/cart` 150.2 KB
    (`/` + 3.6). The account's client islands use `clsx`, not tailwind-merge (D20): before that
    fix the full e2e caught `/cart` at `/` + 12.3 KB and the account pages carried 8.6 KB more.
  * HTML: 15–19 KB gzip on the fake API, 30–34 KB on the real stack (cap 40).
  * On the real stack at 390 × 844 (4× CPU, 150 ms RTT, median of three cold runs):
    `/account/login` LCP 2.26 s (2.01 s in an earlier run of the same build), CLS 0; `/account`
    LCP 1.33 s, CLS 0. At 1440 LCP is under 0.2 s; CLS 0.0007–0.0018 is the header's priority+
    re-fit on every page (D25).
  * The product page guard is unchanged (149.6 KB).
* **AG-1** (admin gap). WHY: staff cannot find, block or unblock a customer (fact 24), so a
  blocked account can only be made in the database, and the block proof (Prompt 10 B5) had to
  use the seed's blocked customer through the API. ENDPOINT (admin API and UI): `GET
  /admin/customers` (search by email or phone), `GET /admin/customers/{id}`, and
  `POST /admin/customers/{id}/status {status: ACTIVE|BLOCKED, reason}`, which revokes the
  customer's sessions when blocking; a "Customers" screen with a Block / Unblock action. RESPONSE
  CHANGE: new routes. BACKWARD COMPATIBILITY: additive. TESTS: block → the customer's next call
  is 401 `ACCOUNT_DISABLED` and their sign-in says the account can't be used; unblock → sign-in
  works.
* **BC-28** (backend gap). WHY: with mail and OTP on `log` locally, a test cannot read a reset
  token or a one-time code without the database or the API's logs (D49), so reset and OTP are
  proved on the fake API only (decision 10). ENDPOINT: a development-only outbox,
  `GET /dev/outbox?to={email|phone}` → the last message's token or code, mounted only when
  `NODE_ENV` is not production and the driver is `log`. RESPONSE CHANGE: new route.
  BACKWARD COMPATIBILITY: absent in production. TESTS: forgot-password → the outbox holds a
  token that resets the password; in production the route is 404.
* **BC-29** (backend gap). WHY: tests that create customers through the API cannot remove them
  (decision 11); every e2e:real and e2e:dev run leaves an account behind (listed in
  `docs/PROGRESS.md`), and shoppers cannot close their own account. ENDPOINT:
  `DELETE /auth/me {password}` (customer + CSRF): anonymise or soft-delete the customer, revoke
  every session, clear the cookies. RESPONSE CHANGE: new route. BACKWARD COMPATIBILITY: additive.
  TESTS: delete → sign-in is 401 `INVALID_CREDENTIALS`; orders keep their frozen snapshot.

## D58 — Checkout: the pages, the handlers, the trap (Prompt 11)

* **Pages** (decision 1): `/checkout` (the details), `/checkout/{sessionId}` (review and place),
  `/checkout/{sessionId}/placed?order={number}` (the confirmation) and `/track-order`. Each is
  read per request (`instant = false`), `noindex`, `private, no-cache, no-store`, and every link to
  them is `prefetch={false}`. This supersedes PAGE_BLUEPRINTS §8's single page and
  `/checkout/confirmation`: each step has its own address so it works without JavaScript, and the
  session id in the address says which checkout (it and the order number are the only identifiers
  in any address).
* **Handlers** `POST /_cw/checkout/{details,place,accept}` (D55's way): same-origin only, closed
  codes, a 303 or JSON for the island, `Set-Cookie` relayed, `X-Forwarded-For` forwarded by the
  personal client.
* **Details always calls init**, never PATCH: init reuses the cart's ACTIVE session and only init
  checks serviceability (F9, BC-33). A customer's new address joins the book first, but only after
  the public `GET /shipping/serviceability/{pincode}` (the same `shippingService.serviceability`
  init calls) says the shop delivers there: an address init would refuse is never saved, and a
  refusal never strands the form's Idempotency-Key with a body the shopper then changes.
* **The forms** (decision 2): a guest gives an email and a mobile (both required; the mobile is
  the address's phone when that is left empty); a customer picks from the book (default first) or
  adds an address; billing is the delivery address unless unticked (a customer picks it from the
  book, a guest fills a second address named `billing-…`); the note travels with init (F8, BC-36).
  The billing fields, a customer's new address and the pincode help are CSS disclosures
  (`:has()`, and ActionForm's `data-problem`), so they work without JavaScript; hidden fields never
  carry `required` (the handler checks them).
* **Nothing to check out**: no cart cookie and no customer cookie is a real 307 to `/cart` (the
  proxy). An empty cart, or one with blocking issues, is said on the page and the browser goes to
  `/cart` (`?problem=checkout-issues`, D53's words and Fix my cart) through a 0-second
  `<meta http-equiv="refresh">` with a link. Why not `redirect()`: under Cache Components these
  pages resume a prerendered (empty) shell, and a `redirect()` thrown there sends Next's error
  document with a `NEXT_REDIRECT` digest only JavaScript follows (probed: 200, no `Location`, no
  refresh; the no-JavaScript e2e saw a blank error page). A blocked account goes to the login the
  same way.
* **The trap** (D54, decision 10) covers every checkout page and handler: with a refresh cookie
  and no access cookie the page renders "Signing you in…" before any API call (it reads the
  cookies first), and a handler answers `session-ended` without calling the API.
* **Init's own order** (verified): it validates the cart with the cart's own pincode before it
  looks at the address, so a pincode the shop does not serve, set earlier through the cart's
  delivery check, makes the cart "not ready" whatever address is given: checkout sends the shopper
  to `/cart`, where the delivery check takes another pincode (BC-33).

## D59 — Payment and the assisted-order panel (Prompt 11)

* **Cash on delivery only** (decision 3): a method is offered when the session lists it
  `isAvailable` and this storefront supports it (`SUPPORTED_PROVIDERS = {COD}`); RAZORPAY is never
  rendered (F6). The place body is exactly `{ paymentProvider: 'COD' }`.
* **The panel** (decision 5) replaces Place order, with words from facts: `codAvailable` false →
  "Cash on delivery isn't offered for this address" with Change address; COD unavailable while
  `codAvailable` is true → "above the cash-on-delivery limit"; place's `COD_LIMIT_EXCEEDED` and
  `COD_UNAVAILABLE` are authoritative (the limit's amount only from `details.maxPaise`);
  `NOT_SERVICEABLE` at init is said at the pincode field with the same help. Its ways on are the
  admin's own numbers: WhatsApp with the pieces and quantities typed in (never prices or contact
  details) and the phone; the email only when neither is set. The bulk-order enquiry waits for
  BC-35.
* **Limit of the facts**: `codAvailable` is the pincode's flag AND the store-wide switch (F6), so a
  switched-off COD is said as "not offered for this address" (decision 5's words); the API's own
  reason text is never shown (BC-37 asks for a reason code).
* **What is due**: the confirmation's "Pay ₹X in cash on delivery" is a customer's `duePaise`, or a
  guest's tracked total (every storefront order is COD), and only while the order is on its way.

## D60 — Placing once (Prompt 11)

* **Keys** (decision 9): one per rendered review (`randomUUID()` on the server), sent again with
  the same body on every retry of that attempt; a new key only after a definite answer. A
  handler's answer replaces the whole query, so a stale key never outlives a definite failure; only
  "still placing" carries the key back (`?problem=placing&key=…`) and the review reuses it.
* **The lock**: the handler runs one place per session at a time in the process (`oneAtATime`;
  A-003: two different keys race through the backend's P2002 path). It retries the same key on
  `IDEMPOTENCY_IN_PROGRESS` (3 × 1.5 s) and once on a timeout (15 s), never makes a key, and
  reads only the order number from the answer: a replay says RAZORPAY and "requires payment"
  (A-080), and never leads to a payment step.
* **The island**: the button is disabled while the attempt is in flight; "Still placing your
  order…" sends the same attempt again (5 × 2 s), then hands over to the page; no answer at all
  keeps the key for the next press ("your order is placed only once"); a page restored from the
  back-forward cache reloads, so a placed checkout says so instead of offering Place order.
* **A new price**: "Place order at ₹Y" PATCHes `{}` (a re-quote, F9; `CHECKOUT_ALREADY_PLACED`
  is fine) and places, inside the same lock.
* **Proved**: on the fake API a double click (JavaScript) and a double submit (two plain-form
  POSTs of one attempt against a 1.5 s place) each made one order; on the local stack a double
  click and two plain-form posts of the same attempt at once made one order (e2e:real).

## D61 — The confirmation and tracking (Prompt 11)

* **The confirmation** (decision 6, BC-30): a customer's order from `/me/orders/{n}`
  (owner-checked); a guest's from their session (`GET /checkout/{id}` owned by `cw_cart`, it must
  be COMPLETED with an order) and then `/orders/track` with the session's own contact. Anything
  else: "We can't show this order here" with the track form. It clears the `cw:cart` hint and the
  badge and never promises a guest that a later account will link the order.
* **Tracking** (decision 7): with JavaScript the browser calls `/api/v1/orders/track` from a lazy
  chunk (the per-IP limit counts the shopper, not the storefront). Without it a server action
  answers: Next 16 resumes Cache Components pages without the action's form state
  (`resumeToFizzStream` takes no `formState`; probed: the answer reached the page's payload, not
  its HTML), so `useActionState` cannot render a no-JavaScript answer. The action replies with a
  303 instead: `?result={random id}` for the answer's words, kept two minutes in this one process
  (DEPLOY.md: `instances: 1`; at most 500), or `?problem={code}`. Only the words are kept, never
  the email, the phone or anything typed; an expired id says "That answer is no longer here".
* **Contact**: phones are sent as ten digits (F11 compares exactly); one sentence for any miss, a
  calm one for a 429.
* **Estimates**: the review and the confirmation say "Delivery in 3–6 days"; tracking, read later,
  says "3–6 days after the order".

## D62 — The account's order: shipments and the invoice (Prompt 11)

* **Shipments** (decision 8) are read as the API sends them (F12, BC-34): the status in words, the
  courier, the tracking number, shipped and delivered (or expected) dates, the pieces, and the
  customer-visible events. No public AWB page (BC-32).
* **"Download invoice"** appears when the documents list a `TAX_INVOICE`; the PDF streams through
  `GET /_cw/account/invoice?order=` (`private, no-store`, `nosniff`, a sanitised inline file name),
  never `/media/documents/*` (A-009); a 401 meets the trap and a failure comes back as one sentence
  (`?problem=invoice`). The order-detail baselines were re-recorded once (allowed).
* Cancel for shoppers waits for BC-9; returns never.

## D63 — Measured, and what the real stack taught (Prompt 11)

* **JS** (gzip -9, the scripts each page's HTML loads; real stack, final build): `/` 146.6 KB,
  `/checkout` 145.8 KB, `/checkout/{id}` 145.2 KB, the confirmation 144.8 KB, `/track-order`
  145.4 KB: every checkout page loads less than `/` (caps `/` + 12 KB and `/` + 8 KB). The product
  page stays at 149.6 KB (cap 150). The islands use `clsx`; the tracking client is a lazy chunk.
* **HTML** gzip: on the real stack 35.7 (details), 31.8 (review), 30.7 (confirmation) and 30.6
  (tracking) KB; on the fake API 21.0, 17.0, 15.5 and 15.0 KB (caps 60, 60, 40, 40).
* **Vitals**, real stack at 390 × 844 (4× CPU, 150 ms RTT, 1.6 Mbps down, median of three cold
  runs): `/checkout` LCP 1.38 s, CLS 0, TBT 456 ms; the review LCP 1.28 s, CLS 0, TBT 409 ms. At
  1440 LCP 0.23 s and 0.22 s; CLS 0.0033 is the header's priority+ re-fit (D25).
* **Headers**: every checkout page and `/track-order` is `private, no-cache, no-store`,
  `noindex, nofollow`, `Referrer-Policy: strict-origin-when-cross-origin`; `/checkout` without
  cookies is a 307 to `/cart`, `private, no-store`.
* **Admin → storefront** (B7, admin UI only): 0.3–0.6 s for each change (personal pages are never
  cached).
* **What the real stack taught**, now in the fake API or the code: a breakdown's lines are
  positional (`L1`, `L2`…), not the cart line's id (fixed in `2b185d6`, found in the captures); a
  page `redirect()` under Cache Components only works with JavaScript (D58); a no-JavaScript
  server action loses its `useActionState` answer on resume (D61); `GET /checkout/{id}` after
  place answers 200 COMPLETED with the order (F8, confirmed live); cancelling returns no stock
  (A-039, confirmed: 19 → 17, put back through the admin, AG-2).

**The gaps Prompt 11 records** (each with its WHY, ENDPOINT, RESPONSE CHANGE, BACKWARD
COMPATIBILITY and TESTS):

* **BC-30** (backend gap). WHY: a checkout session that made its order has its `orderId` but not
  the order's number, so the confirmation's address must carry the number from place's answer
  (`/checkout/{id}/placed?order=…`) and a guest's confirmation cannot check that the number is this
  session's own (decision 6). ENDPOINT: `GET /checkout/{sessionId}` (and every
  `CheckoutSessionDto`). RESPONSE CHANGE: add `orderNumber: string | null` beside `orderId`.
  BACKWARD COMPATIBILITY: additive. TESTS: after place, GET answers the session COMPLETED with
  the same `orderNumber` place returned; before place it is null.
* **BC-31** (backend gap; AUDIT A-026). WHY: init accepts a guest checkout with no email and no
  phone (F11), so a guest order can exist that nobody can track or reach; the storefront requires
  both, but the API is the only real gate. ENDPOINT: `POST /checkout/init` for a guest (no customer
  session). RESPONSE CHANGE: 422 `CONTACT_REQUIRED` (`details.field`) when neither
  `contact.email` nor `contact.phone` is given (or the phone is not a valid Indian mobile, sent as
  ten digits). BACKWARD COMPATIBILITY: a guest client that sent no contact now gets a 422 (the
  storefront always sends both). TESTS: a guest init without a contact is 422; with either one it
  is 201; a customer's init is unchanged.
* **BC-32** (backend gap). WHY: the public AWB page (`GET /track/shipments/{awb}`) has no named
  limiter (`fulfilment.routes.ts:819-823`), so tracking numbers can be enumerated at the global
  rate; the storefront builds no public AWB page until it has one (decision 7). ENDPOINT: the same
  route. RESPONSE CHANGE: an `order-track`-class limiter (429 `RATE_LIMITED`, draft-7 headers).
  BACKWARD COMPATIBILITY: unchanged below the limit. TESTS: more than the limit from one IP in the
  window is 429; another IP is unaffected.
* **BC-33** (backend gap). WHY: `PATCH /checkout/{id}` accepts a new delivery address without
  checking that the shop delivers there (F9), so the storefront must always re-run init from the
  details; and init validates the cart with the cart's own (older) pincode before it looks at the
  new address, so a pincode the shop does not serve, typed into the cart's delivery check, blocks
  checkout to a good address until the cart's pincode changes (D58). ENDPOINTS: `PATCH
  /checkout/{id}` and `POST /checkout/init`. RESPONSE CHANGE: PATCH answers 422
  `NOT_SERVICEABLE` (`details.pincode`) like init; init resolves the address first and validates
  the cart against its pincode. BACKWARD COMPATIBILITY: a client that PATCHed an unserviceable
  address now gets the 422 it would have met at place. TESTS: PATCH with 900001 is 422; a cart
  holding an unserviceable pincode inits to a serviceable address and becomes ready.
* **BC-34** (backend gap). WHY: the shipments and documents responses differ from the shared
  types the storefront compiles against: `GET /me/orders/{n}/shipments` answers `timeline` where
  `ShipmentTrackingDto` declares `events`, and `GET /me/orders/{n}/documents` answers
  `{id, type, documentNumber, totalPaise, taxPaise, sizeBytes, checksum, issuedAt}`, not
  `OrderDocumentDto` (F12). The storefront reads both at its boundary (D62). ENDPOINTS: those two.
  RESPONSE CHANGE: shared types that match the responses (or responses that match the types).
  BACKWARD COMPATIBILITY: type-only if the types follow the responses. TESTS: a contract test per
  route against the shared type.
* **BC-35** (backend gap). WHY: the assisted-order panel should offer the bulk-order enquiry, but no
  setting names which enquiry form that is (decision 5), so the panel offers WhatsApp and the phone
  only. ENDPOINT: `GET /settings/public`. RESPONSE CHANGE: a key such as
  `checkout.assisted_enquiry_form` (a lead form's key) the admin sets. BACKWARD COMPATIBILITY:
  additive. TESTS: set → the public settings carry it; unset → absent.
* **BC-36** (backend gap). WHY: `POST /checkout/{id}/place` accepts a `customerNote` and ignores it
  (the order copies the session's note, F8), and `CheckoutSessionDto` has no note, so the
  storefront sends the note with init and cannot show or prefill it after "Change". ENDPOINTS:
  `POST /checkout/{id}/place` and `CheckoutSessionDto`. RESPONSE CHANGE: place either rejects the
  field (422, strict schema) or stores it; the session DTO gains `customerNote: string | null`.
  BACKWARD COMPATIBILITY: additive for the DTO; a client sending the ignored field gets a 422 only
  if the schema becomes strict. TESTS: a note given at init is on the session and on the order.
* **BC-37** (backend gap). WHY: `codAvailable` is the pincode's COD flag AND the store-wide switch
  (F6), and a method's reason is free text, so the storefront cannot tell "not offered at this
  pincode" from "switched off" without parsing words (decision 5 forbids it); a switched-off COD is
  said as "not offered for this address" (D59). ENDPOINT: `CheckoutSessionDto.methods[]`.
  RESPONSE CHANGE: add `unavailableCode: 'DISABLED' | 'PINCODE' | 'LIMIT' | 'ONLINE_UNAVAILABLE'
  | null` beside `unavailableReason`. BACKWARD COMPATIBILITY: additive. TESTS: each of the three
  COD refusals and the online refusal answers its code.
* **Referenced, already open**: BC-5 (the API trusts no `X-Forwarded-For`, so server calls to
  limited routes, `/orders/track` and init among them, share the storefront's IP until Prompt 12),
  BC-9 (an order's `cancellable` flag: shoppers' cancel waits for it), BC-29 (no self-delete: every
  e2e:real, e2e:dev, proof and capture run leaves its customers behind).
* **AG-2** (admin gap; AUDIT A-039). WHY: the admin's "Cancel order" dialog says "The order stops,
  its stock is released", but cancelling returns no stock (A-039): Prompt 11's two proof orders
  took Chai Balcony Table (natural) from 19 to 17, and only a manual "Adjust stock → Set to 19"
  put it back. Staff are told something false and stock silently drains. ENDPOINT (admin UI, and
  the backend's cancel): the dialog's words, until `POST /admin/orders/{id}/cancel` releases the
  order's units (A-039). RESPONSE CHANGE: none for the UI words; the backend fix returns the units.
  BACKWARD COMPATIBILITY: unchanged. TESTS: cancel an order of one unit → the variant's stock goes
  back up by one, and the dialog says what happens.

## D64 — The lead's rulings on Prompt 11 (Prompt 12A, 0.1, 2026-12-05)

* (a) The 0-second refresh (`CheckoutMessage refresh`) in place of a page `redirect()` under Cache
  Components is accepted (D58).
* (b) Tracking without JavaScript by a 303 plus a two-minute in-process answer is accepted, as long
  as the storefront runs as **one** process (until Prompt 14 decides otherwise; D61, DEPLOY.md).
* (c) The re-recorded cart, cart-with-issues and mini-cart baselines (`68a3ef0`) are accepted.
* (d) The three capture states taken on the fake stack (Prompt 11 B8) are accepted.
* (e) The line-pairing fix (`2b185d6`) is the model for every breakdown read: by position with an
  id guard, never by `lineId`.

## D65 — Every page-level redirect and not-found works without JavaScript (Prompt 12A, A1)

**Context.** Under Cache Components a page resumes a prerendered shell, so a `redirect()` or a
`notFound()` thrown while it renders can only send Next's error document (`<html
id="__next_error__">`, 200, no `Location`). Probed on the fake stack at `20ede3a` with plain HTTP
(`.artifacts/b12a/probe-a1.mjs`): without JavaScript that document is **blank** (the title and a
hidden div), for `redirect()` (Prompt 11 found it, D58) **and for `notFound()`**: D57 (a)'s
"branded not-found with 200" only ever showed with JavaScript.

**Decision** (the lead's rule): a decision the proxy can make from the path or the cookies is made
there (307 for state; permanent ones stay the backend's 301s, RULES §8); a decision only the API
can make is said by the page itself, with a 0-second refresh and a visible link
(`src/components/layout/page-message.tsx`: `PageMessage`, `SignInFirst`, shared with checkout), or
with an explicit state (a personal record that is gone; the branded not-found on a public page,
whose real 404 is the proxy's). No page under `src/app/[device]` throws `redirect()` or
`notFound()` any more; the device layout and `/_cw/status` keep theirs as guards nothing reaches.

| # | Where (at `20ede3a`) | Call | Decided by | Without JavaScript, before | Now | No-JavaScript e2e (`e2e/no-js-routing.spec.ts` unless named) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `src/lib/account/page.ts:74` (`accountState`, 8 account pages) | `redirect(login?next=)` | the API: cookies present, `GET /auth/me` 401, no refresh cookie | blank error document | `SignInFirst`: 0 s refresh + "Sign in" link to `/account/login?next=…` | "a session that ended…" (`/account`, an order) |
| 2 | `src/lib/account/page.ts:75` | `redirect(login?next=&problem=)` | the API: `ACCOUNT_DISABLED` / `ACCOUNT_LOCKED` | blank | `SignInFirst` with the reason | "a blocked account…" (`/account`) |
| 3 | `src/app/[device]/cart/page.tsx:65` | `redirect(login…)` | the API: blocked | blank | `SignInFirst` | same test (`/cart`) |
| 4 | `src/app/[device]/wishlist/page.tsx:169` | `redirect(login…)` | the API: blocked | blank | `SignInFirst` | same test (`/wishlist`) |
| 5 | `src/app/[device]/account/addresses/[id]/page.tsx:27` | `notFound()` | the path: an id the API never accepts | blank, 200 | **the proxy: a real 404** (`malformedAccountPath`, `src/lib/account/paths.ts`); the page's own guard says "We can't find that address" | "a malformed address id or order number…"; `src/proxy.test.ts` |
| 6 | `…/addresses/[id]/page.tsx:33` | `notFound()` | the API: not in this customer's book | blank, 200 | "We can't find that address" + "Your addresses" (`AccountMissing`), 200, private, noindex (D57 (a)) | "an unknown order and an unknown address…" |
| 7 | `src/app/[device]/account/orders/[...orderNumber]/page.tsx:164` | `notFound()` | the path: a malformed number | blank, 200 | **the proxy: a real 404** | as row 5 |
| 8 | `…/orders/[...orderNumber]/page.tsx:177` | `notFound()` | the API: not this customer's order | blank, 200 | "We can't find that order" + "See your orders", 200, private, noindex | as row 6; `e2e/account.spec.ts` (with JavaScript) |
| 9 | `src/app/[device]/account/otp/page.tsx:30` | `notFound()` | `/version` drivers: the proxy decides first (`otpLive`, real 404); the page only if the proxy failed open | blank, 200 (when reached) | `NotFoundPage` (the branded not-found, noindex) | the proxy's 404: `src/proxy.test.ts` (the fake API's OTP driver is live for Prompt 10's tests; e2e:real in 12B) |
| 10 | `src/app/[device]/products/[slug]/page.tsx:62` | `notFound()` | the proxy first (resolver, D27); the page only in a race (gone between the proxy's check and the page's read) | blank, 200 (when reached) | `NotFoundPage` | the proxy's real 404: "public addresses that do not exist…" |
| 11 | `src/app/[device]/c/[slug]/page.tsx:217` | `notFound()` | as row 10 | as row 10 | `NotFoundPage` | as row 10 |
| 12 | `src/app/[device]/collections/[slug]/page.tsx:58` | `notFound()` | as row 10 (`collectionExists`) | as row 10 | `NotFoundPage` | as row 10 |
| 13 | `src/app/[device]/pages/[slug]/page.tsx:39` | `notFound()` | as row 10 (`pageExists`) | as row 10 | `NotFoundPage` | as row 10 (an unknown root slug) |
| 14 | `src/app/[device]/help/[categorySlug]/page.tsx:32` | `notFound()` | as row 10 (`helpExists`) | as row 10 | `NotFoundPage` | as row 10 |
| 15 | `src/app/[device]/help/articles/[slug]/page.tsx:49` | `notFound()` | as row 10 (`helpExists`) | as row 10 | `NotFoundPage` | as row 10 |
| 16 | `src/app/[device]/enquiry/[formKey]/page.tsx:54` | `notFound()` | as row 10 (`offeredFormKeys`) | as row 10 | `NotFoundPage` | as row 10 |
| 17 | `src/app/[device]/wishlist/shared/[token]/page.tsx:31` | `notFound()` | as row 10 (an uncached share check) | as row 10 | `NotFoundPage` | as row 10 |
| 18 | `src/app/[device]/layout.tsx:30` | `notFound()` | the path; the proxy always rewrites under a real device, so a typed `/desktop/…` matches no route | unreachable | kept as a guard | `/desktop/cart` → 404 |
| 19 | `src/app/%5Fcw/status/page.tsx:69` | `notFound()` | env; the proxy serves `/_cw/*` only with preview tools on | unreachable in production | kept as a guard | `verify-production.sh` (`/_cw/status` 404) |
| 20 | `src/lib/checkout/track.ts:22-25` | `redirect()` in a server action | the form post | a real 303 with `Location` | unchanged | "a server action answers with a real 303…" |
| 21 | checkout's pages (D58): `BackToCart`, `SignInFirst` | 0 s refresh | the API | already a refresh | now `PageMessage` (shared) | `e2e/checkout.spec.ts` "nothing to check out…"; `/checkout` in "a blocked account…" |
| 22 | `src/proxy.ts`: `/account/*` and `/checkout*` without cookies; `/c/*`, `/pages/*`, renamed slugs; rupee prices | 307 / 301 / 307 | cookies (presence) / the path / the resolver | real | unchanged | "state: … 307s", "permanent: … 301s" |

**Consequences.** A status cannot change once a page streams, so rows 6, 8 and 9–17 answer 200
when reached; only the proxy's decisions are real 404s. A new page-level decision follows the same
rule: path or cookies → the proxy; anything else → `PageMessage` (refresh when it moves the
shopper on) or an explicit state, never a thrown `redirect()` / `notFound()`.

## D66 — The fake API and the full e2e (Prompt 12A, A2–A5)

* **Calls counted per test** (A2): the fake API tags every call with the `x-cw-test` header the
  test's page sends (the `calls` fixture in `e2e/support/guard.ts`; the storefront's `/api`
  rewrite passes it on, probed) and answers `GET /__calls?scope=` with that test's calls only;
  the fixture forgets them afterwards. Server-side reads carry no scope (the storefront never
  forwards a browser's headers to the API): those are still counted before and after. The search
  debounce test passed 5 of 5 with `--repeat-each=5` on a stack that had already run it, two
  repeats at once.
* **`npm run fake:fidelity`** (A3, `scripts/fake-fidelity/`): one new shopper's requests to two
  loopback APIs (paths from the endpoint registry): the cart as a guest; register, me, a wrong
  password, login, refresh, me without a session; the address book (list, add, read, change, an
  unknown id); checkout (init, get, patch, a refused patch, an unknown session, place, the same
  key again, get after place, init on an empty cart); the order (list with meta, one, timeline,
  shipments, documents, an unknown number); tracking (found, another contact); a fixture order
  with a shipment and an invoice; logout and me after it: 43 steps. Answers are compared by
  shape only (keys, types, UPPER_SNAKE enum members, the envelope and its pagination meta, the
  status and the error code); a null or an empty list says nothing about shape; the catalog and
  fixture steps skip enum members (their values belong to the data). The comparator's unit tests
  catch a renamed key, a missing key, a type change, a new error code, an extra enum member and a
  missing `hasNext`. Run fake against fake: 43 steps, no difference. Its first run found the
  fake's own gap: it only refused unknown keys, so a wrong type was a 200 where the API's strict
  zod schemas answer 422; the fake now validates init, patch, place and tracking with the
  vendored schemas first (`8421540`). 12B sets `FIDELITY_REAL` (and `FIDELITY_REAL_FIXTURE`, an
  order with a shipment and an invoice) to the local stack and wires it into `e2e:real`.
* **Where the time went** (A4, a trace of the slowest walk, the account's axe walk at 16.1 s with
  2 workers): about 7.6 s in axe evaluations, 2.8 s in page loads, 3.4 s in browser and fixture
  setup, the rest two UI sign-ins and a UI address form used only as setup, all in one serial
  test. Under 5 workers and the backend's suite it had gone past 30 s: five browsers queue on one
  production server, each personal page rendered per request. It is now three tests that run side
  by side (3–10 s each), signed in and given an address through the API. `test.slow()` stays on
  one walk (checkout's five axe runs along one guest, 8.2 s), with its cause beside it; six
  checkout tests (1.8–5 s) and the no-JavaScript blocked-account test (3 s) lost theirs.
* **Budgets for an unloaded machine**: `workers: 4` (16 cores here; one production server answers
  every worker: beyond five they only queue); 30 s per test (Playwright's default), 5 s per
  assertion; a long walk is split rather than given more time. On a busy machine:
  `npm run e2e -- --workers=2`. 12B repeats the three-pass rule when the machine is free.
* **Under today's load** (the backend agent's suite beside it), `npm run e2e -- --workers=2`, no
  retries, each run on its own fresh stack: run 1 260 passed in 5.0 min (301 s with its build),
  run 2 260 passed in 5.0 min (303 s).
* **Unit gaps** (A5): direct tests for Prompt 11's tracking view and words, the 303 field flag,
  the answer store's cap, the panel's words, the browser tracking client, the no-JavaScript
  tracking action and every answer the details, place and accept handlers map. Lines:
  `checkout/forms.ts` 75 → 100 %, `track-view`, `track`, `track-api` 0 → 100 %, `page`,
  `track-results`, `track-words`, `words` 82–85 → 100 %; every module in `src/lib/checkout` and
  `src/lib/cart` at 87–100 %, except `cart/runtime.ts` (Prompt 09's browser runtime, 0 %, covered
  by the cart e2e; not Prompt 11's).

## D67 — The floating WhatsApp button (Prompt 12A, B)

* **Where it never shows**: one list, `NO_WHATSAPP_ROUTES` in `src/lib/shell/whatsapp.ts`:
  `/checkout`, `/account` and `/track-order`, each with everything under it. The future cancel
  (BC-9) and close-account (BC-29) pages live under `/account/…`. A shopper there is giving an
  address, signing in, placing or tracking an order, and the page has its own way to the shop.
* **How, with no JavaScript in the shell** (the product page stays at its 149.6 KB): each listed
  route's layout renders `NoWhatsApp` (`<span hidden data-no-fab>`) and
  `[data-fab]:has([data-no-fab]:not([style*='none'])) .cw-fab { display: none }` hides the button;
  `src/lib/shell/whatsapp.test.ts` holds the list and the layouts to each other. Found while
  testing: Next 16 keeps a route the shopper left mounted in a hidden React `<Activity>`, its
  marker marked `display: none !important` (and `style=""` when shown again), so a plain
  `:has([data-no-fab])` kept the button hidden on the next page after a soft navigation; the
  selector ignores a hidden marker.
* **Elsewhere**: 1 rem clear of the safe areas, added to the inset
  (`calc(1rem + env(safe-area-inset-bottom))`, so it sits above a phone's home indicator, where
  `max()` let it touch it); lifted above the product page's sticky bar by its `--cw-fab-lift`
  (76 px, above the bar's 69 px plus the same inset); below 1024 px it steps aside
  (`visibility: hidden`) while a text field has focus (`:has(:is(input…, textarea,
  [contenteditable]):focus)`), never for a button or a checkbox.
* **Proved** (`e2e/whatsapp-button.spec.ts`, a phone's user agent): no control covered on the
  home, a category, a product, the cart (with a line) and a CMS page at 320 × 568, 390 × 844 and
  768 × 1024: every visible control is brought to the middle of the screen, which pins the first
  and the last screens where they are, and checked against the button (a planted control under
  it is caught; 49 controls on the phone home, none in its lane); 16 px from the edges and at
  least 8 px above the shown sticky bar; hidden while the cart's pincode field has focus, back on
  blur, kept for a focused button; hidden on `/checkout`, `/account/login`, `/account/register`
  and `/track-order` with and without JavaScript, back after leaving, hidden again on going back.
* **Baselines**: the account and checkout baselines were recorded with the button; they still
  passed without it (`maxDiffPixelRatio: 0.01`, the 56 px circle is far below it), so none was
  re-recorded for this alone; the seven at 390 were re-recorded with the footer's touch-target
  fix (D68, `506d401`). The spec above guards the rule.

## D68 — The UX and design review (Prompt 12A, C)

* **Method** (`docs/UX_AUDIT_12.md`): 33 pages and states × 6 widths on the fake stack, 198
  full-page captures with in-page measurements (overflow, touch targets, the type scale resolved
  per width, primary actions in the first screen, images, CLS, form attributes, the glossary,
  header and footer consistency, the floating button), a keyboard-focus and a reduced-motion
  probe, and three image views (RULES §10's budget).
* **Severity**: P1 = fixed in 12A (16, commits `0a07633`, `59098aa`, `a526941`, `d788410`,
  `ac37151`); P2 = Prompt 14 (9); 12B = needs the API (2).
* **Touch targets** (the rule from here on): a control is at least 44 × 44 px to the finger at
  every width below 1024. Where it is drawn smaller and its neighbours are at least half the
  difference away, the `cw-hit` utility grows its hit area with a transparent `::after` (its look
  and the layout stay); where controls stack closer (the footer's contact rows, the lead-form
  page's call and WhatsApp links), they get real 44 px height. From 1024 (fine pointers) the
  footer's links stay as they are (P2: a 44 px pitch would move every desktop baseline).
* **One primary action per view**: secondary for every other action in the first screen (zero
  results).
* **Loading boxes match what arrives**: a lazy island's reserved height is the measured height
  of what it renders (the lead-form page: 46rem for 719–738 px).
* **Forms**: a field is checked when the shopper leaves it, never while typing, also after a
  submit (`mode` and `reValidateMode` `onBlur`); pincodes six digits.
* **Baselines**: 24 at 390 re-recorded in `506d401` (listed in the audit with the reason for
  each), each compared row by row with its old image first; no 1440 baseline changed.
* **BC-38** (backend gap). WHY: the product page and the cart can say when a piece arrives only
  after the shopper types a pincode (`GET /shipping/serviceability/{pincode}`); a first visit has
  no delivery estimate at a glance (UX_AUDIT_12 finding 25). ENDPOINT: `GET /settings/public` (or
  the product's DTO). RESPONSE CHANGE: a typical estimate the admin sets, e.g.
  `shipping.typical_eta_days: {min, max}`, shown as "Usually delivered in 3–6 days" until a
  pincode gives the exact one. BACKWARD COMPATIBILITY: additive. TESTS: set → the public settings
  carry it; unset → absent and the storefront says nothing.

## D69 — The contracts pinned to the backend's Phase 1 (Prompt 12B-1, item 1, 2026-12-06)

* **Pinned**: backend `main` **`dcd74fa`** (`dcd74fabd8b944fedb5ac007ac9cd53e43281ba0`, "docs(audit):
  close A-161 with both commits"), the backend's Phase 0 and Phase 1. Checked first:
  `git -C ..\clearwood-backend-repo status -sb` → `## main...origin/main` with no change listed,
  `log -1` → `dcd74fa` = `origin/main`. Then `npm run contracts:sync -- --backend
  ../clearwood-backend-repo`: 28 shared files, 3 changed (`enums.ts`: `OTP_PURPOSES` +
  `CONTACT_CHANGE`, `RETURN_STATUSES` + `COMPLETING`; `schemas/auth.ts`:
  `customerProfileUpdateSchema.emailCode` / `phoneCode`; `types/auth.ts`:
  `CustomerLoginResponse.claimed`); 119 public routes, none added or removed: only the `source`
  (file:line) of 30 routes moved. `contracts:check` and `contracts:check -- --against-backend`
  green, `coverage:check` green (113 endpoints). Previous pin: `41c3394` (Prompt 11).
* **Not pinned**: anything newer. The backend's Phase 2 (and its unpushed branches) are 12B's.
* **Builds while another agent holds the local stack** (12B-1's hard limits: nothing against
  :7181): `npm run verify` and `npm run build` run with `CLEARWOOD_API_ORIGIN` and
  `CLEARWOOD_MEDIA_ORIGINS` set to the fake API (`node --import tsx e2e/fake-api/server.ts` on
  :7998), as the fake e2e stack already builds `.next-e2e`. `next build` prerenders 49 routes
  (the home among them) and reads the API to do so; the bundle sizes do not depend on the data.
  **Correction to the 12A report** (PROGRESS 2026-12-05): its closing `npm run verify` built
  `.next` from `.env.local`, so that build read public data from :7181 (the prerendered home in
  `.next` held 56 product cards and 472 references to :7181, built at 22:13). Reads of public
  routes only, no writes; "never touched" was wrong for the build step.

## D70 — The backend's Phase 1, adopted (Prompt 12B-1, items 2–4, 2026-12-06)

* **Where each answer is said.** The words are the prompt's, which are the backend's
  `docs/CONTRACT_CHANGES.md` rows of 2026-12-05, verbatim. One commit per AUDIT id:

  | AUDIT | The API's answer                                                                                       | Where it is said                                                                | How                                                                                                                         | Commit               |
  | ----- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------- |
  | A-001 | a code sign-in with `claimed: true`                                                                     | the account's welcome notice (`?welcome=claimed`)                               | `isNewAccount` counts as new too, and a new account's own welcome wins                                                      | `49e0d0a`            |
  | A-001 | 422 `CONTACT_VERIFICATION_REQUIRED` on `PATCH /auth/me`                                                | the profile, at the email or mobile field                                       | OTP live: the code step (below); OTP `log`: `contact-change-off`, nothing sent                                              | `49e0d0a`, `7e8f7a9` |
  | A-001 | 422 `PASSWORD_REQUIRED`                                                                                | the register form's password field                                              | unreachable from our form, which always sends one                                                                           | `49e0d0a`            |
  | A-002 | 429 `OTP_ATTEMPTS_EXCEEDED`, 429 `OTP_RATE_LIMITED`; 400 `OTP_INVALID` (was 401 `INVALID_CREDENTIALS`) | wherever a code is asked for or checked                                         | before the generic 429; `OTP_INVALID` is "That code isn’t right or has expired…"                                            | `346ddde`            |
  | A-003 | 409 `CHECKOUT_PLACEMENT_IN_PROGRESS`; a session's status `PLACING`                                     | the review page, `role=status`                                                  | never resent: no `retry`, so neither the island nor the form sends it again; `PLACING` is as open as `ACTIVE` (`isOpen`)    | `a285ec8`            |
  | A-004 | 409 `COUPON_NOT_ACTIVE`                                                                                | the review page                                                                 | it stays: its next quote leaves the coupon out, so it shows the new total, and a new key places it                          | `ac4f00f`            |
  | A-005 | 409 `COUPON_NOT_ELIGIBLE` {couponId, rejectionCode}                                                    | the cart (`checkout-coupon-ineligible`)                                         | where the coupon is removed; no order                                                                                       | `8e22ba3`            |
  | A-005 | a `COUPON_INVALID` issue with `meta.rejectionCode` `FIRST_ORDER_ONLY` or `CUSTOMER_LIMIT_REACHED`      | the review page under the total (`data-review-coupon`), and the cart's issues   | the coupon's existing rejection words; any other reason keeps the cart's words, and the review says nothing of it, as before | `8e22ba3`            |
  | A-006 | 422 `VARIANT_OPTIONS_MISMATCH` {variantId, invalid}                                                    | the cart (`options`)                                                            | unreachable today: we add by slug and send no `optionValueIds`                                                              | `3d30d22`            |
  | A-016 | 409 `ORDER_CHANGED` on the shopper's cancel                                                            | the account (`payment-arrived`, for the action `cancel` only)                   | there is no cancel page yet: BC-9's page (12B) reloads the order with these words                                           | `faa50f8`            |

* **The contact-change step** (A-001; RULES §3.3, no control that cannot work): only while
  `/version` reports an OTP driver other than `log`. The page draws it only then, and the
  handler asks `isLive('otp')` again before it sends anything. A refused profile save keeps what
  needs no proof: the name and the update choices are saved first, when they changed. Then a
  CONTACT_CHANGE code goes to each new detail (`POST /auth/otp/request`, anonymous like the
  sign-in codes; a code sent a moment ago, `OTP_RESEND_TOO_SOON`, still stands). The page asks
  for the codes at `/account/profile?confirm=email[.phone]&email=…&phone=…`. The details in that
  address are checked like the form's, and no step is drawn for anything else. Confirm sends one
  `PATCH /auth/me` with the new details and their codes: the API spends the email code before it
  checks the phone, so both go in one request. "Send a new code" asks again. The API does not say
  which of two codes was wrong; with one, that field is marked.
* **A-002's words**: there is no glossary yet (Prompt 14's copy pass, UX_AUDIT_12 finding 21).
  The nearest existing words, the generic 429 ("That was a lot of tries in a minute. Please wait
  a moment and try again."), are wrong for both: a burnt code needs a new code, and an hourly
  ration is more than a moment. So the prompt's words are kept as given.
* **Not built here**: A-016's late-payment text and A-017's return status `COMPLETING`. Both
  belong to Prompt 13 (online payment, returns) and are listed in its inputs.
* **The fake API** (item 2 `5f17f59`; `a285ec8`, `7e8f7a9`) answers each Phase 1 code with the
  backend's status, code and details (file:line beside each). Accounts:
  * one OTP challenge per purpose and destination, with `attemptsRemaining`; the fifth wrong code
    is 429;
  * `otp-limit@example.com` is always rationed;
  * a CONTACT_CHANGE code cannot sign in (422);
  * a code sign-in claims, detaches or creates an account;
  * `PATCH /auth/me` needs the codes, and answers 409 on a clash.

  Checkout and cart:
  * `PLACING` (steer `placing`);
  * a placement refused with any coupon code (`failPlace`, `failRejection`);
  * a session's `COUPON_INVALID` warning (`couponIssue`);
  * a count of the place requests a session received;
  * the cart refuses any `optionValueIds`.

  The scenario switch (`POST /__control`) also sets the OTP driver `/version` reports. The
  setting is global, so the `otp-off` Playwright project that uses it runs after `cms`, which
  runs after every other project. Known gap: a steered `couponIssue` does not drop the coupon
  from the fake's quote (the test applies none).
* **Tests**: a unit test per code (account, checkout, cart). Fake-API e2e:
  * the claimed sign-in (with JavaScript);
  * a new email saved only with its code (without);
  * the refusal with codes off (without, `otp-off`);
  * a placement already running (with);
  * a coupon switched off, and a coupon not this buyer's, at placement (without).

  What is left to 12B: the same answers proven on the real API (`e2e:real`), and every Phase 2
  item.

## D71 — Prompt 12B: Step 0, the pin to the backend's Phase 2, the local stack (2026-12-06)

* **Step 0** (verified on backend `main` `a143814`: `docs/BC_REGISTER.md`,
  `docs/handoff/STOREFRONT.md` §3, and each route in its source). Every item Prompt 12B lists is
  **DELIVERED**:

  | Item                     | Backend             | Status                       | Here                                                     |
  | ------------------------ | ------------------- | ---------------------------- | -------------------------------------------------------- |
  | Phase 1 (A-001 – A-016)  | `dcd74fa`           | DELIVERED                    | adopted in 12B-1 (D70); proved on the real API (D76)     |
  | BC-4 category links      | `24e83fa`           | DELIVERED                    | D73                                                      |
  | BC-5 the SSR token       | `bf6e12c`           | DELIVERED                    | D72                                                      |
  | BC-7 private answers     | `10c3e77`           | DELIVERED                    | D72                                                      |
  | BC-8 `device=ALL`        | `97a75cd`           | DELIVERED (optional)         | D73                                                      |
  | BC-9 cancel              | `3fab82c`           | DELIVERED                    | D75                                                      |
  | BC-11, BC-12 tiles       | `5a78af0`, `f7cb1a9` | DELIVERED                    | D73                                                      |
  | BC-26 – BC-29 account    | `1270f13` – `657f09d` | DELIVERED                  | D75 (BC-28: D76)                                         |
  | BC-30, 31, 33 – 38       | `bc5b092` – `2fb2c74` | DELIVERED                  | D74 (BC-34: D75)                                         |
  | BC-32 the AWB limiter    | `550a715`           | DELIVERED                    | its page is Prompt 13's (13, scope 4); registry updated  |

  Still open on the backend, nothing built: BC-14, BC-16, BC-17, BC-18 (DECISION); BC-15 (Phase
  7); BC-39 (Phase 8: D13's "BC-11", the CMS DTO export, renamed in the backend's register);
  A-030 (Phase 5: only on the unpushed backend branch `work/phase1-2` as `075a02c`, never pinned).
  The register (`../clearwood-backend-repo/docs/BC_REGISTER.md`) is the one list of BC and AG ids
  from here on (AUDIT A-157); this file keeps the reasons.
* **The pin**: the backend's main checkout was clean and 36 commits behind `origin/main` (the
  backend built Phase 2 in its own worktree). `git fetch`, `git merge --ff-only origin/main`: no
  change of the backend's own, the state its handoff's step 2 asks for (`## main...origin/main`).
  `npm run contracts:sync -- --backend ../clearwood-backend-repo`: 29 shared files (added
  `types/dev.ts`; 13 changed), 123 public routes (+4: `GET /auth/sessions`,
  `DELETE /auth/sessions/{id}`, `POST /auth/sessions/revoke-others`, `POST /auth/me/close`).
  * The inventory parser (`scripts/contracts/backend-inventory.cts`) read a named limiter only as
    `authRateLimit('name')`; Phase 2 passes how it keys (`{ identify }`, `{ keyBy }`, A-019,
    BC-5), so 10 limiters read as "none" and `coverage:check` failed. It now accepts options.
  * Three registry entries gain the limiter the backend now names: `trackShipment`
    `shipment-track` (BC-32), `changePassword` `customer-change-password` (A-019), `enquiry`
    `enquiry`.
  * The fake API answers the new required fields as the backend does: `cancellable` and
    `cancelBlockedReason` by `cancelRule.ts`, `unavailableCode` by `methodsFor`, `orderNumber`,
    `customerNote`, `listingCount`.
  * `contracts:check`, `contracts:check -- --against-backend` and `coverage:check` green.
* **The local stack runs the pinned backend.** The API on :7181 still ran Phase 1's code (a
  `tsx watch` started with `stack.ps1 backend` on 12-03), and a second, idle watcher (started at
  03:46 from a terminal, no child) would have raced it for the port on the next file change.
  Both were stopped by PID. `stack.ps1 migrate`: the 12 migrations were already applied (the
  backend's Phase 2 ran on this database). `prisma generate` (the schema changed). The API was
  restarted with the stack's own environment (`Get-BackendEnv` of
  `admin_clearwood/local-stack/stack.ps1`, read, not changed) plus `DEV_OUTBOX_ENABLED=true`
  (BC-28) and `INTERNAL_SSR_TOKEN` (BC-5), whose value is `CLEARWOOD_INTERNAL_TOKEN` in the
  storefront's untracked `.env.local`.
  * **AG-3** (admin gap, for the register). WHY: `stack.ps1 backend` takes every key from the
    backend's `.env.example`, where `DEV_OUTBOX_ENABLED=false` and `INTERNAL_SSR_TOKEN` is
    blank, so a stack started by it cannot run 12B's real-stack proofs. ASK: a `backend` option
    (or `backend-e2e`) that sets `DEV_OUTBOX_ENABLED=true` and `INTERNAL_SSR_TOKEN` from the
    storefront's `.env.local` `CLEARWOOD_INTERNAL_TOKEN`, as it already reads
    `CLEARWOOD_REVALIDATE_SECRET` there. BACKWARD COMPATIBILITY: additive.

## D72 — The API client: the SSR token and private answers (Prompt 12B, BC-5, BC-7)

* **BC-5** (backend `bf6e12c`; SYSTEM_DESIGN §4): the API lets a call past its global per-IP
  limit only when `x-cw-internal` equals its `INTERNAL_SSR_TOKEN` and the socket peer is
  loopback; named limits always apply.
  * **Who sends it**: the storefront's anonymous server reads (`serverGet`, `sendFromServer`)
    and its proxy (`proxyGet`), from `CLEARWOOD_INTERNAL_TOKEN` (wired since Prompt 03, D3; now
    32+ characters, as the API requires). They all come from this one machine and would
    otherwise share one address's budget.
  * **Who never sends it**: the personal client (`personalRequest`). A shopper's own calls
    forward the shopper's address (`x-forwarded-for`) and must count against it; a unit test
    holds that, with the token configured. The browser never sees the token (`server-only`
    config, no `NEXT_PUBLIC_`).
  * **A request that brings it from outside is not forwarded.** The API trusts loopback, and
    both the storefront's `/api` rewrites and nginx reach it over loopback. So
    `next.config.ts`'s API rewrites (`/api/*`, robots, the sitemaps, `/health`, `/ready`) match
    only when the header is **missing** (a request that has it gets the 404 page, and never
    reaches the API). nginx drops it on every location that proxies
    (`proxy_set_header X-CW-Internal "";`). The fake e2e proves the 404; DEPLOY.md step 4 and
    `deploy/env.production.example` say how to set both values.
  * The local proof (a burst of renders above the limit is not refused; the header from outside
    is) is in D76.
* **BC-7** (backend `10c3e77`: signed-in answers are `private`, device-chosen ones vary on the
  User-Agent; SYSTEM_DESIGN §2: personalised answers are never cached anywhere). Already true
  here, and now held by a test:
  * The personal client always fetches `no-store`, and personal pages read cookies, so they are
    dynamic and `private, no-store` (D57).
  * `serverGet` refuses customer routes, and it sends no cookie. So an `opt` route it caches
    (products, filters, the CMS home) holds the anonymous answer, never a signed-in shopper's
    prices.
  * New: a registry test fails if any customer route or any write ever gets a cache policy.
  * The browser's own calls are `no-store` (`browser.ts`).

## D73 — The catalog: links, counts, tiles and devices (Prompt 12B, BC-4, BC-8, BC-11, BC-12)

* **BC-4** (backend `24e83fa`): a navigation category item's `url` is `/{slug}` now, where the
  sitemap lists it. Nothing here relied on the `/c/` redirect: menu links have been built from
  `categorySlug` since Prompt 05 (`navItemHref`, `categoryPath`). The proxy keeps the `/c/{slug}`
  301 for old links and bookmarks (the smoke e2e). The fake's menus emit `/{slug}` like the
  backend, and two comments that described the old answer are corrected.

* **BC-12** (backend `f7cb1a9`): `listingCount` is what a category's listing shows (its live
  descendants too); `productCountCache` counts direct links only. The menu's group count
  (`getShellData`), the text category card and the landing's sub-category chips and tiles now
  read `listingCount`. The landing's header count stays `productCount` (the listing total the
  landing sends; BC-12 names menus and cards). A unit test tells the two counts apart; the fake's
  tree keeps 3 for both, so no baseline moves.
* **BC-11** (backend `5a78af0`): tree nodes carry `treeTile` (SMALL 320, MEDIUM 640, LARGE 1024
  wide on the local stack; THUMB is gone from them), landing children `categoryTile` with LARGE.
  The resolver already offers every source the API sends, by width, so LARGE reaches the
  `srcset` by itself. What "correct sizes" needed: the one `tile` value fitted the home and CMS
  rails (checked at 390, 768, 1024, 1280, 1440). The landing's sub-category rail (5.5 visible
  from 1024) is about 25 % narrower, and the `/collections` grid (4 columns) about 11 % wider:
  at 2x on a 1440 screen it needs 644 px and was offered MEDIUM (640). Two slots, `subTile` and
  `gridTile`, now carry those widths, and `CategoryTile` takes the layout's slot. The image
  checks on real renditions are D76 (UX_AUDIT_12 finding 26).
* **BC-8** (backend `97a75cd`, optional).
  * **The announcement** now names its device in the query (`device=DESKTOP|MOBILE`), as the
    home, the pages and the banners already did. Its answer, and the API's own cache, stop
    varying on the User-Agent (unit test).
  * **`device=ALL` is not adopted for the home and the pages**, because it removes no cache
    variant here. Every page is rendered once per device class (the proxy's `/{device}/…`
    rewrite, D14), so two page variants exist either way. A single `ALL` answer would only merge
    two small data-cache entries, and every page's HTML would then carry both devices' blocks:
    the hidden ones are still sent, and a hidden hero's priority image is still fetched. The
    per-device requests stay.

## D74 — Checkout (Prompt 12B, BC-30, BC-31, BC-33, BC-35, BC-36, BC-37, BC-38)

* **BC-31** (backend `0f61136`): init refuses a guest who names neither an email nor a mobile
  number (422 `CONTACT_REQUIRED`, `details.field` `contact.email`). The details form always sends
  both and checks them first, so this is unreachable from it. It is mapped anyway, to the existing
  `contact` words at the email field ("Please give an email address and a 10-digit mobile number,
  so we can reach you about your order."). Unit test; the fake refuses such a guest as the
  backend does.
* **BC-36** (backend `795eb82`): the session holds the shopper's note (`customerNote`, from init,
  `PATCH` or place), and place copies it to the order. The review page shows it under Delivery
  ("Order note", the details form's own label, `data-review-note`), read from the session. Back on
  the details with "Change", the note field is prefilled from it, as the address already was. The
  note still travels with init or `PATCH`, and place sends none. Proved in the no-JavaScript guest
  walk.
* **BC-33** (backend `8e8f0db`): `PATCH /checkout/{id}` now checks a new delivery pincode as init
  does (422 `NOT_SERVICEABLE`). Init resolves the address first and checks the cart against that
  pincode, so the trap of D58's last bullet is gone: a pincode typed into the cart's delivery
  check no longer blocks a good address. This supersedes D58's "details always calls init":
  * Back from the review with "Change" (`/checkout?session={id}`), the details form carries that
    session's id while the session is ACTIVE, and the handler PATCHes it with the contact, the
    address, billing and the note (an empty note clears the old one).
  * A refusal is said as init's are: `NOT_SERVICEABLE` at the pincode field (or at the chosen
    address) in the existing words.
  * A session that is gone, not this shopper's (404), or already placed its order
    (`CHECKOUT_ALREADY_PLACED`) starts again with init.
  * Without JavaScript a refusal lands on `/checkout?problem=…` without the session, as init's
    did. The next submit then runs init, which reuses the cart's ACTIVE session: the same
    checkout.
  * A customer's new address is still checked with the public serviceability call before it
    joins the book, so a refused pincode never leaves an address behind.
  * Unit tests (PATCH not init; the refusal; the fallbacks) and a no-JavaScript e2e. The fake
    PATCHes addresses, contact and the note, and init runs in the backend's new order.
* **BC-37** (backend `7cc19f1`): each payment method says why it is not offered as a code
  (`unavailableCode`). The assisted-order panel's heading now follows the COD method's code:
  PINCODE "Cash on delivery isn’t offered for this address", LIMIT "This order is above the
  cash-on-delivery limit" (with the amount only from place's `details.maxPaise`, as before), and
  DISABLED "We can’t take this order by cash on delivery right now". Before, a switched-off COD
  was said as the address (D59's "limit of the facts"). Place's `COD_UNAVAILABLE` keeps the
  session's code when it has one. Without a code (an older API), the old inference from
  `codAvailable` stays. `ONLINE_UNAVAILABLE` needs no words: no online method is offered.
  Unit tests, and the no-JavaScript e2e of a COD switched off at place.
* **BC-30** (backend `bc5b092`): the checkout session names the order it placed (`orderNumber`).
  * The confirmation reads that number, for a guest and a customer alike. The address's
    `?order=` is no longer needed: an address without it shows the session's order. A number
    the session did not place says "We can’t show this order here", the page's own not-found.
  * New links still carry `?order=`. For a customer that keeps one round of parallel calls (the
    session beside their own order, owner-checked); without it the number would first have to
    come from the session (a new waterfall, which 12B rules out). A guest's path is unchanged:
    the session, then tracking with its own contact.
  * The customer path costs one more call than before (the session): that is what BC-30 checks,
    that this checkout made this order.
  * The no-JavaScript guest walk proves both addresses.
* **BC-38** (backend `2fb2c74`; UX_AUDIT_12 finding 25): `shipping.typical_eta_days` in the
  public settings.
  * The product page and the cart say "Usually delivered in 3–6 days" ("… in 4 days" when min
    equals max, "… in 1 day") until a pincode gives the exact estimate. Absent, they say nothing.
  * On the product page it sits in the delivery check's result area: in the server-drawn form and
    in the live one, until a check answers. A made-to-order piece adds " once it is ready", as the
    exact line already does.
  * In the cart it sits under the pincode form until the cart has a pincode.
  * The words are made on the server and passed as text, so no client code grows.
  * The setting is read only in the shared `typicalEtaDaysSchema` shape (unit tests). The fake
    does not set it by default, so no baseline moves. A new late Playwright project,
    `shop-settings` (after `otp-off`), switches it on through the fake's scenario control and
    proves all three places.
  * The settings fixture drops the retired `site.free_shipping_threshold` (backend `6cb0fc9`).
* **BC-35** (backend `2fb2c74`): `checkout.assisted_enquiry_form` in the public settings, a form
  key (read only in the shared `leadFormKeySchema` shape).
  * When it is set, the assisted-order panel adds a third way beside WhatsApp and the phone: an
    `EnquiryButton` with that key, "Send us an enquiry". Its dialog is titled "Complete your
    order with us" and opens with the panel's `orderMessage` (names and quantities only) as the
    message. Absent, the panel is as before.
  * `offeredForms` offers the key with that title, so `/enquiry/{key}` opens too: the proxy reads
    the settings beside the menus, tree and home it already read (one call more, in its 60-second
    store), and so does the page. A surface that already offers the same key keeps its own title.
  * The button's code loads only where the panel is drawn with the setting on, and the dialog only
    on click (`next/dynamic`).
  * Unit tests; the `shop-settings` e2e opens the panel's dialog with the pieces typed in and the
    form's own page.

## D75 — The account (Prompt 12B, BC-9, BC-26, BC-27, BC-29, BC-34; BC-43 raised)

* **BC-34** (backend `29227b1`): the shared `ShipmentTrackingDto` and `OrderDocumentDto` now
  follow the responses (`timeline`, not `events`). The hand-written `OrderShipment` boundary type
  of D62 is now the shared type, and `hasTaxInvoice` reads `OrderDocumentDto`. The runtime guards
  stay at the boundary: a shipment without a number is dropped, and so is an event without words
  or a time. A status this pin does not know (a newer API) is kept by one commented cast and shown
  in the words' "In progress", as before. The fake's shipments are typed by the shared type too.
  The account order e2e is unchanged and green.
* **BC-26** (backend `1270f13`): the sign-in answer (login, register, OTP verify) carries the
  cart-merge report (`CustomerSignInResponse.mergeReport`). This supersedes D55's two calls:
  * Sign-in now carries the guest cart cookie, and only that cookie (`guestSession`: no customer
    cookie, no CSRF header).
  * The notice reads `mergeReport` with D55's words (`mergeCodes`). Null (no guest cart, or the
    merge could not run) adds nothing, and that cart stays on its cookie for the next sign-in.
  * The second `POST /cart/merge` and its helper, `sessionAfter`, are gone: one call fewer per
    sign-in with a guest cart.
  * The fake answers `mergeReport` and clears the guest cookie only when it merged. Unit tests
    (the cookie that travels, no merge call, a null report), and the e2e merge walk is unchanged
    and green.
* **BC-9** (backend `3fab82c`): the shopper's own cancel, at `/account/orders/{n}/cancel`.
  * **Where.** Inside the order's catch-all route: a number carries `/`, so no folder can follow
    it. `accountOrderTarget` reads a last segment `cancel` as the cancel page. It is lower case,
    as the storefront links it, and an order number is upper case, so a typed number never ends
    in it. The proxy's D65 404 rule reads the same. The WhatsApp button already avoids
    `/account/…` (D67).
  * **The order page** offers "Cancel order" only when `cancellable`. When it is not, the handoff's
    sentence stands beside the status only for DISPATCHED, DELIVERED and PAYMENT_FAILED, where it
    says what to do or why the order will close. CANCELLED, REFUNDED and EXPIRED repeat the status
    line, so only the cancel page says them. NOT_PLACED never reaches a shopper; it has words only
    so every reason has some. The prompt's "`cancelReason`" is the API's `cancelBlockedReason`
    (`cancelReason` is why an order *was* cancelled).
  * **The cancel page** shows the order's status, pieces and total. Then:
    * a typed confirmation, "Type CANCEL to confirm". It is ours: the API asks for none. Any case
      is accepted, with spaces trimmed; anything else says "Please type CANCEL to confirm.";
    * an optional note (at most 500 characters, `orderCancelSchema`);
    * "Cancel order" (the destructive button) and "Keep my order".

    The reason sent is the schema's default, CUSTOMER_REQUEST; there is no list of reasons.
  * **Without JavaScript** the form is a POST to `/_cw/account/cancel` with a 303 back (PRG).
    Success lands on the order with "Your order is cancelled." With JavaScript the same
    `ActionForm` says a wrong word in place.
  * **`cancellable` is a hint.** 409 ORDER_NOT_CANCELLABLE and 409 ORDER_CHANGED (A-016) are
    addresses to follow, with JavaScript too: the JSON answer is `ok` with the cancel page's
    address. The page reads the order again.
    * After a refusal, the notice is the sentence for the order's reason (the same rule as
      `details.reason`), and there is no form.
    * After a payment that came through first, `payment-arrived` stands above the form: the order
      is confirmed and can still be cancelled.
  * **No words about money**: cash on delivery is the only method, so nothing was paid. With online
    payment (Prompt 13) the page must say the refund; the API already records it
    (`requestRefundFor`).
  * **Apostrophes**: the handoff's straight ones are written as the site's typographic ones (’), as
    everywhere else.
  * **The order page's notice** now also shows the one-time result (`done`), and the sign-in
    welcome when the order was the `next`, as every other account page does.
  * **Fake**: `POST /me/orders/{n}/cancel` answers as the backend does. The schema is checked
    first; then 404; then 409 with `{status, reason, cancellable}`; otherwise the order is
    CANCELLED with its timeline row. Test controls can add an order for a test's own customer and
    make the next cancel cross a payment, and a status change asks the cancel rule again.
  * **Tests**:
    * unit: the handler (the word, the note, the body sent, a refusal, the race, the rate limit),
      the words and the path;
    * e2e: the no-JS walk, the keyboard path through an API refusal, the A-016 race, and axe on an
      order, its cancel page and a refused one;
    * visual: `account-order` (1440 and 390) changed only by the DELIVERED sentence. Each was
      compared with its old image first. The old desktop image still showed the WhatsApp button
      that 12A removed from `/account` (D67).
* **BC-27** (backend `ffd202b`): "Where you’re signed in", a section of the Security page
  (`/account/security`), in the handoff's words.
  * **The list**: one row per session, latest renewal first (`GET /auth/sessions`, the first 50).
    More than 50 needs many sign-ins with no sign-out, and "Sign out everywhere else" still ends
    them all. Each row shows:
    * the device: `deviceLabel`, else the browser and system read from `userAgent` ("Chrome on
      Android", `src/lib/account/device.ts`), else "Unknown device";
    * "Signed in {date}", and "Last active {date}" when `lastUsedAt` is set;
    * "This device" on the current one (`isCurrent`). Every other row has "Sign out", with its
      device in the button's accessible name; it says "That device is signed out." A 404 means
      that session had already ended: it is said the same way, and the list, read again, no longer
      shows it.
  * **Below the list**: "Sign out everywhere else", shown only when there is another device ("You’re
    signed out on your other devices."), then "A device you sign out can stay signed in for up to
    15 minutes."
  * **The password paragraph** is now "Changing your password also signs you out on every other
    device. You stay signed in here."
  * **Naming the device.** The storefront signs shoppers in from its server, so the API recorded
    the storefront's own `User-Agent` for every new session. Every row would have said "Unknown
    device" until its first renewal, which the browser makes itself through `/api`.
    * A sign-in (`guestSession`: login, register, one-time code) now passes the shopper's
      `User-Agent` on (printable, at most 512 characters).
    * Every other call keeps the storefront's own.
    * `deviceLabel` is not sent: register's strict schema refuses it.
  * **Reads**: the sessions are read beside `/auth/me`, not after it (no new waterfall), and only
    with an access cookie. They are personal and never cached (BC-7). If the read fails, the
    section says "We couldn’t load your devices just now. Please try again in a moment." and the
    rest of the page works.
  * **Forms** are one-button `ActionForm`s, PRG without JavaScript. A failure without JavaScript
    comes back with `?form=sessions` and shows as the page's notice, not in the password form.
    `form` is a result parameter, dropped from the address once shown.
  * **Fake**: each sign-in is a session family with its time and `User-Agent`, and a refresh renews
    it. The three routes answer as the backend's: 404 for another customer's id or an unknown one,
    and ending this device's own session clears its cookies. Unlike the API, the fake refuses an
    ended session's access cookie at once; no test relies on either behaviour.
  * **Tests**:
    * unit: device names, the user-agent rule and the handlers;
    * e2e: a phone signed in through the form shows as "Chrome on Android" on the computer's list;
      it is signed out by keyboard, then every other device;
    * the no-JS walk, and axe on the page with its list. No baseline shows the Security page.
* **BC-29** (backend `657f09d`): the customer closes their own account.
  * **Where.** The lead's 12B asks for "a page under /account/…", and the handoff for the Security
    page's last section; both are done.
    * The Security page ends with "Close your account": the handoff's paragraph and a link, "Close
      my account".
    * The page `/account/security/close` holds the form. The account nav stays on Security, and
      the WhatsApp button avoids it (D67).
  * **The form**, in the handoff's words:
    * "Type CLOSE MY ACCOUNT to confirm". Any case, spaces trimmed and collapsed; the API's own
      `ACCOUNT_CLOSE_CONFIRMATION` is sent. Anything else says "Please type CLOSE MY ACCOUNT to
      confirm."
    * "Your password", then "Close my account" (the destructive button) and "Keep my account"
      (ours).
  * **The code way.** Only while `/version` reports live codes (RULES §3.3), "No password on your
    account?" (ours) offers "Send me a code":
    * a code with purpose ACCOUNT_CLOSE goes to the account's phone, else its email;
    * then "We’ve sent a code to {destination}. Enter it below to close your account." and a
      "Code" field (`?step=code`, which survives a refused code), and "Send me a new code".
    * The destination is the account's own, shown in full on the shopper's own page; no text
      travels in the address.
  * **Refusals keep their words**: 401 `current-password` at the password; 400 `otp-code` and 429
    `otp-attempts` at the code; 429 `rate-limited`; 404 `unavailable`. A password sent for an
    account that has none (422 `field: password`) says:
    * with codes live, "This account has no password. Please use “Send me a code” below." (ours);
    * without codes, `unavailable`, since such an account cannot be closed online then.
  * **After `{closed: true}`** the API's `Set-Cookie` (cleared cookies) is relayed, and the shopper
    lands on `/account/closed`:
    * the heading "Your account is closed", then "Thank you for shopping with ClearWood." (the
      handoff's words);
    * then what was removed and what was kept, as the lead asked: "We’ve erased your name, email,
      phone number, password, addresses, wishlist and cart. Your past orders and their invoices
      are kept, as Indian tax law requires." (ours, from the handoff's paragraph);
    * "Continue shopping".

    The page needs no session (the proxy lets `closed` through like the sign-in pages) and reads
    nothing. That way the home page, which the handoff names, stays as cached as it was: a notice
    there would make it render per request. With JavaScript, the page also forgets this browser's
    session hint and counts, as sign-out does (D56).
  * **Fake**: `POST /auth/me/close` as the backend answers it:
    * the strict schema first;
    * 422 `field: password` for an account with no password, 401 for a wrong one;
    * the code path checks the destination is the account's own (422) and the ACCOUNT_CLOSE code;
    * then every session ends, and the name, contact, password, addresses and cart go. The orders
      stay. The cookies are cleared.
  * **Tests**:
    * unit: the handler (the words, the password, both refusals for an account with no password,
      a limit, the cleared cookies, the code way and its refusals);
    * e2e: a keyboard walk by password with each refusal in place; a no-JS walk by code; signed
      out afterwards, and the old details sign nobody in;
    * axe on the close page and `/account/closed`; `otp-off` offers no code.
* **BC-43** (raised here as "BC-40"; the register's id since backend Phase 3, D78): `CustomerDto`
  does not say whether the account has a password.
  * So the close page offers the code beside the password (above).
  * So the Security page cannot offer a first password to an account without one. The backend
    already allows it: `changePassword` skips the current password then
    (`customer-auth.service.ts:773-790`). But the page's form says "Current password", and A-001's
    claimed sign-in tells that shopper to "choose a new one in Security".
  * The ask: a `hasPassword` flag on `CustomerDto` (or `/auth/me`). With it, the Security page says
    "Choose a password" with no current-password field, and the close page offers only the way
    that works. Until then a passwordless shopper types anything as the current password, or
    uses "Forgot your password?" while mail is live.

## D76 — Proved on the real API (Prompt 12B: fidelity, BC-28, Phase 1 and Phase 2)

* **Fidelity** (`npm run fake:fidelity`, 12A A3) against the local API at backend `a143814`.
  * **First run**: 39 steps, 13 with differences (126 in all). The fake was wrong in seven places;
    each now answers as the API does:
    * the product page's price breakdown had an old `placeOfSupply` (`stateCode`,
      `isInterState`, `source`). It is now the engine's `PlaceOfSupply` (`sellerStateCode`,
      `buyerStateCode`, `isIntraState`, `isFallback`), without the cast that hid the difference;
    * breakdown lines had no `hsnCode`, and components no `sourceId` or `meta` (a delivery rate's
      `{zone, method, etaMinDays}`);
    * the total's rounding was not a component (`ROUNDING`), as the engine's is;
    * **free delivery**: the fake added a zero `SHIP_FREE` component. The engine adds a rate only
      when it charges (`pricing.engine.ts:673`), so on the real API the cart's summary never
      says "Delivery: Free". D53's rule is "Free" only from a component, and the storefront is
      unchanged; now the fake agrees. The cart e2e asserts no delivery row above the threshold,
      and the four cart baselines (`cart` and `cart-issues`, 1440 and 390) lose that one row.
      Each was compared with its old image first.
    * register answered `isNewAccount`, which the API's register does not;
    * a validation error's `details[]` lacked `location` and `code`;
    * a placed order's `breakdown` was `{}`; it is now the checkout's frozen breakdown.
  * **Data, not contract.** Values that come from the data or the configuration are listed where
    the comparer ignores their enum members (`DATA_ENUMS`, `scripts/fake-fidelity/scenario.ts`):
    * seller and buyer state codes;
    * an image's rendition labels and formats (the fake makes a subset of the API's);
    * which components a total has;
    * a delivery zone's code.

    A product's JSON-LD (schema.org content built from its data) is skipped as a whole subtree
    (`ignorePaths`).
  * **Phase 2 routes in the scenario**:
    * the placed order cancelled, then a second cancel refused (BC-9);
    * the sessions listed, one ended, an unknown one 404, the rest ended (BC-27);
    * a close refused for a wrong password, then the account closed, after which `me` and a
      sign-in are refused (BC-29).

    **50 steps, 0 differences.** The real side's shopper ends closed, so a run leaves no account
    behind.
  * **Wired into e2e:real**: `e2e-real/fidelity.spec.ts` starts the fake on :7996 (a developer's
    fake e2e may hold :7998) and fails on any difference.
  * **BC-44** (optional; raised here as "BC-41", the register's id since backend Phase 3, D78):
    when delivery is free, the breakdown says nothing. A zero-amount SHIPPING component (or a
    flag) would let the summary say "Free" honestly; until then it shows no delivery row.
* **BC-28** (backend `41903e2`): the development outbox in e2e:real.
  * The local API runs with `DEV_OUTBOX_ENABLED=true`. The stack script does not pass it yet
    (AG-3, D71); this session's API was started with it.
  * **Why a switch is needed.** The storefront hides reset and code sign-in while `/version`
    reports the `log` drivers (RULES §3.5, D65), so the outbox alone could not prove them through
    the pages.
    * `CLEARWOOD_DEV_OUTBOX=1` makes mail and codes count as live (`outboxCounts`, read at request
      time by `getCapabilities` and by the proxy's `otpLive`).
    * Only for a loopback API whose `/version` says it is not production.
    * In production it can never apply: the API refuses to start with its outbox on, and a remote
      or production API never counts.
    * Documented in `.env.example` as tests only; absent from the deploy example.
  * **e2e:real starts the same build twice**:
    * :3101 as a shopper sees the `log` drivers: D65's 404 on `/account/otp`, no reset form, and
      the contact-change refusal;
    * :3102 reading the outbox (`stack.mjs outbox`: it waits for :3101's build and never copies
      files that server is reading; the `real-outbox` project).
  * **`outbox.spec.ts`** (six tests) proves:
    * forgot and reset with the emailed token, after which the new password signs in and the old
      one is refused;
    * a code sign-in that makes an account;
    * a code that claims an unproven account (A-001 `claimed`: its words, and the old password
      refused);
    * wrong codes that spend a code, and a second code's that use up the hour's guesses (A-002:
      OTP_ATTEMPTS_EXCEEDED, then OTP_RATE_LIMITED, each in its words);
    * a new email saved only with its code (A-001, CONTACT_CHANGE);
    * an account closed with a code (BC-29).

    Every address is a fresh one: the API allows 5 codes an hour per destination, 45 s apart
    (OTP_RESEND_COOLDOWN_SECONDS), and two codes' worth of wrong guesses an hour. The A-002 test
    waits on those clocks (about two minutes). Asking again within the 45 s answers 429
    `OTP_RESEND_TOO_SOON`; the storefront said it in its general 429 words ("That was a lot of
    tries in a minute. Please wait a moment and try again."). 13A gave it its own words, with
    the API's seconds (D82).
* **Phase 1 on the real API** (12B-1's items, D70):
  * **Proved**:
    * A-001: the claimed sign-in and the contact-change code step (outbox, :3102), and the refusal
      with codes off (:3101);
    * A-002: OTP_ATTEMPTS_EXCEEDED and OTP_RATE_LIMITED (the hour's guess budget), each in the
      storefront's words (outbox).
  * **Not reproducible locally**, each said by the fake e2e and unit tests:
    * A-001 PASSWORD_REQUIRED: the register form always sends a password;
    * A-003 CHECKOUT_PLACEMENT_IN_PROGRESS and PLACING: needs a second key racing the API's
      placement lock; the storefront sends one key per form, and the triple submit in e2e:real
      proves it gets one order;
    * A-004 COUPON_NOT_ACTIVE and A-005 COUPON_NOT_ELIGIBLE: need the admin to change a coupon
      between review and place;
    * A-006 VARIANT_OPTIONS_MISMATCH: needs option ids that do not belong to the variant, which
      the product page never sends;
    * A-016 ORDER_CHANGED on a cancel: needs an online payment landing during the cancel (Prompt 13).
  * **A-039** (backend `3fab82c`): e2e:real's checkout cancels its COD order from the cancel page
    (BC-9). The product's stock, read from its product page, comes back to what it was before the
    order (first run: "arjun-wingback-lounge-chair back to 6 on sale"). This replaces the run's
    old "is not returned" line.
* **Phase 2 on the real API** (e2e:real; :3101 unless marked):
  * BC-4: no header link relies on `/c/`.
  * BC-9: the cancel page, then a second cancel answered 409.
  * BC-26: the merge said once, from the sign-in's own report.
  * BC-27: the API recorded "Edge on Windows" for the storefront's sign-in and "Chrome on Android"
    for a phone's; one signed out, then every other.
  * BC-29: closed by password; closed by code on :3102.
  * BC-30: the confirmation shows the session's order.
  * BC-33 and BC-36: "Change" patches the same session and brings the note back.
  * BC-37: the panel's `limit` and `address` codes.
  * D65: `/account/otp` is a 404 with codes off.
  * Not checked on the real API:
    * BC-35 and BC-38: their settings are absent on the local stack, and the storefront rightly
      shows nothing (the fake's `shop-settings` project proves both on);
    * BC-31 CONTACT_REQUIRED: the form always sends both, so it is unreachable;
    * BC-34 with content: needs FIDELITY_REAL_FIXTURE, and there is no shipped, invoiced order
      locally.
  * **e2e:real**: 49 tests (41 at Prompt 11; 12A could not run it). The customers a run leaves
    are printed, and the BC-29 tests close theirs.
  * **e2e:dev**: 6 tests. The account walk signs back in after its sign-out, closes its customer
    through `/account/security/close` and loads `/account/closed`: both new pages log nothing on
    `next dev`, and the run leaves no customer.
* **BC-5 proved on this machine** (`scripts/e2e/ssr-token-proof.mjs`, loopback only).
  * **Setup**: a second API on :7187 from the same backend checkout, started by a session script
    (never committed, no secret printed) with:
    * its own Redis key prefix (its own buckets);
    * `RATE_LIMIT_MAX=20` a minute and no reconcile timer;
    * the same `INTERNAL_SSR_TOKEN`.

    The proof serves the production build twice against it: :3103 with the token, :3104
    without. After a fresh window, it sends 40 distinct uncached searches (each render asks the
    API) through each server. It reads the API's own count (`RateLimit: … remaining=…`) before
    and after.
  * **With the token**: 40 renders, 40 answered; the API's count for this machine went 19 → 18,
    and the one counted was the probe itself.
  * **Without it**: 40 renders, 18 answered, 22 refused; the count went 18 → 0, and the next
    request was a 429.
  * **The header from a browser** at the storefront's `/api`: 404, never forwarded (200 without
    it).
* **UX_AUDIT_12 finding 26** (the real renditions): 446 images on the local stack at 390 and
  1440 (DPR 1 and 2), 0 stretched. Cards, listings, thumbnails and the product page at DPR 1 are
  never enlarged. 11 are enlarged past 1.1×:
  * the home's full-width blocks: the API's largest rendition is LARGE (1024 px);
  * a phone's portrait crop of a landscape image;
  * the product page's MOBILE (750 px) and LARGE at high DPR.

  BC-11's tiles are sharp at every width by the numbers; no page on the local stack draws an
  imaged tile. Details in `docs/UX_AUDIT_12.md`. **The renditions ask** (raised here as "BC-42";
  not in the register yet, the lead is registering it, D78): a rendition of at least 1920 px
  (ideally 2560) for full-bleed slots and a larger MOBILE (about 1080 px); and, for the admin, a
  portrait `mobileMediaId` on each hero slide.

## D77 — The register, the new asks, and what the admin must know (Prompt 12B)

* **One register.** The backend's `docs/BC_REGISTER.md` is the one list of cross-repo asks (BC
  for the backend, AG for the admin). The entries here use its numbers. D13's "BC-11" (the CMS
  DTO export) is now BC-39, as the register calls it (its BC-11 is the tile renditions), per the
  backend's handoff `95ee2bc`.
* **12B's state** (D71's table, then D72 to D76):
  * Built: BC-4, 5, 7, 9, 11, 12, 26, 27, 28, 29, 30, 31, 33, 34, 35, 36, 37, 38.
  * Proved on the real API: all of them except three, each proved by the fake and unit tests
    (D76):
    * BC-31: unreachable from the form;
    * BC-35 and BC-38: their settings are absent locally;
    * BC-34 with content: needs a shipped, invoiced order.
  * BC-8: proved, and `device=ALL` deliberately not used (D73).
  * Still open in the register: BC-14, 16, 17 and 18 wait for decisions; BC-15 is Phase 7, BC-39
    Phase 8, and A-030 Phase 5.
* **New asks for the lead to put in the register** (raised as "BC-40", "BC-41" and "BC-42"; the
  register's ids are in D78):
  * **BC-43**: `CustomerDto.hasPassword`, so Security can offer a first password and the close
    page only the re-authentication that works (D75).
  * **BC-44** (optional): free delivery said in the breakdown (a zero-amount SHIPPING component or
    a flag), so the cart can say "Free" (D76).
  * **The renditions ask** (not registered yet): a rendition of at least 1920 px for full-bleed
    slots, and a larger MOBILE (D76, UX_AUDIT_12 finding 26).
* **For the backend's ADMIN handoff**:
  * **AG-1** (block and unblock, the customer directory) is the backend's and the admin's. A
    CLOSED account has no name or contact there (`closedAt`), and its orders stay, anonymised.
  * **AG-3**: `admin_clearwood/local-stack/stack.ps1 backend` passes neither `DEV_OUTBOX_ENABLED`
    nor `INTERNAL_SSR_TOKEN`. e2e:real needs the first (BC-28), and the storefront's SSR token
    needs the second (BC-5). In 12B the API was started with both by a session script.
  * **Shoppers' cancels** reach the admin with reason CUSTOMER_REQUEST and the shopper's note on
    the order's timeline (BC-9). A paid order's refund is recorded by the API (none yet: cash on
    delivery only).
  * **Settings** the storefront reads when the admin sets them, absent on the local stack today:
    `checkout.assisted_enquiry_form` (the panel's enquiry, BC-35) and `shipping.typical_eta_days`
    ("Usually delivered in …", BC-38).
  * **Media**: a portrait `mobileMediaId` on each hero slide (finding 26).

## D78 — One id, one meaning: the register's ids for 12B's asks (Prompt 13A, item 2)

* **The register decides ids.** The backend's `docs/BC_REGISTER.md` is the one list of BC and AG
  ids (backend AUDIT A-157). Its Phase 3 version, not on the backend's `origin/main` yet (the
  lead's note of 2026-12-07), numbers the three asks 12B raised under local names:

  | Raised in 12B as | Register id | The ask                                                                              | Backend phase                      |
  | ---------------- | ----------- | ------------------------------------------------------------------------------------ | ---------------------------------- |
  | "BC-40"          | **BC-43**   | `CustomerDto.hasPassword` (D75)                                                      | Phase 3                            |
  | "BC-41"          | **BC-44**   | free delivery said in the breakdown (D76)                                            | Phase 8                            |
  | "BC-42"          | pending     | a rendition of at least 1920 px for full-bleed slots, a larger MOBILE (D76, UX_AUDIT_12 finding 26) | the lead is sending it to Phase 3 |

* **Renamed in place** where the names were current: D75 – D77, UX_AUDIT_12 finding 26 and its
  notes, PROGRESS's 12B entry and the prompt index. Each keeps the local name once, in quotes, so
  older notes can still be followed. The register's own BC-40, BC-41 and BC-42 are other asks, so
  from now on this repository writes register ids only. An ask without one is named in words
  ("the renditions ask") until the lead registers it.
* **To re-check** once backend Phase 3 is on its `origin/main`: these three rows in its
  `docs/BC_REGISTER.md` (read from the backend's checkout only; nothing is fetched from here).
  It is Step 0 of Prompt 13B.

## D79 — The review of 12B, and its fixes (Prompt 13A, item 1, 2026-12-07)

* **The review.** An independent review agent read `d07b78e..f4791bd` (12B-1 and 12B, 39
  commits) for correctness, security, the no-JavaScript paths, accessibility and budgets. It
  found nothing in:
  * the SSR token: only `sendFromServer` and `proxyGet` send it; `personalRequest` never does; it
    is never `NEXT_PUBLIC_` or serialised; the rewrites refuse it from outside; nginx clears it;
  * caching: personal calls are `no-store`; no customer route has a cache policy;
  * `CLEARWOOD_DEV_OUTBOX` (loopback and a non-production `/version` only), the User-Agent
    (sign-in only), CSRF and input checks, the cancel route, the close page's cookies,
    accessibility and budgets.
* **Five findings**, each fixed in its own commit with a test that fails without it:

  | # | Severity | Finding | Fix | Commit | Test |
  | - | -------- | ------- | --- | ------ | ---- |
  | 1 | medium | Without JavaScript, a refused "Send me a code" (429 `OTP_RESEND_TOO_SOON` within 45 s, or `OTP_RATE_LIMITED`) left the close page's code step: the code already out could not be typed in | `OTP_RESEND_TOO_SOON` opens the step (that code still stands); the step's form sends `step=code`, so any other refusal comes back to it | `a3440cc` | `forms.test.ts` |
  | 2 | low | Every 409 `ORDER_CHANGED` on a cancel was said as A-016's payment, above an order that could no longer be cancelled; the API answers it for any lost race, a dispatch too | `cancelNotice`: the payment's words only for a paid (`CAPTURED`), still cancellable order; a change that ended the cancel says why; any other change, "We couldn’t do that just now" | `0652970` | `account.test.ts` |
  | 3 | low | `/account/closed` was a valid sign-in `next`: a crafted link greeted a signed-in shopper with "Your account is closed" and cleared their hints | refused like sign-in's own pages, as written and decoded | `219efbd` | `account.test.ts` |
  | 4 | low | The cancel and close pages dropped a sign-in's welcome (A-001's claimed-account notice with it), and the header never counted the customer's lists | both pass the welcome and `signedIn` to `PageNotice` | `61fb0a0` | e2e `account.spec.ts` |
  | 5 | high, outside the range | The production nginx site answered 404 for every `/_cw/` path, written before the forms existed: every form (sign-in, the cart without JavaScript, checkout, the account, 12B's cancel, sessions and close, the invoice) would have failed in production. Found in 13A's own reading too | a regex location for the forms' families (`src/proxy.ts` `FORM_HANDLERS`) before a plain `/_cw/` 404; `verify-production.sh` checks a form answers; DEPLOY.md says which `/_cw` paths are public | `0eb2e17` | `scripts/deploy/nginx.test.ts` |

* **Real-API proof** (at this prompt's STACK GATE): 1 through the outbox (`OTP_RESEND_TOO_SOON`
  on the close page). 2 cannot be raced on the real API (like A-016); its unit test and the fake
  e2e hold it. 5 is proved by its test and on the first deploy by `verify-production.sh`.
* **Pushed** (the first of 13A's two pushes, fast-forward, `origin/main` an ancestor):
  `d07b78e..c33b85f`, 45 commits (12B-1, 12B, the five fixes and this entry), after `npm run
  verify` against the fake API (558 tests in 69 files, 8/8 gates, `/` 146.6 KB) and `npm run e2e`
  (281 passed; `--workers=2` on a machine shared with the admin's test pass, D66). A first run
  with the default workers lost 4 tests to the load (browser contexts timing out while being
  set up, the fake API's connections reset) and was not counted. A push deploys nothing.

## D80 — The public shipment-tracking page (Prompt 13A, item 3)

* **The route** (backend `550a715`, `29227b1`; BC-32): `GET /track/shipments/{awb}`. The params
  are checked first (`z.string().trim().min(3).max(60)`, 400), then its own limiter
  (`shipment-track`, per client: 429 `RATE_LIMITED`), then 404 for a number it does not know.
  * **It does not answer `ShipmentTrackingDto`.** `trackByAwb` answers `toPublicTrackingDto`
    (`shipment.service.ts`): `{awbNumber, status, courierName, estimatedDeliveryAt, deliveredAt,
    timeline[{status, description, location, occurredAt}]}`. No shipment number, no shipped date
    and no items: "nothing that identifies the buyer". The prompt's list (items, the shipped
    date) is the account's route. The page shows what this one gives and nothing more.
  * Its OpenAPI says `anyObject` and `shared` has no type for it, so the shape is checked at the
    boundary (`publicTrackingOf`). **Ask for the lead** (no register id yet): a shared
    `PublicShipmentTrackingDto` with its OpenAPI schema.
* **The page**: `/track-order/shipment`, under `/track-order`. Its layout hides the floating
  WhatsApp button (D67), and the reserved root already covers it. The blueprint (N.6) had
  `/track-order?awb=`; a page of its own keeps the two forms apart. `/track-order` links to it
  ("Have a tracking number from the courier? Track a shipment"), and an email that links a
  tracking number should use `/track-order/shipment?awb={awb}`.
  * A GET form (`?awb=`) and a server-rendered answer, the same with JavaScript or without, and
    no script of its own. noindex; rendered per request (`instant = false`), `private, no-store`.
  * **Found**: the status in D62's words, the courier, then "Delivered" with its date, or
    "Expected" only while the parcel is on its way (never for a cancelled, returning or lost
    one). The events follow, oldest first as the API sends them, in its customer-visible words.
  * **At the field** (`aria-invalid`, the words as the field's description, and the keyboard
    on it): a malformed number, checked before any call against the API's own rule (the unit
    test proves no request is made); and a number the API does not know.
  * **Above the form** (`role=alert`): the 429 in BC-32's words ("That was a lot of tries in a
    minute. Please wait a moment and try again."), and the API down or slow in the error
    matrix's words (`describeError`: "Something went wrong on our side. It isn't you. Please try
    again in a moment.").
* **One budget per shopper** (D81): the server's lookup goes through the personal client with
  `anonymousSession`: no cookie, the shopper's `X-Forwarded-For`, never the SSR token, because
  `shipment-track` counts per client and the token never exempts a named limiter. There is no
  browser lookup: the browser only loads the page.
* **The answer store** (D61's, one process): a found answer's words for two minutes, by its
  tracking number, at most 500. A reload, the back button or the same link twice costs neither
  the shopper's budget nor an API call. The answer is the public one, the same for anyone who
  has the number, so it may serve any shopper; a miss, a refusal or a failure is never kept.
  DEPLOY.md's one-process note says so.
* **The fake API** answers the route as the backend does: the params check (400), a fixture
  shipment or 404, `RATELIMITED` → 429, `UNAVAILABLE` → 503. Fixture shipments: `FX000118IN` on
  its way, `FX000123IN` delivered. The fidelity scenario asks for an unknown number (404 on both
  sides, fake against fake: 55 steps, 0 differences).
* **Tests**: unit (`shipment.test.ts`: the rule, the boundary, the view, the words, the read as
  the shopper, the store); fake e2e (`track-shipment.spec.ts`: found and delivered without
  JavaScript, each refusal at its place with the focus, the keyboard path, axe in four states,
  390 and no overflow at the 12 widths, the budget); `e2e-real/track-shipment.spec.ts` at the
  STACK GATE.
* **Sizes**: the page carries 143.4 KB of JavaScript (gzip), below `/` (146.6 KB), with 15.0 to
  15.8 KB of HTML.

## D81 — One rate-limit budget per shopper (Prompt 13A, item 4: Prompt 14's item 1, BC-5's second half)

* **Why.** The API's named limiters count per client (backend `authRateLimit.ts`: by IP, by IP
  and identifier, or by the shopper with the IP as the fallback). The SSR token exempts only the
  global limiter, never a named one (`rateLimitKeys.ts` `isTrustedSsrRequest`, BC-5). A
  server-side call that does not carry the shopper's address counts in the storefront's own
  bucket, and one shopper spending it locks out every other.
* **The audit**: every server-side call to a route with a named limiter. The registry's
  `rateLimit` is the list (`coverage:check` holds it to the backend's inventory).

  | Route (limiter) | Server-side caller | The shopper's address |
  | --------------- | ------------------ | --------------------- |
  | `POST /checkout/init` (`checkout`), `POST /checkout/{id}/place` (`checkout-place`) | checkout's handlers (`checkout/forms.ts`) | personal client |
  | `POST /orders/track` (`order-track`) | tracking without JavaScript (`track.ts`), a guest's confirmation | personal client, anonymous |
  | `GET /track/shipments/{awb}` (`shipment-track`) | the shipment page (D80) | personal client, anonymous |
  | `POST /auth/register`, `/login`, `/otp/request`, `/otp/verify`, `/forgot-password`, `/reset-password` (`customer-*`) | the sign-in forms (`account/forms.ts`) | personal client |
  | `POST /auth/change-password`, `/auth/me/close` | Security, the close page | personal client |
  | `POST /cart/coupon` (`cart-coupon`) | the cart without JavaScript (`cart/forms.ts`) | personal client |
  | `POST /cart/items` (`cart-write`), `POST /auth/refresh`, the product view, the pincode lookup, `POST /enquiries` | the browser only, through `/api` (nginx adds the address) | not sent by the server |
  | `POST /checkout/verify`, `POST /pricing/validate-coupon` | never (a gate; unused) | — |

  Every server-side call already went as the shopper: the personal client forwards
  `X-Forwarded-For`, never sends the SSR token, and is the only server code that may reach
  these routes. Nothing needs an ask.
* **Two fixes, so it stays that way**:
  * **Nothing else may send them.** The anonymous senders (`sendFromServer`, so `serverGet` too,
    and the proxy's `proxyGet`) now refuse any endpoint with a named limiter, before any cache
    or request. They carry the token and no address, so such a call would be the shared bucket
    by construction (`server.test.ts`).
  * **The chain survives what a client writes.** nginx appends the real client to whatever the
    client sent (`$proxy_add_x_forwarded_for`). The personal client dropped the whole chain when
    any entry was not an address (a proxy's `unknown`, a port) or when it ran past 512
    characters, and the API then counted that shopper in the storefront's bucket. Now each entry
    is kept if it is an address (`node:net` `isIP`), the nearest ten (`forwardedChain`,
    `personal.test.ts`). The API reads the chain from its right, so what a client puts on the
    left was never trusted and still is not.
* **What it relies on**, now in DEPLOY.md step 4: nginx's `X-Forwarded-For
  $proxy_add_x_forwarded_for` (and `X-Real-IP`) on `/`, `/api/` and the forms' location, and the
  API's `TRUST_PROXY=loopback` (`verify-production.sh` warns otherwise). With `false` every
  shopper is nginx or the storefront.
* **Without nginx** (development, the e2e servers) Next.js fills a missing `X-Forwarded-For`
  with the TCP peer (`base-server.js`: `??= socket.remoteAddress`), this machine, so every
  shopper there shares one bucket. Only nginx's chain tells them apart.
* **The proof** waits for the STACK GATE: `scripts/e2e/per-shopper-proof.mjs` against a second
  API on :7188 (a session script, never committed). That API runs with `TRUST_PROXY=loopback`,
  its own Redis prefix and `AUTH_RATE_LIMIT_MAX=3` a minute. Two shoppers, as nginx would pass
  them (203.0.113.10 and .20), ask the server-rendered shipment page: with the address, A past
  the limit and then B; without it, the same.

## D82 — The small open items (Prompt 13A, item 5)

* **`OTP_RESEND_TOO_SOON`** (429, `details.resendAfterSeconds`): asked for a new sign-in code
  inside the API's resend wait (45 s locally), the shopper read the general 429 words ("That
  was a lot of tries in a minute…"). It has its own words now: "Please wait 31 seconds before
  asking for another code." with the API's seconds (1 to 3600, as given), else "Please wait a
  few seconds before asking for another code."
  * The seconds travel as `?wait=` beside `problem=otp-resend` without JavaScript, and in the
    answer's words with it (the island's JSON). `PageNotice` drops `wait` from the address too.
  * Where it is not a problem it still is not: the close page treats it as a code already out
    (D79, finding 1), and the contact-change step as before (D70).
  * Tests: `account.test.ts` and `forms.test.ts`; on the real API, the outbox test "a new
    sign-in code asked at once" at the STACK GATE.
* **UX_AUDIT_12 rows 19, 20, 23, 24 and 27** (rows 17, 18, 21 and 22 stay with Prompt 14: a
  decision, the owner's logo, the copy pass). Each has its own commit and a test that fails
  without it. A baseline moved only after its old and new images were compared; the 1%
  tolerance had hidden some of these changes, so the affected images were re-recorded on purpose
  and diffed region by region.
  * **19, the badge's digit** (`2189ba2`): `--text-micro` (12 px) instead of 11 px; the 18 px
    pill holds "42" and "99+" unclipped (e2e). Images: `cart-1440`, `cart-issues-1440`,
    `wishlist-1440`, an 8 × 10 px box each.
  * **20, the text tiles' label** (`73970b1`, `32cfc55`): `text-body-lg` (18 px at 1440, about 17
    at 390) instead of an arbitrary 17 px, on the home's text cards and the CMS block's.
    Images: `mini-cart-1440` and `-390` (the dimmed page behind the drawer), `home-1440` and
    `-390` (four labels).
  * **23, the floating button on the cart** (`be8b80b`): below 1024 the cart's summary runs full
    width and the button sat over its amounts (the old `cart-390` shows it over a price). The
    summary carries its own "WhatsApp us", so the button steps aside while the page has one
    (`[data-fab]:has([data-cart-summary])`, CSS only); an empty cart and 1024 and wider keep it.
    Images: `cart-390`, `cart-issues-390`.
  * **24, the 404's late element** (`7ef98af`): measured frame by frame. The page streams, and
    the browser painted while the parser was past the navigation's long markup (its panels) but
    before the header's icons. The navigation took their 200 px, then shrank, and its centred
    row jumped 100 px (0.0032 of the 0.0036). From 1024 the bar is a grid whose last track is
    the icons' own width (four 44 px links, 11rem); it exists before they do. The 7 px font
    swap that remains (about 0.0004) is the fallback metrics' to keep small. No image moved.
  * **27, the stock word in the sticky bar** (`cd29505`): the bar says the chosen option's stock
    beside the price, in short forms of the panel's words; the words live in its lazy chunk, and
    the product page stays 149.6 KB. Images: `pdp-in-stock-390`, `pdp-made-to-order-390`.
  * **Found on the way** (`83f712e`): `account-home-1440` still drew the floating button that
    D67 (12A) took off `/account`; 12A re-recorded the phone baselines only. Re-recorded after
    comparing.
  * Not moved, after comparing: `checkout-placed-390` (the masked order number's width changes
    every run) and `pdp-out-of-stock-390` (7 px of noise on its last row).

## D83 — The plan after 12B: the cash-on-delivery shop first (Prompt 13A, item 6)

* **The lead's decision (2026-12-07)**: the shop that runs today, cash on delivery and manual
  shipping, is finished first; the integrations (Razorpay, Shiprocket) come last, after the
  backend's Phases 9 and 10. The backend's Phase 3 is re-scoped to the cash-on-delivery shop (COD
  caps, COD collected and offline COD refunds, GST credit notes, settings, placement, the
  worker); its Razorpay work moves to Phase 9.
* **Prompt 13 is split** (`docs/prompts/PLAN-NEXT-PROMPTS.md` §1j; the old draft
  kept, marked SUPERSEDED, for its inputs):

  | Prompt | Scope | Runs after |
  | --- | --- | --- |
  | 13A (done) | 12B reviewed and pushed (D79), the register's ids (D78), the public shipment page (D80, the old 13's item 4), one budget per shopper (D81), the small items (D82), this plan | the fake API now; its real-API runs at the lead's STACK GATE |
  | 13B | COD caps and their words, the refund state (A-078), the place replay and reset (A-080), BC-43 `hasPassword`, A-076's re-pin, GST credit notes, guest verification before COD only if Phase 3 asks for it (the old 13's item 2) | the backend's Phase 3 |
  | 13C | manual shipping in words (RTO, LOST, cancellations; one "Expected" rule for the account's order page and the shipment page), shoppers' returns (A-047, A-017's `COMPLETING`; the old 13's item 3) | the backend's Phases 4 and 5 |
  | 14 | hardening and a cash-on-delivery launch rehearsal; its header lists what 12A and 13A took | the backend's Phases 6 and 7 |
  | 15 | online payment (the old 13's item 1), A-016's late-payment words, the cancel page's refund, D79's `cancelNotice` proved on the real API | the backend's Phase 9 |
  | 16 | the courier's detail behind the shipment page and the account's shipments, NDR, the shared `PublicShipmentTrackingDto` ask (D80) | the backend's Phase 10 |

* **Every draft stays a draft**: the lead finalises each from the backend `main` of its day. Each
  starts with a Step 0: the runs the previous prompt owed, the register re-checked (register ids
  only, D78), the re-pin (the backend's `main` clean and equal to `origin/main`; never a branch).
* **13B's Step 0** carries whatever 13A's STACK GATE could not run (`docs/PROGRESS.md` says which).
  At 13A's STACK GATE (asked once, 2026-12-07) the lead was not available to answer, so the
  stack was never confirmed free and none ran: `npm run e2e:real` (the shipment page, D79's
  close step, D82's words), `npm run e2e:dev` and D81's per-shopper proof are all owed.

## D84 — 14A Step 0: the STACK GATE unanswered again; the runs stay owed to 13B

* **Asked once** (2026-12-07, at the start of 14A): the lead was not available to answer, so the
  local stack was never confirmed free and nothing ran against it: no `e2e:real`, no `e2e:dev`, no
  second API, no outbox read. The API on :7181 (12B's, dev outbox on), the admin's :3000 and the
  user's :3001 were left running; backend Phase 3's :7188 was never touched.
* **Owed to 13B's Step 0** (unchanged from D83, plus 14A's final code): `npm run e2e:real` (the
  shipment page, D79's close step, D82's words), `npm run e2e:dev`, and D81's per-shopper proof.
* **The proof's second API moves to :7187** (`16a045e`): :7188 is backend Phase 3's own API, so
  `scripts/e2e/per-shopper-proof.mjs` now defaults to :7187 and refuses :7188 outright (exit 2,
  verified), and the session's start script follows. Its expectation is D81's: with the shopper's
  address, shopper B is still answered after A reaches the limit; without it, B is refused too.

## D85 — The width matrix: every route at 12 widths, measured (Prompt 14A, Q1)

* **The tool** (`58d96a1`; `ux/capture.ts`, `ux/states.ts`, `ux/matrix.spec.ts`,
  `ux/matrix-cms.spec.ts`, `playwright.ux.config.ts`, `scripts/ux/gallery.mjs`; `npm run
  ux:matrix`, `npm run ux:gallery`): 74 states on 39 routes (and the branded 404) at RULES' 12
  widths, signed out, signed in and without JavaScript: 1,869 captures. It runs on the fake e2e
  stack (the same ports, so never beside `npm run e2e`); `UX_ONLY` / `UX_REDO` select states.
* **Each capture is measured as well as photographed**: overflow, clipped and covered text and
  controls, targets under 44 px, type under 12 px, raw API values, money and dates out of form,
  layout shift, a blank `main`, the heading order, axe with JavaScript. The gallery
  (`.artifacts/ux-14a/index.html`, git-ignored) is route × width, each cell its screenshot and
  problems.
* **Tool fixes after its first full run**: a target of 43.98 px is 44 (the threshold is 43.5);
  without JavaScript a page's own timers never fire, so the capture waits from the runner; axe
  needs JavaScript and is skipped for the no-JavaScript variant. The fake API gained an unlisted
  piece with a very long name (`fixture-long-name`), resolvable but in no listing.
* **The findings** are `docs/UX_AUDIT_14.md` (28: 9 P1, 19 P2; 27 STOREFRONT, 1 ADMIN); each
  fix has its own commit and a test that fails without it.

## D86 — Lighthouse as a dev dependency; the performance pass (Prompt 14A, Q4)

* **`lighthouse` 13.7.0, exact, as a dev dependency** (the lockfile grows by about 850 lines; no
  runtime code, no route's JavaScript changes): Q4 asks for Lighthouse, and its simulated
  throttling gives LCP, CLS and TBT that repeat run to run on this loaded machine, which the
  browser's own timing in the e2e tests does not. INP needs real input, so the runner
  (`scripts/perf/lighthouse.mjs`) also taps each page in Edge with the CPU slowed 4× on the
  phone and reads the Event Timing API. Edge is launched through `chrome-launcher` (Lighthouse's
  own dependency); nothing is downloaded.
* **Results** (the fake stack's production build, medians of 3; phone = 390 with Lighthouse's
  mobile throttling, desktop = 1440). Two runs: the first before N1's fix (below), the final on
  14A's last code, with the machine busier (Lighthouse's benchmark index 2,000 – 2,900 against
  2,800 – 4,000: the backend's Phase 3 and the admin's pass ran beside it):

  | Page | LCP phone / desktop | CLS | TBT phone | INP phone / desktop (first → final) |
  | --- | --- | --- | --- | --- |
  | Home | 1,217 / 589 ms | 0 | 65 ms | 40 → 64 / 32 → 24 ms |
  | Listing | 933 / 587 ms | 0 | 126 ms | **216 → 176** / 24 → 24 ms |
  | Product | 949 / 599 ms | 0 | 103 ms | 96 → 240 (136 re-measured) / 24 → 48 ms |
  | Cart | 859 / 545 ms | 0 | 101 ms | under 16 / under 16 ms |
  | Checkout review | 775 / 577 ms | 0 | 217 ms | 64 → 80 / under 16 ms |
  | Account | 759 / 649 ms | 0 | 129 ms | 32 → 64 / 32 ms |
  | Shipment page | 859 / 652 ms | 0 | 107 ms | 40 → 64 / 32 ms |

  Every page is inside RULES (LCP ≤ 2.5 s, target 2.0 s; CLS ≤ 0.05; INP ≤ 200 ms). The
  listing's "Filters" on a phone measured 216 ms in the first run: F1's modal made the whole page
  behind the sheet inert in the same task (136 ms median with it, 104 without, five taps each at
  4× CPU), so the page now turns inert in the frame after the sheet has painted (152 ms median
  over seven taps, 176 in the final run); the keyboard wrap (which needs only `data-open`) holds
  from the first frame. The product page's 240 ms in the final run is the busy machine's: nothing
  on its "Add to cart" path changed, and seven taps right after measured a median of 136 ms (136
  – 200). 14B measures it again on a free machine.
* **The enlarged images' cost, unmeasured here**: the fake's images are 16 px squares and the
  local seed's originals 1,200 px, so these LCPs are the page's own cost (HTML, CSS, fonts,
  JavaScript). With real photographs the LCP image decides it, and until the renditions ask
  (D78: not registered yet) lands, the browser downloads 12B's enlargement factors: 1.39× the
  pixels at 1440 DPR 1, 2.78× at DPR 2, the hero 1.76× on phones, the product page 1.44× and
  1.37×. On Lighthouse's mobile throttling (1.6 Mbps) a 200 KB hero photo enlarged 1.76× costs
  about 0.8 s more to arrive, which the home's 1.2 s LCP can absorb under 2.5 s but not under the
  2.0 s target. 14B measures it on the real stack.

## D87 — The copy glossary (Prompt 14A, Q2; UX_AUDIT_12 row 21)

* **`docs/COPY_GLOSSARY.md`**: one word for one thing (Mobile number, Email, Pincode, Sign in,
  Create an account, Code, Wishlist, Save for later, Cart, Cash on delivery, Place order, Track an
  order, Track a shipment, Delivery, Enquire now, WhatsApp us), stock and lead times
  (`leadTimeText`: "about 3 weeks", never "~"), orders, money, dates in IST, refusals and limits,
  and D88's pattern. The admin's content (menus, CMS blocks) is the admin's and not covered.
* **Choices**: "Mobile number" for the shopper's (Phone only for the shop's own); "Enquire now"
  on every button that opens the enquiry form (the backend's CMS lead-form default), "Send
  enquiry" only on the form; "WhatsApp us"; a heart is "Save {name} to your wishlist" so it is
  never taken for the cart's "Save for later"; one 429 sentence (BC-32's); ’ wherever a shopper
  reads.
* **`src/tests/copy-glossary.test.ts`** fails on any known synonym in `src/` (comments, tests and
  the shopper's own pre-filled WhatsApp message excepted).
* **Found by the e2e on the way**: the header's wiring took a heart's piece name from its label
  ("Save " stripped), so the new label made the live region say "…to your wishlist to your
  wishlist". The name now travels as `data-heart-name`.

## D88 — When the API fails: one calm pattern on every page (Prompt 14A, Q6)

* **What the error matrix found** (`.artifacts/b14a/error-probe.mjs`: every page type × the API
  down, 429, 500, 503, a proxy's 413 / 502 (HTML) and 504 (empty) × with and without
  JavaScript): the listing, cart, checkout and account already said so calmly. But **the static
  pages** (home, collections, help) answered a plain-text "Internal Server Error" (500) when the
  API failed while they regenerated, and **every page whose own read threw** (product, search,
  FAQ, CMS and help pages, a collection, a shared list) sent Next's error document: the error
  boundary with JavaScript, **a blank page without it**.
* **Why** (Next 16, Cache Components, probed): an error thrown inside `'use cache'` fails a
  static page's whole regeneration even when the page catches it (`/collections` already caught
  its read and still answered 500); and as D65 found for `notFound()`, a page resuming a
  prerendered shell can only send the error document for anything it throws.
* **Decision.**
  * `cachedRead` never throws an API failure: it returns it as a value kept 15 s (`expire` 300 s,
    Next's minimum for a prerenderable entry), so the API is asked again soon but not on every
    request; `serverGet` / `serverGetOrNull` throw it outside the cache. A bug still throws.
  * **The last answer stands in**: this server keeps each cached read's last answer (on
    `globalThis`, bounded at 500, oldest out) and serves it when a refresh fails within the
    read's own `expire`, so a blip during a background refresh re-renders a page as it was.
    `/_cw/revalidate` forgets the answers of the tags it expires: the admin changed that content.
    The cost: a fresh server process during an outage has no last answers and says it could not
    load, where Next would have kept serving the build's stale page (until its `expire`, then
    the plain 500).
  * **Each page says what it could not load**, server-rendered, inside the shop's frame
    (`LoadProblem`, `PageUnavailable`): "We couldn’t load {these products, this piece, the
    results, the collections, the questions, the help centre, our showrooms, this page, this
    article, this help topic, this collection, this form, this list}" · "Please try again in a
    moment." · Try again (a plain link to the same address, its query kept). A page titled by
    that content is `noindex` while it fails (`UNAVAILABLE_METADATA`). With the resolver down the
    proxy sends any one-segment path to the category route, so it says "this page".
  * `getSettings` answers "no settings" (every switch off) on a failure, as the shell has since
    Prompt 03, so no page fails for want of them. A page that can do without a piece keeps going
    without it; the fallback home says "We couldn’t load the shop" only when none of its
    sections has anything to show. A lead-form page is "not found" only when every source that
    offers forms answered. A 413 on a read is our side's failure; a form's 413 says "That was too
    much to send at once. Please shorten it and try again." (the shop sends no files).
  * **The fake API** gained the matrix's failures (`POST /__control {fail: {match, status |
    'down', body: 'envelope' | 'html' | 'empty'}}`) and answers `PAGE` for a live CMS page, as
    the backend has since BC-19 (it answered NOT_FOUND, so the fake stack reached a fallback the
    real one never does).
* **Tests**: `server.test.ts` (a failure is kept briefly and thrown outside; the last answer
  stands in within `expire` and not after a revalidation), the route's, `errors.test.ts` (413 on
  a read); `e2e/errors.spec.ts`, its own last project (the fake's failure is global): product
  (500 and the whole API down), search (502), a listing (413), collections (429), FAQ (down),
  help (504), a CMS page (503), the home's fallback and the shipment page's 413, each with and
  without JavaScript (20). On a fresh server with the whole API down the home says "We couldn’t
  load the shop" with and without JavaScript (probed; the e2e server always has last answers).

## D89 — Accessibility and touch (Prompt 14A, Q3)

* **axe** on every matrix capture with JavaScript (all 12 widths, signed out and in): 0
  violations.
* **F1, the filter sheet is a modal**: while open with JavaScript it is `role=dialog`,
  `aria-modal`, everything outside it inert (only what it set is released), and Tab wraps inside
  it (inert alone let Shift+Tab leave the page for the browser's own controls). The inert part
  waits one frame (D86).
* **Targets**: the applied-filter chips and "Clear all" (F2), the mini cart's name link (F3) and
  the footer's links (F4, UX_AUDIT_12 row 17: 44 px rows from 1024 too) get 44 px; below 768 the
  hero says "1 / 3" instead of 32 px dots (F10). F5 – F8: the sticky bar's stock word, the
  card's lead time, the announcement and the results' heading.
* **Row 22, `FieldChecks`** (`src/components/ui/field-checks.tsx`, `src/lib/forms/field-checks.ts`):
  with JavaScript the plain forms (sign-in, register, codes, the account's forms, checkout
  details, tracking) check each field as the shopper leaves it, in the glossary's words at the
  field (`aria-invalid`, `aria-describedby`); a submit with problems says them all and focuses the
  first; the browser's own bubbles are off (`noValidate`). Not while a button of the form is being
  pressed: the message line would move the button from under the pointer and lose the click
  (found by the tracking test). Without JavaScript nothing changes.
* **Keyboard alone** (`e2e/keyboard.spec.ts`): browse → a piece → the cart; the cart → checkout
  (cash on delivery) → the order page; an order page → cancel; sign in, create an account, sign
  in with a code; each account page; search from the header; track an order and a shipment.
  Every stop on the way shows its focus ring; the mini cart and the search dialog give focus back.
* **F12, the delivery field is never lost to its live check** (found by gate passes): on a phone
  the first tap on the product page's delivery field could close the keyboard and lose the
  first digits (8 in 8 at first; WCAG 3.2.1), because the field was replaced while its live check
  loaded. Two causes, traced node by node: right after load the buy box shows the sticky bar
  (the main button starts below a phone's fold), and that re-render reached the delivery check's
  Suspense boundary before its lazy island had loaded, so React dropped the boundary's server
  HTML and rendered it afresh, field included; and the hand-over to the island's own field ran
  in a passive effect, a task after the swap. `DeliveryCheck` is memoised (its props never change
  with the buy box's own state), so on a direct load the field stays the server's until the
  island hydrates it in place, as on the desktop; `restoreTouchedFocus`
  (`src/lib/lazy-hydrate.ts`) runs in a layout effect, so where the island does replace a form (a
  visit from a listing shows the fallback first), its own field (the same id) takes the value
  and the keyboard in the same task (`2b7e456`, `7466fd3`). Two phone tests read where the
  keyboard is at the moment of any replacement, in a MutationObserver, which runs before a key
  press can; on the earlier code both fail 10 times in 10. +0.2 KB on the product page
  (149.8 KB), +0.1 KB on `/`.

## D90 — Search engines (Prompt 14A, Q5)

* **The checker** (`scripts/seo/check.mjs`): a production-like build (`.next-seo`, its own site
  URL `https://www.clearwood.test`, served on :3231 against the fake API) read as a crawler: on
  38 routes, a unique title, a description, an absolute canonical, robots, Open Graph, and the
  JSON-LD parsed and compared with what the page shows (the product's name, price and stock, the
  breadcrumb, the FAQ, the site search). `next build` reads `.env.local`, so the build and the
  server set `CLEARWOOD_PREVIEW_TOOLS=0` explicitly (else the prerendered pages say noindex).
* **Found and fixed**: every page shared the shop's name and description as its Open Graph (a
  piece shared on WhatsApp showed "Fixture Furniture Co"), none had `og:url`, a CMS page without
  an OG image had no Open Graph at all (`openGraph: undefined` dropped the layout's), and a
  lead-form page without an intro had no description. `pageOpenGraph` (`src/lib/open-graph.ts`)
  gives each public page its own title, description, address and site name, and a piece its
  image (the backend's Product JSON-LD image). The checker's own text reading (the breadcrumb's
  and the FAQ's `aria-hidden` signs) was fixed in the checker.
* **Result**: 38 routes, 0 problems: 17 public pages indexable with their own title, description,
  canonical and Open Graph; filtered, sorted, paged and search states `noindex, follow`; private
  pages `noindex, nofollow`; the 404 `noindex`. Product (with its Offer), BreadcrumbList,
  FAQPage, CollectionPage, Organization and WebSite (with the search action) match the page.
* **Robots and sitemaps** are the backend's (`/robots.txt`, `/sitemap.xml`,
  `/sitemap-{section}.xml` at its root), rewritten to it by the storefront (`next.config.ts`;
  nginx in production). **Ask** (deploy, 14B): the backend's `SITEMAP_BASE_URL` (default
  `http://localhost:7181`) must be the storefront's public origin, or robots and the sitemap
  index point crawlers at the API.

## D91 — Prompt 14 split: 14A done, 14B after backend Phases 6 – 7

* **14A** (this prompt): the shop that runs today, bug-free and complete in UI and UX on the fake
  API (D84 – D90).
* **14B** (draft `docs/prompts/14-hardening-launch.md`): production limits on the real stack, the
  infrastructure pack, the security review and the launch checklist, after the backend's Phases 6
  and 7. It starts with Step 0 (whatever 13B's could not run) and D86's image cost measured on
  real photographs, and takes D90's `SITEMAP_BASE_URL` ask into its deploy checklist.
* **13B's Step 0** keeps only what did not run: `npm run e2e:real`, `npm run e2e:dev` and D81's
  per-shopper proof (its second API on :7187, D84), now on 14A's code.

## D92 — The pin: backend 07d3c2e (lead decision L1 (13B/14C))

* **Pinned at Step 0.3** (2026-12-09, `0a938d2`): the backend's `origin/main` as it was at Step 0,
  `07d3c2e`, its main checkout clean and equal to it. It holds Phase 3 (`a143814..4ef517f`) and
  the Part A of backend Phases 4 – 5 (`4ef517f..07d3c2e`, pushed at 02:18 while Step 0 waited for
  the locks). Never re-pinned in this session; rows the backend pushes after it are 13C's.
* **What the pin vendors and what Part A adopts**: every contract is vendored (the cash-on-delivery
  and online-payment ones too); Part A adopts the storefront actions of the rows that are about
  neither cash on delivery (D93) nor online payment (Prompt 15): A1 the fake's shapes
  (`8cc47b5`), A2 money (`8419f35`, D94), A3 the cancellation window (`2e91a79`, D95), A4
  `hasPassword` (`0529bf7`, D96), A5 the Phases 4 – 5 rows (D98), A6 their real-stack proofs
  (`754ca95`). L6's documents go to 13C (D97).
* **Two new public routes** (`POST /checkout/{sessionId}/contact/code` and `/contact/verify`):
  cash on delivery's mobile-number step, never called (`coverage:check` lists them as not
  declared).
* **The register** (Step 0.4, the backend's `docs/BC_REGISTER.md` at the pin): BC-43 DONE
  (`66d7056`, A4); BC-44 open (backend Phases 4 – 5); the renditions ask (D78) is **BC-46** and the
  shared shipment DTO ask (D80) is **BC-47**, both open for backend Phases 4 – 5.
* **Rows by commit** (the handoff's §3 rows newer than `a143814`): money `430edee` (A2); the window
  `d62f98f` (A3; its COD fee and RAZORPAY `DISABLED` parts are D93's and Prompt 15's);
  `hasPassword` `66d7056` (A4); cash on delivery, vendored only: `b08b7bd`, `ec1bd75`, `6406e17`;
  online payment, Prompt 15's: `db9723e` (`OrderDto.refund` and its words), `14b3878` (the place
  replay and its reset), `d363c78` (verify), `cc51d87` (the refund state from `paymentStatus`:
  refunds follow online payment under D93).

## D93 — No cash on delivery (lead decision L2 (13B/14C); the owner's decision of 2026-12-09)

* **The owner's decision**: the shop will take online payment only. 13B builds nothing for cash on
  delivery: no COD fee, caps or the words for their codes, no mobile-number code step, no COD
  refund words, no COD confirmation-email line, no new COD tests. Phase 3's COD rows are vendored
  by the pin, never adopted.
* **Nothing that exists for it changes**: the checkout's COD path and its words, the cart's and
  the product page's cash-on-delivery lines, the assisted-order panel and their tests stay as
  they are: on the local stack they are how orders get placed (this repository's e2e:real, and
  the backend's and the admin's runs of it) until online payment exists.
* **Prompt 15 replaces them**: checkout pays online only, and every cash-on-delivery word leaves
  the shopper's pages (cart, product page, checkout, confirmation, order page, cancel page)
  (`docs/prompts/15-online-payment.md`). Until it is live the shop takes no real orders
  (`docs/prompts/PLAN-NEXT-PROMPTS.md`).
* **13B re-scoped and done** (`docs/prompts/13b-cod-contract.md`): what its draft held for cash on
  delivery is dropped; what was not about it is done (D94 – D98) or moved (D97, 13C; Prompt 15).

## D94 — Money (lead decision L3 (13B/14C), A-076)

* **The storefront computes no money**: every figure it shows is one the API returned. `splitGst`
  has no use in `src/` (only the vendored `money.ts` defines it); nothing needed `gstOnTaxable`.
* **The fake moved with A-076** (A2, `8419f35`): tax per head (CGST and SGST halves, or IGST) on
  each line, the order's tax the sum of the rounded heads, `engineVersion` 3; a placed order
  keeps its heads. ₹18,999 is ₹2,898.16 of GST per head where one rounded total said ₹2,898.15
  (`scripts/fake-fidelity/fake-money.test.ts`). No fake e2e asserts a figure the change moves.
* **"The shopper is never told about rounding"**, read as: no notice or explanation of A-076's
  paisa moves anywhere. The Rounding row the breakdown already shows (D53, the API's own
  `roundingPaise`, only when it is not zero) stays: without it the rows would not add up to the
  total.
* A total that changed before placing stays the 409 `PRICE_CHANGED` path (re-read, the new totals).

## D95 — The cancellation window (lead decision L4 (13B/14C), A-037)

* **Beside "Cancel order"** (A3, `2e91a79`): "You can cancel until 5 Dec 2026, 5:30 am"
  (`cancellableUntil` in IST), while the API sets it; the link is described by it for screen
  readers. Nothing while it is null (an order waiting for its payment is not bound).
* **WINDOW_CLOSED**: the order page and the cancel page hide Cancel and say "The time to cancel
  this order online has passed. Please contact us and we’ll help.", with the ways to reach us
  from the settings (`ContactUs`, the "contact link"). **Not the API's message**, as L4 asks: the
  API sends it only in the cancel's 409 answer, it names the window's length (a payment setting
  the API does not publish), and a refusal reaches the page through an address that carries
  closed codes only (D55). After a refused cancel the page's notice says it once and the ways to
  reach us follow. **Ask for the lead** (no register id yet, "the cancellation-window ask"):
  publish the window (`cancellationWindowHours` in the public settings), or carry the API's
  sentence on `OrderDto`, so the page can say the API's own words.
* **ORDER_CHANGED** that is neither a payment that came through nor a change that ended the
  cancel (D79's two): "This order just changed. Reload it and try again." (the handoff's words).
* Real-stack proof (A6): the order page's line equals the API's own `cancellableUntil` in IST.

## D96 — `hasPassword` (lead decision L5 (13B/14C), BC-43)

* **Security** (A4, `0529bf7`): `hasPassword` false shows "Set a password" (no current-password
  field; "Set password"; "Your password is set. You’re now signed out on your other devices.");
  true shows "Change your password" as before.
* **The current password the API's schema still asks for**: `changePasswordSchema` requires a
  non-empty `currentPassword`; the service reads it only when the account has a password
  (`customer-auth.service.ts` `changePassword`), so the handler sends a placeholder for a first
  password. A tab that set one meanwhile is answered 401 on `currentPassword`: the handler turns
  that into an address to follow (with JavaScript too), and the page, read again, asks for that
  password. **Ask for the lead** ("the first-password ask"): make `currentPassword` optional in
  the schema for an account without a password, so the request says what it means.
* **Closing**: an account with a password gives it and is offered no code (it was offered one
  whenever codes were live); one without is told "Your account has no password, so we’ll confirm
  it’s you with a code sent to {its own mobile number or email}." and gets the code step (13A's
  resend check kept); while codes are off it is told how to reach us ("Closing an account without
  a password isn’t available online right now. Please contact us and we’ll help.").
* **Proven on the real stack** (A6, :3102): a code sign-in makes an account with `hasPassword`
  false; it sets a first password (the real API takes the placeholder) that then signs in; it
  closes by a code; an account with a password is offered no code.
* The password field's hidden username is the mobile number when the account has no email.

## D97 — Documents (lead decision L6 (13B/14C))

* **Read at the pin**: `GET /me/orders/{orderNumber}/documents` lists every document of the order,
  so it can answer a CREDIT_NOTE; but the shopper's only download is `GET
  /me/orders/{orderNumber}/invoice` (the tax invoice). A credit note downloads only through the
  admin's `/admin/documents/{documentNumber}/download`. Offering it "the same way" as the invoice
  (D62) needs a shopper route the API does not have, so nothing is built: **13C's**, with an ask
  ("the credit-note ask": a shopper download for an order's credit notes). Under D93 refunds, and
  so credit notes, follow online payment.

## D98 — The Phases 4 – 5 rows in the pin (A5)

Each its own commit with its row; the words through the glossary (D87, ’ and the synonym test).
Where a row's sentence says what the shop already says correctly, the shop's stays (as D70 did).

* **`d4b5daa` (A-195)** (`3c70b2d`): a value too long, too short, too many or too few is said from
  the issue's own limit ("This is too long: at most 191 characters.", "Choose at most 20.",
  "Enter at most 99."; "Please fill this in." for a text's minimum of 1); without a limit, the
  calm general words. The error map (the enquiry form) uses them; the account and checkout forms
  carry the first text issue as `too-long` / `too-short`, its field and the API's number (`max`,
  as the address limit does). Fixed with it: a field name with a digit (`line1`,
  `billing-line1`) was dropped from the address on both pages, so without JavaScript a refusal on
  the address's first line never marked its field.
* **`2a470a8`** (`9a82a43`): an email holds 191 characters (`EMAIL_MAX_LENGTH`, tested against the
  shared `emailSchema`): the sign-up, profile, checkout contact, forgot-password and code inputs,
  and both servers' checks. The enquiry form (a client island) keeps its own zod check. The
  address state is chosen from the list (39 characters at most), never typed.
* **`c2ec7b5`** (`3563423`): a refusal is marked beside the field `details.field` names: a taken
  email or mobile number at sign-up and on the profile, the wrong one of two codes on a contact
  change. **The words stay ours**: the taken email or number keeps decision 6's sentence, which
  never says that an account exists (the handoff's "This email is already registered" would); a
  wrong code and a wrong current password keep the glossary's sentences, which say what the
  handoff's do. The fake names the same fields.
* **`b5bd676`, its address part** (`885524e`): NOT_SERVICEABLE beside the address the API names
  (`shippingAddress.pincode`, or `shippingAddressId`), in the row's words: "We don’t deliver to
  this pincode yet. Try another address." The assisted-order panel below it offers the order with
  us, so the field no longer repeats "contact us". Its payment part is Prompt 15's.
* **`774208c` (A-053)** (`3ee0158`): a 503 SERVICE_UNAVAILABLE with `Retry-After`: the browser
  client waits it once and asks again for the shopper's own action (a read, or a write with its
  idempotency key, never a write without one; a wait over 10 seconds is not sat through); a page
  and a form handler never wait (D88's pattern). Words: "We couldn’t reach our shop just now.
  Please try again in a moment." **"Our shop", not the row's "our store"**: on this site the
  stores are the showrooms (`/stores`) and the website is the shop, as D88 says it; the synonym
  test keeps "our store" out.
* **`87d80ed`** (`9a46e34`): the enquiry form refused as a whole (`details.field` formKey):
  "This enquiry form isn’t available right now. Call or WhatsApp us instead." (it said "Please
  check the highlighted details" with nothing highlighted). The row's other sentences are said
  already: a cart option that no longer resolves is A-006's sentence (D70; "piece" is the
  glossary's word), and a search too short says the API's own minimum ("Type at least {min}
  characters to search."), which "Type a little more to search." would lose.
* **`ed85169`** (a guest's shared list deleted after 31 idle days answers 404): the shop already
  answers the branded 404 ("the link may be out of date"). The row's sentence ("This list is no
  longer available.") needs the 404 to know which address it answers, which D21's global
  not-found does not; a proxy header read there needs a build to prove: **13C's**.
* **Not adopted**: `6406e17` (a COD order's confirmation email, D93). **Nothing to do**: the rows
  whose storefront action is "nothing" or "re-pin shared" (`3a33ffd`, `b33179d`, `4e35246`,
  `1a22d9e`, `bc09c5f`, `b6a8017`, `0ea0960`, `3b88cef`, `0493f94`, `b275f69`, `cd934bc`,
  `a74e59f`, `9a3745d`, `53fbe47`, `4ac4117`, `6005bec`, `ab9ebcb`, `867b7cf`, `81ba358`,
  `3ee962a`, `5f0a854`, `4b99f4a`, `ea03bcb`, `c2737cd`, `b285be9`, `b2d25dd`, `281913a`,
  `d073e84`, `0272fea`, `032a466`, `d530600`, `41f2e66`); `1e5120b` asks the :7187 proof API for
  `NODE_ENV`, which `Get-ClearwoodStackVars` sets.
* **JavaScript**: no route grew against 14A's table (gzip, the bundle report and the e2e budget
  tests): `/` 146.7, the product page 149.8, `/cart` 150.7, the review 145.2, the confirmation
  144.8, `/account` 144.7, the cancel page 147.0, Security and the close page 147.8.

## D99 — Working while the locks were out of reach (13B/14C)

* **What happened**: from 02:18 both locks were free of owners, but the lock helper's activity scan
  refused them for about 90 minutes: the backend's helper worktrees (`cw-p45-*`) ran vitest
  continuously, and their tests ran `prisma db seed` on scratch databases (one seed ran 13
  minutes). The scan is machine-wide, so any session's short unit run blocks HEAVY too.
  `-SkipActivityCheck` was never used. **For the lead** (the tool): scope the scan to the stack it
  guards (its databases and ports), or let the helper worktrees take a lock of their own.
* **How Part A was built meanwhile**: in a separate git worktree (`cw-store-13b-wip`, branch
  `wip-13b`), on an unofficial sync of the same backend commit for the types. Its commits were
  cherry-picked onto `main` after the official pin (`0a938d2`); the two syncs were byte-identical
  and the trees equal after the port. The worktree and its branch were removed.
* **The baseline (Step 0.2) at `ced05ae`**: contracts, coverage, the gates, typecheck, lint, format
  and 584 unit tests (14A's count) green; its build could not run in a worktree whose
  `node_modules` was a link (Turbopack refuses one pointing out of the project), so the build is
  proven on `main` by Part A's verify (14A's final verify at `8283cd0` built green, and `ced05ae`
  adds only docs).

## D100 — The colours are one token file per direction (14C B3, lead decision L11)

* `src/styles/directions/{a,b,c}.css` define the same 22 colour properties (17 hues, the on-action
  white, the dark band); the app imports A from `globals.css`, which keeps only the semantic
  aliases. B ("Forest and brass") and C ("Indigo and teak") are previews: the UX capture injects
  them over A (`UX_DIRECTION`), so choosing a direction stays a change to one file
  (`docs/design/DIRECTIONS.md`).
* Slots keep their names and roles (ivory paper, cream band, oat panel, clay focus, clay-dark
  action, walnut eyebrow…), because components read raw-hue utilities (`text-ink` 312 times):
  in B the `clay-dark` slot holds the forest action colour.
* Values changed from the lead's to reach AA where the UI draws the pair: B focus `#9c7a44` →
  `#9a7843` and C focus `#b5703a` → `#b4703a` (3:1 on the panel: the gallery's inset ring); C
  eyebrow `#8a5a2e` → `#89592e` (4.5:1 on the panel: the store card's eyebrow). Derived (the lead
  gave none): line, surface, input, action hover (the same rule as A's own hover, which it
  reproduces within one step) and the dark band's focus (7:1, as A's). Pairs the UI never draws
  (danger or an input on the panel) were left. `tokens.test.ts` checks A's documented ratios and
  B's and C's minimums on every drawn pair.

## D101 — One grid: every section on the header's edge (14C B4, outcome 2)

* At 1440 sections started on two edges, 80 px apart: the 1440 container (header, footer, rails)
  and the 1280 one (the default). `Container` and `Section` now default to `wide`; a reading
  measure narrows text inside the container, never the container. FAQ_ACCORDION is two columns
  from 1024 so "All questions" ends on its content's edge.
* `ux/layout.ts` measures it in the page (`lefts`, `actions`); `e2e/layout.spec.ts` and
  `cms-home.spec.ts` keep it.

## D102 — The designed set (14C B4, outcome 1)

* `cw-set` (tiles: 2 / 3 / 4 a row) and `cw-set-cards` (1 / 2 / 3) are twelve-track grids whose
  tiles span 12 ÷ the tiles in their row, chosen by quantity queries (`:has()`, `:nth-child`) in
  CSS only. A count that does not divide ends in fuller rows (4 of three → 2 + 2, 5 of four →
  3 + 2, 6 of four → 3 + 3); one tile spans the row. Each tile is an inline-size container, so a
  wide tile's picture lowers (4:5 → 4:3 → 21:9) instead of growing tall.
* Every set uses it: category tiles (CMS, fallback home, collections), promises, badges, quotes,
  showrooms, social tiles, brands, related categories. Rails stay for products only.
* The fake API's `sets` steer repeats every CMS set to n items; `cms-home.spec.ts` proves 1 – 7 at
  390, 768 and 1440 with `ux/layout.ts`'s geometric hole check.

## D103 — One category tile; the facts from their fields (14C B4)

* A category tile is always a frame with the name below it; without an image the frame is a quiet
  panel (the walnut hairline and the name's initial), so a set never mixes two kinds of tile. Names
  hide (`showLabels: false`) only when every tile has its picture.
* The product page's assurance block (workshop, warranty, assembly, each from its own field) sits
  under "Add to cart", drawn on the server and moved, not added, in the buy box: no JavaScript
  added (the page is at 149.8 of 150 KB). The lead time stays the availability line's (per
  variant), so it is not repeated in the block.
* L14: the made-to-order notice said "Made in our workshop, to your order" from the stock status;
  it now says "Made to your order", and the workshop claim appears only from
  `manufacturedInHouse`.

## D104 — The espresso band is the admin's choice (14C B4, outcome 3, L11)

* A CMS block whose CSS class (a field the admin's block dialog already has) includes `band-dark`
  is drawn on the espresso band: the first such block of IMAGE_WITH_TEXT, RICH_TEXT,
  TESTIMONIALS, USP_STRIP or BANNER_SPLIT, at most one per page, counted as a tint in the band
  rhythm. `.cw-band-dark` re-points the colour slots and aliases for everything on it.
* Chosen over an automatic rule (say, the first image-with-text) because the composition is the
  admin's (R9): the recipe tells the owner where to use it (HOME_CMS_RECIPE §1.5).

## D105 — The listing header, the gallery and the drawing (14C B4, outcomes 4 and 5)

* The listing header is one band: the banner (when there is one) over a cream panel holding the
  eyebrow, the h1 with its count, the description (clamped behind a native "Read more" past 180
  characters) and the sub-categories as chips at every width. The h1 left the scrim.
* The gallery takes each piece's own proportions (its first photo's, held between 4:5 and 3:2):
  the server sets `--cw-gallery-ratio` on a `[data-gallery]` wrapper and one CSS rule re-points the
  client gallery's 4:3 class, so the product page's JavaScript does not grow. The coupling to the
  class name is written beside the rule.
* The dimension drawing sits beside the measurements from 1024, at most 24 rem, and opens full
  size.

## D106 — Asks raised by 14C (L14, L17)

* **Backend — the workshop line in the cart and the checkout** (outcome 3): cart lines carry
  `isMadeToOrder` and `leadTimeDays` but not `manufacturedInHouse`, and no setting holds a promise
  line, so "one quiet line" there cannot be drawn from data. Ask: `manufacturedInHouse` on the
  cart line (and the checkout session's lines), or a public setting for the shop's promise line.
  Nothing is drawn until then.
* **Admin — colour presets** (L17): the announcement bar and banners take any hex; their pickers
  should offer the palette pairs in HOME_CMS_RECIPE §5 (14A's capture showed a navy bar).
* **Admin — content guidance** (L17): the recipe's counts, the icon rule and `band-dark`
  (HOME_CMS_RECIPE §1).

## D107 — The WhatsApp button steps aside on the cart at every width (14C B4, V15)

* 13A (D82) hid the floating button below 1024 while the cart's summary, which has its own
  "WhatsApp us", is on the page. At 1440 it sat on the end of the summary's Checkout button on the
  first screen (`ux/layout.ts` `fab`), so it now steps aside at every width. On phones it still
  covers words at the right edge of a first screen (the product page's "+ 18% GST"), never a
  control: left by design (D67), measured and reported by `npm run ux:check` as information.

## D108 — A product grid's row gap is each card's bottom padding (14C B4, outcome 6)

* The cards of a grid row share six subgrid rows. A grid `row-gap` also opens between those six
  rows of every card (subgrids keep their parent's lines; the subgrid's own `gap: 0` only moves
  the items into the gaps), so each line of a card was at least the gap tall: 74 px of air under
  a row of short cards at 1440. `ProductGridLayout` now has no row gap: each card has the gap as
  its bottom padding and the list takes the last row's back with a negative margin. Rails never
  had a row gap, so a card now looks the same in a grid and in a rail.

## D109 — The audit's measurements (14C B2, B6)

* `ux/layout.ts` runs in every capture and `npm run ux:check` fails on its findings: section
  edges, a header action off its content's edge, holes in a designed set (rows by vertical
  overlap, measured, not counted), dead space between card rows (against the rhythm token when the
  gap is padding), paragraphs past 70 ch, and product photos filling under 70 % of their frame.
* Line length is counted in `ch`, the unit DESIGN_LANGUAGE §2.1 (`--cw-prose` 42rem ≈ 68ch) and
  the code (`max-w-[68ch]`) measure text in. The first capture counted average characters, a
  stricter reading that would put every prose page (42rem holds about 89 average characters of
  16 px Inter) over the limit; changing the prose measure is the owner's typographic choice, not a
  finding, so it is left as it is and recorded here.
* What the WhatsApp button covers is reported without a verdict (D107).

## D110 — Baselines moved commit by commit (14C B4)

* Each B4 commit that changes how a baselined screen looks carries its own baselines and their
  pixel-diff numbers (`scripts/ux/baseline-diff.mjs`): the commits were replayed (`git rebase
  --exec`) with `--update-snapshots=changed`, `e2e/visual.spec.ts` (desktop, mobile) first and
  `e2e/cms-home.spec.ts`'s baselines alone (`--project=cms --no-deps`: it switches the fake API).
  A change under the suite's 1 % tolerance is not rewritten by "changed" (the 1440 wordmark), so a
  later commit's numbers can include an earlier commit's small change.
* Tool notes for later sessions: naming `cms-home.spec.ts` on the command line runs the `desktop`
  and `mobile` projects in full (its dependencies) and stops `cms` when any of their tests fails;
  a command line passed through `powershell -File` loses its quoted arguments (and every argument
  after them); a long run must keep refreshing its lock (HEAVY lapsed once while nothing ran).

## D111 — The account's sections are a designed set (14C B4, V24)

* The account page's five section panels are a designed set (`cw-set-cards`: one, two, three a
  row), so five never end in a half-empty row (V24).

## D112 — What the proof found (14C B6)

* **The final capture is `.artifacts/ux-14c/`** (1,869 cells): `npm run ux:check` finds nothing
  worse than 14A's, after two measurement faults were fixed in the tool (`10808d4`: a control
  clipped out of sight counted as covered; a dialog's cell counted the page's h1 under it) and
  eight dialog states were captured again with `UX_REDO`. The numbers are in
  `docs/prompts/14c-design-elevation.md`.
* **The last look** (three image views) found nothing to fix. The listing band's count is the
  category's own (`landing.productCount`), so a filter that matches nothing shows "40 products" in
  the band above "No products match these filters", as before 14C; kept: the band describes the
  category, and the zero state says what to do.
* **HTML is compared only on the same data.** `npm run build` (and so `npm run verify`'s bundle
  report) reads `.env.local`'s API, the local stack's seed on :7181; 14A's verify read the fake
  API's, whose pages are smaller (`/` 21.5 KB at 1440 against 59.2 in 13B and 59.7 in 14C;
  `/help` 15.4 against 31.5). The e2e budget tests always build against the fake (`.next-e2e`):
  use them, or the same API, to compare.
* **The product page's LCP at 1440 is noise on the fake** (its 16 px image): five runs gave 233 to
  700 ms (median 619; 14A's median of three 599). Nothing to fix; real photographs (BC-46's
  renditions) will be the measure.
