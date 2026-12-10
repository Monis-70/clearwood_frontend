# Lead Analysis: Plan for the Prompts Not Yet Final

> The lead session's working analysis, saved on 2026-09-29 so nothing is lost between sessions.
> Prompts are finalised **one at a time**, from this plan plus the previous session's REPORT.
> Update this file after every report. Status of each prompt: [00-INDEX.md](00-INDEX.md).

## 1. Where things stand

* **Written**:
  * `00-RULES` (final) and `01` (ready to run);
  * `02A` and `02B` (ready, but run after the 01 review);
  * `03` and `04` (drafts);
  * `docs/STOREFRONT_BLUEPRINT.md` (the A–Z reference) and `docs/STOREFRONT_MASTER_UNDERSTANDING.md`
    (22 items and the BC-1 to BC-9 table).
* **Backend**: `clearwood-backend-repo` main @ c553f92. The tree is clean, with 3 unpushed commits
  over origin 3a81325. The last recorded VPS deploy is 0e82ab3; the customer-facing shared
  contracts are unchanged since then.
* **Admin**: `admin_clearwood` main @ 6bc343a, with 6 uncommitted files. Its contracts are pinned
  to backend c553f92.
* **Storefront**: `frontend_clearwood` holds docs only and is not a git repository yet (03 creates
  it). Docs are CRLF today; after 03 adds `.gitattributes`, run `git add --renormalize .`.

## 1b. Prompt 01, attempt 1: stopped, and what it left behind

It ran for about 2½ hours, then every message failed with **"Too many images in request: 21
images provided, but the model supports a maximum of 20"**. It had viewed roughly 24 screenshots,
and each one stays in the conversation, so the session could not recover. It wrote no deliverable
into `docs/design/`. Prompt 01 now carries an image budget (§2.1) and resume rules (§2.2).

**Kept on disk** (`.research/`, git-ignored):

* **Globus, complete**: 54 PNGs and 28 JSON DOM dumps covering `/`, `/store`,
  `/store/armchairs-and-sofas`, a product page, `/services/furniture-tour`, `/services/kitchens`,
  `/interiors`, `/about-us`, `/work-conditions/delivery`, `/contact-us`, the catalog and services
  menus, the footer and the mobile menu, at 1440, 390 and 820, each with an above-the-fold crop.
* **West Elm**: 18 PNGs of the home page, `/shop/furniture/`, the Furniture mega menu and the
  mobile navigation.
