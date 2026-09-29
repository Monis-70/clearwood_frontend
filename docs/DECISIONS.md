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