* **Not started**: Castlery and Goodee.
* The capture toolkit (`capture.mjs`, `interact.mjs`, `summarize.mjs`, `preview.mjs` and
  `contactsheet.mjs`, driven by Playwright from the admin's `node_modules`) was left in
  `%TEMP%\cw01`. Attempt 2 copies it to `.research/_tools/`.

**Findings worth keeping** (attempt 2 should verify them, not rediscover them):

| # | Finding | Consequence |
| --- | --- | --- |
| A1 | **West Elm is geo-blocked** from this machine: the home page and `/shop/furniture/` render, but category, listing and product pages answer 403 "Restricted Access" | The card-hover and PDP lessons must come from Castlery and Goodee |
| A2 | `site.usp_lines` is **not editable in the admin**: the settings form shows it as a read-only JSON preview (`admin_clearwood/src/features/content/site-settings-form.tsx:194-201`) | The owner cannot correct an unverified claim. Prefer the editable USP_STRIP block for on-page selling points, and consider a new BC to make the setting editable |
| A3 | A **PAGE** menu item points at a published CMS page slug, so `/help`, `/faq` and `/track-order` (application routes, not CMS pages) must be **URL** items instead | Part of the footer and top-bar data fix in decision 4 |
| A4 | Several seeded settings are **placeholders**: phone, WhatsApp, GSTIN, address, the warranty period, and a "25,000+ homes furnished since 2009" claim | The owner must confirm or replace them before launch. Never treat seeded copy as true |
| A5 | Category `iconMediaId` and collection `bannerMediaId` are hydrated into CMS blocks but **have no field in the admin UI** (the category and collection editors don't set them) | The Section Support Matrix must separate "the API serves it" from "the owner can set it". BC-3 alone doesn't make these editable |
| A6 | A card's fallback `url` is the **original upload**, potentially several megabytes, so it can't serve as a high-resolution srcset candidate | Cards must rely on renditions, which stop at MEDIUM 640 today |
| A7 | Because renditions use `fit: inside` (width only), a source whose ratio differs from the card frame loses usable pixels under `object-fit: cover`: MEDIUM then supports only about 192–240 CSS px at 2×, against about 320 px when the ratios match | The photography brief must require PRIMARY images **in the card's frame ratio**, and decision 1 needs BC-2b unless cards stay narrow |
| A8 | **SQUARE 800×800** exists and is retina-friendly (about 50–90 KB), but it crops by saliency (`attention`) and **ignores the admin's focal point**; LARGE 1024 respects the focal point but costs about 80–150 KB | If decision 1 picks a 1:1 card, SQUARE is the cheaper BC-2b; any other ratio needs LARGE |
| A9 | The 35% budget in 02A BC-2b applies to the **JSON payload**, not the image bytes (extra srcset entries download only when chosen) | 02A must measure the JSON, and not assume the images |
| A10 | The route inventory records **schema names**, not query field names | The V5 check must resolve each schema in `shared/src/schemas/` and collect its keys |

## 1c. Prompt 01, attempt 2: done and verified by the lead (2026-09-29)

The lead re-ran all seven gate scripts (`.research/_tools/v*.mjs`) independently: **every one
exits 0** (8 deliverables; 53 tables / 584 rows; 36 contrast pairs + 5 scrim rows; 101 PNGs with
17 cited; 2 of 10 images used; 65 endpoints / 20 block types / 9 query fields / 32 settings keys
with zero unmatched, and the negative self-test does fail; 22 matrix rows with admin coverage).

Spot-checked in the repositories, all confirmed:

* 3 stores and 8 testimonials (`backend/prisma/seed/43-testimonials-stores.ts:86,99,112`).
* `SQUARE` crops with `position: 'attention'` (`backend/src/modules/media/image.processor.ts:207`),
  and the preset skip only applies to `fit: 'inside'`, so SQUARE is always produced; with
  `withoutEnlargement` the result is `min(shortest side, 800)`, which is 800 for product images
  because `MIN_PRODUCT_IMAGE_DIMENSION` defaults to 1024.
* `NEWSLETTER_SIGNUP` has `maxPerPage: 2` (`shared/src/cms/blockRegistry.ts`).
* **BC-10 is real**: `contentSettingsSchema` is
  `z.record(z.union([z.string(), z.number(), z.boolean(), z.null()]))`
  (`shared/src/schemas/cms.ts:422`), so the array setting `site.usp_lines`
  (`backend/prisma/seed/37-cms-settings.ts:46`) cannot be written by the admin.

**Decisions locked in as a result**

* **BC-2b = `SQUARE`** (not LARGE), with the focal-point limitation documented rather than fixed.
* **BC-10 added to 02A**: allow a list-of-strings setting value.
* **An admin-UI request is recorded but out of scope**: no field exists for the category icon and
  banners, the collection image and banners, or `SWATCH_IMAGE` values, and store photos are a raw
  ID text box. BC-3 makes those images readable, not settable. The owner must decide whether to
  commission that admin work; until then those slots stay typographic even after BC-3.
* Prompt 03 is finalised (a "senior engineer standard" section, the Prompt 01 design inputs, six
  fail-proof gates G-A to G-F, and a REPORT block).

**Still with the owner**: the items in §7, plus confirmation of the seeded claim
"25,000+ homes furnished since 2009" and the TOP_BAR marketing line.

## 1d. Prompt 02A: done and verified by the lead (2026-09-29)

* Branch `feat/storefront-media-contract` @ `cad49c2`, 6 commits (468c641, 68c8f36, 1a4a276,
  07dadb5, 12defef, cad49c2), not merged, clean tree. Verified: `hoverImage` in
  `shared/src/types/storefront.ts:85`; `CARD_RENDITION_LABELS = ['SMALL', 'MEDIUM', 'SQUARE']`
  (`shared/src/constants.ts:133`); `contentSettingsSchema` widened; `publicImage.service.ts` exists;
  15 new image-field references in the shared types.
* The session's own numbers: backend suite 1142 pass / 0 fail / 37 skipped (baseline 1122 / 0 / 35);
  24-card listing gzip 11,943 → 15,867 (+32.9%, within the 35% budget); every path adds at most one
  statement.
* **Corrections it made to the lead's facts**: SQUARE is `min(w,800)` × `min(h,800)` (not "shortest
  side"); `/content/banners` is never cached by the backend; CMS category icons, collection banners,
  testimonial avatars and brand logos were never hydrated before (fixed).
* **Still ID-only**: `seo.og_default_media_id`, FAQ and help category icons, testimonial photos,
  public brand logos outside CMS pages.
* **Owner follow-ups (not blocking the storefront)**: re-sync the admin contracts and regenerate
  its 2 generated docs; the admin site-settings form still says lists can't be edited; admin UI
  fields for category, collection and swatch images.

**Consequence for the plan**: Prompt 03 was rebuilt to merge the reviewer's "Phase 03" brief. It
now contains the old Prompt 04 as Part B (design system, header, mega panel, drawer, footer, product
card, system pages, SEO base, honest home fallback) behind a hard checkpoint after Part A. The
session core moved to Prompt 09, the `%2F` spike to 10 and the `PriceBreakdown` spike to 09. The
next prompt after 03 is **05 (catalog)**; 02B must run before it.

## 1e. Prompt 03: done and verified by the lead (2026-09-30)

* HEAD `5bb0405`, 22 commits, clean tree. The lead re-ran `npm run verify` independently: exit 0 in
  32 s; gates G-A…G-G 7/7; 186/186 tests in 22 files; every page within the bundle budget.
* Accepted deviations: the B16 proof used the admin API (same endpoints as the UI); web vitals
  measured with `PerformanceObserver` instead of Lighthouse; the home makes 4 reads beyond the
  layout (13 cold, 0 warm); two proofs (moving a product between categories, collection
  membership) moved to Prompt 05's B9.
* Watch items carried into later prompts: `/` ships 141.8 KB of the 150 KB JS budget, so listing
  routes may add at most 8 KB; HTML of `/` is 346.8 KB raw / 39.9 KB gzip (the mega panel), so a
  24-card page must stay ≤ 60 KB gzip; the local admin password was echoed once into a terminal
  (local only, reset it if the transcript is shared), and RULES §10 now forbids printing
  credentials.
* Verified by the lead for Prompt 05: the facet key → query parameter mapping
  (`facet.service.ts:180-300`), the stock status values (`shared/src/enums.ts:593`), and that
  category and collection descriptions are plain text (admin textareas).
* New backend request **BC-11** (added to 02B): category images come in tile sizes (tree nodes
  SMALL/MEDIUM/LARGE, landing children + LARGE); today tree tiles stop at 320 px.
* New **Prompt 04 (stand-in photography)** replaces the merged old 04: licensed Pexels photos
  through the official API, uploaded into the **local** admin only, logged in
  `docs/design/IMAGE_LICENSES.md`, reversible.
* Owner direction applied in 05: 14 px curved image frames, a 2-slide touch image track on cards,
  fast optimistic filters, and cumulative server-rendered "Show more".

## 1f. Prompt 04 parked, and the lead's design-QA review of the live build (2026-10-07)

* **Prompt 04 stopped at preflight**: no `PEXELS_API_KEY`, and Pexels has paused new API keys.
  Nothing changed (HEAD `8695c2b`). Options for photos later: an existing Pexels key; Pexels
  reopening; the owner's own photos (best; Prompt 04 can read a local folder instead); another
  library after a licence check.
* **The owner found the catalog menu and the listings cluttered and not properly responsive.**
  The lead captured the dev build at 1440, 820 and 390 (plus metrics at all 12 widths) and
  confirmed ten problems, P1–P10 in `03B-structure-responsive-pass.md` §1. The worst are the mega
  panel (128 links, colliding headings), ragged cards, a 5,915 px phone home page, empty category
  frames, and a dev console with 3 errors (an image hydration mismatch caused by the pre-paint
  script, an uncached `getServerSnapshot`, and the dev CSP blocking the ₹ font).
* **Prompt 03's "no hydration warnings" check was ineffective**: it ran on the production build,
  where React doesn't report attribute mismatches. RULES §11 now requires `npm run e2e:dev`.
* **New Prompt 03B** fixes structure before the catalog is built on it: a two-pane mega panel,
  card v2 structure (subgrid rows, one badge, one status line, width-based density), a shorter home
  page (rails, hero with the selling points, text cards when tiles lack images), a one-line
  announcement, the drawer order, and the dev console. Prompt 05 now reuses 03B's card instead of
  redefining it.

## 1g. Owner decision: no stand-in photos; build the UI first (2026-10-07)

* The owner will add real photos later, through the admin or by handing them over. Prompt 04 is
  **not needed**; every UI prompt must look finished with the seed's demo images and with no image.
* **Owner follow-up before uploading photos**: the admin UI can upload product photos (the
  product Media tab), but it has **no field** for category tiles and banners, collection images
  and banners, or wood-finish swatch images, and store photos are a raw "Photo IDs" box. The
  backend accepts all of them (BC-3). Adding those admin fields is a small admin-repo task to
  commission when photos are ready; until then those images can only be set through the API.

## 1h. Prompt 03B: done and verified by the lead (2026-10-07)

* HEAD `1fa70b2`, 8 commits, clean tree. The lead re-ran `npm run verify` (exit 0 in 29 s; 193/193
  tests in 25 files; 7/7 gates; `/` 142.8 KB JS gzip, 43.7 KB HTML gzip desktop, 33.9 KB mobile)
  and `npm run e2e:dev` (2/2 in 39 s).
* Results: mega panel 23 links visible (was 96), 0 wrapped or overlapping labels; card price lines
  aligned to 0 px; phone home 3,739 px (was 5,915); phone header 97 px (was 140); the new dev
  guard found and fixed 2 more defects (the catch-all's `instant` validation error and a
  client-only 404, now `global-not-found`).
* Accepted deviations: mega rows 32–40 px to fit 14 groups; the status line stays on the
  smallest cards; "Shop by category" excludes NEW_ARRIVALS and SERVICE kinds (verified as a
  kind-based rule in `src/app/[device]/(home)/page.tsx:76`); `experimental.globalNotFound`.
* Consequences for 05 (edited): the catch-all must be recreated without reintroducing the dev
  errors, and `notFound()` from the resolver must render the branded server 404; the JS headroom
  is now 7 KB; category counts are direct-only, so 02B gains **BC-12** (counts including
  sub-categories); B9 proofs drive the **admin UI** like the owner.
* Owner decision: no photos yet; every image slot stays in its designed empty state.

## 1i. Re-plan after Prompt 11 (2026-12-05)

The backend agent runs its production program (Phases 1 and 2 now, then 3 and 4) on this
machine: it owns the local API (:7181) and runs this repo's `e2e:real` from its own worktree on
:3101. The old Prompt 12 (hardening and launch) is split so storefront work never waits on it and
never collides with it:

| # | Prompt | When | Status |
| --- | --- | --- | --- |
| 12A | [12a-robustness-ux.md](12a-robustness-ux.md): backend-independent robustness (the `redirect()` / `notFound()` audit, per-test fake counters, the fake-fidelity tool, e2e under load, unit gaps), the floating WhatsApp button, a full UX and design review | now, fake stack only (hard limits: never :3101, :3301 or :7181) | DONE (2026-12-05; D64–D68, `docs/UX_AUDIT_12.md`) |
| 12B | [12b-backend-alignment.md](12b-backend-alignment.md): backend alignment and account completeness (contracts re-pinned, `fake:fidelity` against the real API, `e2e:real` and `e2e:dev`, the three-pass e2e rule, the gaps the backend closed, cancel and self-delete if they landed) | after the backend's Phase 2 | DRAFT |
| 13 | [13-payments-returns.md](13-payments-returns.md): online payment (Razorpay), guest COD verification, returns, public shipment tracking | after the backend's Phases 3 and 4 | DRAFT |
| 14 | [14-hardening-launch.md](14-hardening-launch.md) (was 12): hardening and launch | last | DRAFT |

The lead's rulings on Prompt 11 are D64.

## 1j. Re-plan after 12B: the shop that runs today, first (2026-12-07)

The lead's decision: the shop that runs today, cash on delivery and manual shipping, is finished
first; online payment (Razorpay) and courier tracking (Shiprocket) come last, after the
backend's Phases 9 and 10. The backend's Phase 3 is re-scoped to the cash-on-delivery shop (COD
caps, COD collected and offline COD refunds, GST credit notes, settings, placement, the worker);
its Razorpay work moves to Phase 9. Prompt 13 is split (D83):

| # | Prompt | When | Status |
| --- | --- | --- | --- |
| 13A | [13a-tracking-limits.md](13a-tracking-limits.md): push 12B after an independent review, the register's ids (D78), the public shipment-tracking page, one rate-limit budget per shopper, the small open items | now, fake API (its real-API proofs at the lead's STACK GATE) | DONE (2026-12-07; D78–D83); its real-API runs not run (no answer at the STACK GATE): 13B's Step 0 |
| 13B | [13b-cod-contract.md](13b-cod-contract.md): re-scoped by §1k: catch up with the backend without cash on delivery (the pin, money per GST head, the cancellation window, `hasPassword`, the Phases 4 – 5 rows in the pin) | after the backend's Phase 3 is pushed | DONE (2026-12-09; D92 – D99) |
| 13C | [13c-shipping-returns.md](13c-shipping-returns.md): manual shipping in words (RTO, LOST, cancellations) and shoppers' returns (A-047, A-017's `COMPLETING`) | after the backend's Phases 4 and 5 | DRAFT |
| 14 | [14-hardening-launch.md](14-hardening-launch.md): hardening and a cash-on-delivery launch rehearsal, minus what 13A closed | after the backend's Phases 6 and 7 | SPLIT (2026-12-07, D91): 14A and 14B |
| 14A | [14a-ux-quality.md](14a-ux-quality.md): 13A's owed real-API runs (Step 0), then the UI/UX quality pass of the shop that runs today: the width matrix and audit, the copy glossary, accessibility, performance, SEO, the error matrix | now, fake API (its Step 0 at the lead's STACK GATE) | DONE (2026-12-07; D84–D91, `docs/UX_AUDIT_14.md`); its Step 0 not run (no answer at the STACK GATE): 13B's Step 0 |
| 14B | [14-hardening-launch.md](14-hardening-launch.md): production limits on the real stack, the infrastructure pack, the security review, the launch checklist | after the backend's Phases 6 and 7 | DRAFT |
| 14C | [14c-design-elevation.md](14c-design-elevation.md): the design pass (§1k): direction A built, B and C previewed, the design audit fixed, the owner's guides | after 13B, in the same brief | DONE (2026-12-10; D100 – D112) |
| 15 | [15-online-payment.md](15-online-payment.md): online payment (Razorpay); from §1k the only way to pay, and the shop takes orders once it is live | after the backend's Phase 9 | DRAFT |
| 16 | [16-courier-tracking.md](16-courier-tracking.md): courier tracking detail (Shiprocket) | after the backend's Phase 10 | DRAFT |

[13-payments-returns.md](13-payments-returns.md) is kept, marked SUPERSEDED, for its inputs.

## 1k. The owner's decision: online payment only (2026-12-09)

The shop will take **online payment only**; cash on delivery is not offered (lead decision L2
(13B/14C), D93). So:

* **13B** was re-scoped to catching up with the backend without cash on delivery, and is DONE
  (2026-12-09; D92 – D99): the backend pinned at `07d3c2e`, Phase 3's and Phases 4 – 5's
  storefront actions that are about neither cash on delivery nor online payment.
* **The shop takes orders once Prompt 15 is live.** Until then cash on delivery stays only as the
  local stack's way to place test orders; 15 makes checkout online-only and takes every
  cash-on-delivery word off the shopper's pages.
* **14C** (the design pass) ran after 13B, in the same brief, and is DONE (2026-12-10; D100 –
  D112): direction A ("ClearWood refined") built, B and C previewed in the owner's gallery
  (`.artifacts/design-14c/`); `docs/DESIGN_AUDIT_14C.md` 24 findings, 21 fixed, the rest asks or
  by design. Applying the owner's choice of direction is a small follow-up (one token file, its
  DECISIONS entry, the baselines).
* **What comes next**: 13C after the backend's Phases 4 and 5; 14B after Phases 6 and 7; 15 after
  Phase 9, and the shop takes orders once 15 is live (no cash on delivery); 16 after Phase 10.

## 2. Facts verified while planning (2026-09-28 and 29)

| # | Fact | Evidence | Consequence |
| --- | --- | --- | --- |
| F1 | CMS HTML is sanitised at **write** time with `sanitize-html`. The allowlist has no `style` or `on*` attributes. Iframes are allowed only from www.youtube.com, youtube.com, www.youtube-nocookie.com and player.vimeo.com, plus the `cms.whitelisted_iframe_hosts` setting. `target=_blank` links get `rel="noopener noreferrer nofollow"`. Help articles drop iframes. FAQ answers use the same sanitiser | `backend/src/modules/cms/htmlSanitizer.ts`; `faq.service.ts` imports it | The storefront re-sanitises on the server with the **same options** (port them; `sanitize-html` stays server-only). CSP `frame-src` must match the iframe hosts |
| F2 | Product `description`, `careInstructions` and `manufacturingNote` are **plain text**: admin textareas, and seed data holds plain strings | admin `src/features/catalog/products/tabs/general-tab.tsx` (Description section) and `fulfilment-tab.tsx`; backend `prisma/seed/data/demoProducts.ts` | Render as text, split into paragraphs on blank lines, never as HTML. RULES §8 and blueprint §L are already corrected |
| F3 | Rendition ladder: THUMB 160, SMALL 320, MEDIUM 640, LARGE 1024, XLARGE 1600, MOBILE 750 and DESKTOP 1920 (`inside`), plus SQUARE 800×800 (`cover`). Output is WebP plus the source format; AVIF only with `ENABLE_AVIF=true`. Cards carry SMALL and MEDIUM only (`CARD_RENDITION_LABELS`) | `shared/src/constants.ts` | Card images are at most 640 px wide. Prompt 01 decision 1 says whether BC-2b (LARGE or SQUARE) is needed |
| F4 | `MIN_PRODUCT_IMAGE_DIMENSION` (env, default 1024) is enforced when the admin attaches product media (422 `IMAGE_TOO_SMALL`); the seed bypasses it | `backend/src/config/env.ts:190`; `modules/media/product-media.service.ts:82-99` | The photography brief asks for at least 2000 px |
| F5 | Demo images are **synthetic** sharp colour blocks with captions: 1200×900, or 800×1000 for the mobile LIFESTYLE shot. Each product gets 6 roles, including a variant-scoped GALLERY image | `backend/prisma/seed/media-assets.ts`; `prisma/seed/07-demo-catalog.ts:235-280` | Local visual reviews need stand-in photography. 01 plans it; the upload happens in 05 or 07, with owner approval |
| F6 | DTO shapes (`shared/src/types/storefront.ts`): `FacetDto` {key, kind, label, attributeId, inputType, values, minPaise, maxPaise, buckets}; `FacetValueDto` {value, label, count, disabled, selected, colorHex, swatchMediaId}; `AppliedFilterDto` {key, values, label}; `SortOptionDto` {value, label, available}; `OptionAvailabilityDto` {attributes, combinations of variantId + valueIds + isInStock, defaultVariantId, resolvedVariantId}; `StorefrontVariantDto` exposes `stockQty`; `DimensionsDto` in mm and grams; `DeliveryEstimateDto` has chargePaise and message; `CategoryLandingDto.children` carry **no** media fields; `CollectionDto` has ID-only media; `SuggestionDto` has `imageUrl`; `ResolveResultDto` {type, path, entity, redirectTo, statusCode} | the same file | Prompts 05, 06 and 08. Never display `stockQty` |
| F7 | Enums. `CATEGORY_KINDS`: STANDARD, ALL, SPECIAL_COLLECTION, MAKE_YOUR_OWN, NEW_ARRIVALS, INTERIOR_SOLUTION, SERVICE. `PRODUCT_SORTS`: RELEVANCE, PRICE_ASC, PRICE_DESC, NEWEST, POPULARITY, BEST_SELLING, RATING, NAME_ASC, CURATED. `FACET_KINDS`: ATTRIBUTE, BRAND, PRICE, AVAILABILITY, RATING, FLAG. `RESOLVE_RESULT_TYPES` includes PAGE, but the resolver never returns it. `BLOCK_TYPES` has 22 entries | `shared/src/enums.ts:496`, `:1023`, `:1047`, `:1073`, `:1453` | Prompts 05 and 07 |
| F8 | CMS block registry and config schemas | `shared/src/cms/blockRegistry.ts` (manifest served by `cms.controller.ts:411`) | The 07 renderer is typed from it |
| F9 | Admin screens live under `admin_clearwood/src/app/(app)/`: catalog (products, categories, collections, attributes, brands, merchandising, inventory, settings), content (announcements, banners, faqs, help-centre, navigation, pages, site-settings, stores, testimonials), media, pricing, enquiries (including contract-work), orders, search, system | `git ls-files` of the admin | Admin-connection proofs and `ADMIN_CONTROL_MAP.md` |
| F10 | Production storefront port set to `127.0.0.1:7190`; 7181 is the local-stack API on this machine only | RULES D12, blueprint §T.1, master §4 (edited) | Infra pack in 12 |

## 3. Still to verify (in the prompt that needs it)

* **05**:
  * How `FacetDto.key` and `FacetValueDto.value` map to listing query parameters (attribute →
    `attributeValueIds`? brand → `brandIds` or `brandSlugs`? flags and availability → which
    booleans?). Read the backend facet builder, write the mapping table into DECISIONS, and
    unit-test it against a real local response.
  * The values of `stockStatus` (a string in the DTO) for the card's availability line.
  * Which setting gates the savings percentage on cards: the card DTO has no `showSavingsBadge`,
    though the PDP does.
  * Whether the landing's `featured[]` honours listing params, and whether collection detail
    returns facets.
* **03 spikes**: whether Next 16 allows sibling dynamic segments at the root; Cache Components
  vs `fetch` caching; the `proxy.ts` naming.
* **After 02A and 02B**: the exact names of the new fields (`hoverImage`, `bannerMedia`,
  `mobileBannerMedia`, `iconMedia`, `image`, `banner`, `mobileBanner`, `media`, `mobileMedia`,
  `swatchImage`, `icon`, `images`, `avatar`) as implemented. Read them from the re-synced contracts.

## 4. Decisions already taken for later prompts

### 4.1 Routing and URLs (05)

* Use one root catch-all, `src/app/[...path]/page.tsx`, so there are no sibling dynamic segments
  (confirm against the Next 16 docs in 03).
  * **One segment**: category (from the cached tree) → CMS page → `/catalog/resolve` → 404.
  * **More segments**: if the last segment is a category, 301 to `/{last}`; otherwise resolve by
    the last segment; otherwise 404.
* `/c/{slug}` → 301 `/{slug}`, using next.config `redirects()` with `statusCode: 301`, or
  `proxy.ts` if the 03 spike prefers it.
* **Open-redirect guard**: follow `redirectTo` only when it is a same-site path (one leading `/`,
  not `//`, no scheme). Unit-test it.
* Static routes win over the catch-all (`products`, `collections`, `search`, `cart`, `checkout`,
  `account`, `wishlist`, `track-order`, `faq`, `help`, `stores`, `c`, `_cw`).

### 4.2 Category kinds (05)

| Kind | Page |
| --- | --- |
| SERVICE | Enquiry-first, no grid: hero, description, `EnquiryForm(leadFormKey)`, children as service tiles, contact options |
| INTERIOR_SOLUTION | Grid, plus an enquiry panel when `leadFormKey` is set |
| MAKE_YOUR_OWN | Grid, plus a "want it your way? talk to us" panel (WhatsApp and phone from settings; no claims in code) |
| STANDARD, ALL, NEW_ARRIVALS, SPECIAL_COLLECTION | Ordinary listing page |

### 4.3 Listing, filters, pagination (05)

* The server renders every URL state. Query keys use the backend names, arrays are CSV, and
  invalid params are dropped through the vendored zod schema (never a 500).
* `noindex` for filtered, sorted or paged URLs.
* **Show more**: append the next page with a same-origin fetch, then `history.replaceState(?page=N)`.
  A direct `?page=N` renders page N with a "Show previous" link and real pagination links.
* Back navigation from a PDP must restore the appended items and the scroll position. Prove it
  in e2e and record the mechanism in DECISIONS.
* Desktop: sticky left rail with `<details>` facets. Mobile: a bottom sheet with live apply and a
  "Show N products" button (`totalCount`).
* Facet rendering:
  * swatches for colour inputs; checkboxes otherwise;
  * disabled values stay in place;
  * PRICE as a 10-bucket histogram plus min/max inputs (rupees in the UI, paise in the URL);
  * RATING hidden while every count is 0.

### 4.4 Product card (05)

* Data comes only from `ProductCardDto`.
* **Hover crossfade** only when `hoverImage` exists (after BC-2) **and** the device matches
  `(hover: hover) and (pointer: fine)` **and** reduced motion is off. Otherwise a 1.03 scale.
* **No wishlist heart until 09** (no fake controls).
* At most 2 badges. Ratings hidden when `ratingCount` is 0. Never show `stockQty`.
* First-row images load eagerly; only the first gets `fetchpriority="high"`.

### 4.5 PDP (06)

* Description, care and manufacturing note render as text (F2).
* **Gallery**:
  * from `/gallery` (it has roles), with a lightbox using the XLARGE rendition;
  * 2× zoom with pointer pan, pinch on touch, arrow keys, Esc, and focus returned on close;
  * DIMENSION_SHEET in the Dimensions section; VIDEO as `<video>`; THREE_SIXTY as a still.
* **Variants**: resolve locally from `options.combinations`, update `?variant=` with
  `replaceState`, and fetch `/price` and `/gallery` in parallel. The canonical has no `?variant`.
* **Buying**: add to cart with one Idempotency-Key per click, then open the mini cart.
* **Delivery**: pincode check through `/shipping/serviceability/{pincode}`; the pincode is
  remembered on the device.
* **Customise**: shown when `allowCustomization`; a WhatsApp link carrying product context.
* **Information**: specs; dimensions in cm and inches; FAQs (`/content/faqs?productSlug=`);
  relation rails from `relationGroups` and `related`, lazy below the fold.
* **Tracking and SEO**: the view beacon uses `sendBeacon` once per view and ignores 429; JSON-LD
  is made absolute.
* **Mobile**: a sticky add-to-cart bar.
* **Missing product**: a 404 goes through the resolver first (301 for renamed slugs), then the
  branded 404.

### 4.6 Content (07)

* **Rendering**:
  * one renderer for all 22 block types; unknown types are skipped, and NEWSLETTER_SIGNUP
    renders nothing;
  * HTML blocks re-sanitised on the server (F1);
  * HERO_SLIDER and COUNTDOWN_DEAL get pause controls (WCAG 2.2.2).
* **Home**: the CMS home when it has blocks, otherwise the fallback composition (blueprint §H).
* **Local stack**: apply `HOME_CMS_RECIPE.md` through the admin.
* **Pages**: content pages, FAQ, help centre, stores (only if confirmed), lead forms, track order.

### 4.7 Imagery on the local stack (05 or 07)

Stand-in photography is used only with the owner's explicit approval. It is uploaded through the
**local** admin only, never committed and never used in production, and every image is recorded
in `docs/design/IMAGE_LICENSES.md`. Reference-site images are never used (copyright).

## 5. Plan per prompt

| # | Scope | Proof required | Notes for finalising |
| --- | --- | --- | --- |
| 02A | BC-1 CMS media URLs; BC-2 `hoverImage` on cards; BC-3 image fields next to ID-only media; optional BC-2b | backend tests, query budgets, payload bytes before and after, admin `contracts:check` | set BC-2b to LARGE, SQUARE or none from 01 decision 1 |
| 02B | BC-4 nav `/{slug}`; BC-6 sitemap predicates; BC-7 private cache when authenticated plus `Vary: User-Agent`; BC-5 SSR token (loopback socket) and per-shopper limiter keys; optional BC-8 and BC-9 | behaviour tests, including spoofing cases | none yet |
| 03 | Repo hygiene, scaffold, contracts sync and check, endpoint registry and coverage gate, server and browser clients, error registry, session core, media resolver, URL and format helpers, spikes, local-stack CORS, `/_cw/status`, test infrastructure, bundle budgets, `verify` | `verify` green; both e2e smokes; a guest cart write from `:3001` | edit (don't recreate) the `.gitignore` that 01 made; renormalise line endings; fonts per 01 |
| 04 | Tokens, fonts, primitives, `ResponsiveImage`, header (announcement, utility bar, mega menu), mobile drill-down nav, data-driven footer, WhatsApp button, EnquiryForm and dialog, system pages, SEO base, `/_cw/design` | admin-connection proof; screenshots at 6 viewports plus 320/480 overflow; axe; keyboard e2e | implement `DESIGN_LANGUAGE.md` literally; footer IA from 01 decision 4 |
| 05 | §4.1–§4.4 plus `/products`, collections index and detail, curated rails component, empty states, optional stand-in imagery | PLP e2e (filters, back button, share URL); ≤ 150 KB JS; admin proof (rename a category, reorder curated products, toggle a flag) | resolve the §3 items for 05 first |
| 06 | §4.5 | PDP e2e (out of stock, made to order, variant URL); LCP ≤ 2.5 s in Lighthouse; admin proof (price, image order, spec, FAQ) | uses BC-2 and BC-3 when deployed locally |
| 07 | §4.6 | the recipe applied through the admin, with screenshots; e2e for every block type in the demo home | registry limits from F8 |
| 08 | Combobox typeahead (`aria-activedescendant`, 200 ms debounce, abort stale requests, 2+ characters, grouped by type), `/search` (expanded terms, category and collection chips, facets), zero results, `/search/click`, no prefetch, `noindex`, never rendered for bots (`/search` logs `req.ip`) | combobox a11y e2e | none |
| 09 | Hearts (guests supported), `/wishlist` with share, revoke and shared view; `/cart` with issues and autoFix, coupon, pincode, summary only from `breakdown`, CART_PROMO after BC-3, save for later, move to wishlist, `version` and 409 `CART_CONFLICT`; mini cart; badges within the request budget; recently viewed | cart e2e on the local stack | none |
| 10 | Login and register; OTP and forgot-password gated by `/version` drivers; profile, addresses (≤ 20, pincode autofill), security, orders with `[...orderNumber]` and `%2F`; `TOKEN_REUSE`; cart merge | e2e that deletes `cw_cus_at` to hit the silent-guest trap; two-tab refresh | none |
| 11 | Steps; `methods[]` only; idempotent place with a strict body; 409 `PRICE_CHANGED` goes to review; over the COD cap an assisted-order panel (WhatsApp, phone, bulk-order enquiry) instead of a dead end; confirmation; tracking (`/orders/track`, `/track/shipments/{awb}`) | e2e against the local stack | Razorpay only if a session ever advertises it |
| 12A | Backend-independent robustness: the `redirect()` / `notFound()` audit (D65), per-test fake counters, `fake:fidelity` (built, fake against fake), e2e stable under load, Prompt 11's unit gaps; the WhatsApp button; a full UX and design review (`docs/UX_AUDIT_12.md`) | no-JavaScript e2e per audit row; repeat-each=5; two 2-worker e2e runs; the overlap e2e; the audit's P1 fixes | fake stack only while the backend agent runs (§1i) |
| 12B | Backend alignment after the backend's Phase 2: contracts re-pinned; `fake:fidelity` against the real API and wired into `e2e:real`; `e2e:real`, `e2e:dev`, three e2e passes on a free machine; the gaps the backend closed; cancel (BC-9) and self-delete (BC-29) if they landed; the audit's 12B rows | the same gates as 11 | the backend's Phase 2 contract changes |
| 13 | Online payment (Razorpay, only when `methods[]` advertises it), guest COD verification, returns, public shipment tracking (BC-32) | e2e against the local stack; the payment failure paths | SUPERSEDED (2026-12-07, §1j): split into 13A, 13B, 13C, 15 and 16 |
| 13A | Push 12B after an independent review; the register's ids; the public shipment-tracking page (BC-32); one rate-limit budget per shopper (BC-5's second half); `OTP_RESEND_TOO_SOON`'s words; UX_AUDIT_12 rows 19, 20, 23, 24, 27 | `verify`, three e2e passes; after the STACK GATE `e2e:real`, `e2e:dev` and the per-shopper proof | fake API while the admin's pass 3 and the backend's Phase 3 share the stack |
| 13B | The cash-on-delivery contract: COD caps and words, refund state (A-078), place replay and reset (A-080), BC-43, A-076's re-pin, credit notes, guest verification if asked | the same gates as 12B | after the backend's Phase 3 |
| 13C | Manual shipping in words (RTO, LOST, cancellations); shoppers' returns (A-047, A-017) | the same gates as 12B | after the backend's Phases 4 and 5 |
| 14 | 12-width matrix; Lighthouse and bundle budgets; a11y and SEO audits; error matrix (API down, 429, 5xx, 413/502/504 without the envelope); production-default rate limits (10/120) with the BC-5 token; security review; infra pack (PM2, nginx Option A stripping `X-CW-Internal`, standalone server at 7190; notes for B and C); launch checklist (a cash-on-delivery launch rehearsal); final visual review; the P2 rows of `docs/UX_AUDIT_12.md` left after 13A | final report | was 12; SPLIT 2026-12-07 (D91) into 14A and 14B |
| 14A | The 12-width matrix and audit (`docs/UX_AUDIT_14.md`); the copy glossary (row 21); accessibility (rows 17, 22; keyboard journeys); Lighthouse budgets; SEO; the error matrix (D88) | `verify`, three e2e passes, `fake:fidelity`, contracts against the backend | DONE (2026-12-07), fake API |
| 14B | Production-default rate limits (10/120) with the BC-5 token on the real stack; security review; infra pack; launch checklist (D90's `SITEMAP_BASE_URL`); D86's image cost on real photographs; final visual review on real content | final report | after the backend's Phases 6 and 7 |
| 15 | Online payment (Razorpay, only when `methods[]` advertises it); A-016's late payment; the cancel page's refund | e2e against the local stack; the payment failure paths | after the backend's Phase 9 |
| 16 | Courier tracking detail (Shiprocket) behind the shipment page and the account's shipments | e2e against the local stack | after the backend's Phase 10 |

## 6. How the lead checks each report

* Re-run or spot-check every claimed gate; numbers must match their neighbours.
* Open every cited `file:line`. Check that screenshots exist at the stated widths.
* Grep the storefront for business entities in code (RULES §3.1) and for URL building from paths
  or IDs (RULES §3.2).
* Check contract drift (`contracts:check`) and that no forbidden route appears.
* For 01 in particular:
  * V1–V7 all passed, with outputs quoted;
  * every decision cites an observation and a data source;
  * ADMIN_CONTROL_MAP covers every YES or AFTER BC-n row;
  * MEDIA_BRIEF names the admin upload location for every slot.

## 7. Owner inputs still open

* Logo (a provisional wordmark until then).
* Real photography (MEDIA_BRIEF).
* Approval for stand-in imagery on the local stack.
* Whether the 8 seeded testimonials and 2 stores are real.
* The payment decision: online payment only (the owner, 2026-12-09, §1k); cash on delivery is
  not offered.
* Domain and topology (Option A, B or C).
* Seller legal details for the footer (confirm with counsel).
* Approval to run 02A and 02B (backend changes).
