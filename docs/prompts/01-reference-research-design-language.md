# PROMPT 01 — Reference Research + ClearWood Design Language

> **Status: DONE and verified (2026-09-29). Kept for reference; do not run it again.**
> Its outputs are `docs/design/` (6 files), `docs/DECISIONS.md` (D1–D10) and `docs/PROGRESS.md`.
> The lead re-ran every gate (`.research/_tools/v*.mjs`): all green. The next prompt to run is
> [02A](02A-backend-media-contract.md); see [00-INDEX.md](00-INDEX.md).
>
> It ran in two attempts. **Attempt 1 stopped on a platform limit** ("Too many images in request:
> 21 provided, maximum 20") after viewing about 24 screenshots, so the image budget in §2.1 is now
> a standing rule for every session that looks at screenshots.

You are ClearWood's principal product designer and senior frontend architect. You have shipped
premium furniture e-commerce before, and you design only what the real backend can power.

## 0. Read first (binding)

1. `docs/prompts/00-RULES.md` (binding; read all of it).
2. `docs/STOREFRONT_MASTER_UNDERSTANDING.md`.
3. `docs/STOREFRONT_BLUEPRINT.md` §F (product and content model), §G–§L (IA, pages, header,
   footer, card, PDP), §M (filters), §R (motion), §S (media), §U (design system draft).
4. The admin, so you can say where the owner edits each storefront element: routes under
   `C:\Users\mansuri.268\Desktop\admin_clearwood\src\app\(app)\` (catalog, content, media,
   pricing, enquiries) and their forms under `src\features\`. The CMS block types and their
   config schemas live in `C:\Users\mansuri.268\Desktop\clearwood-backend-repo\shared\src\cms\blockRegistry.ts`.
   Read other repos with `read_file` and `git grep` (RULES §10: the search tools only see this
   folder).

**Session facts**

* This folder is **not a git repository yet** (Prompt 03 creates it). Skip the git part of the
  RULES §11 baseline and don't run `git init`.
* No local stack is needed. If it happens to be running (`http://127.0.0.1:7181/ready`), you may
  read public endpoints to confirm data shapes. Never touch production.

## 1. Why this session exists

ClearWood must feel like a **complete, premium, professional furniture company**: image-led,
cream-first, editorial and calm. It must not look like a template, a Shopify theme or a dashboard.
At the same time, every word, link, price and image has to come from the Admin through the backend.

This session studies four live reference sites, extracts the principles that make them work, and
maps each principle onto what ClearWood's backend can actually power. The result is a **design
language and page blueprints** that the build sessions implement without reopening design
questions. The owner and an external reviewer will read your output before any UI is built, so it
must be specific, visual and honest.

## 2. The references: visit them live

| Role | Site | Study it for |
| --- | --- | --- |
| **PRIMARY** | https://globus-china.com/ | overall composition, storytelling, category discovery, services, trust, social proof, consultation CTA, **footer information architecture**, header |
| Secondary | https://www.westelm.com/ | navigation, organisation by category and room, merchandising, finish discovery, card hover. **Partly BLOCKED from this machine**: the home page and `/shop/furniture/` render, but category, listing and product pages answer 403 "Restricted Access" (geo-restriction). Use what the home page, the mega menu and the mobile navigation show, and record the block |
| Secondary | https://www.castlery.com/us/all-products | product cards, product imagery, material and colour choice, badges, premium PDP |
| Secondary | https://www.goodeeworld.com/collections/furniture | listing, filters, sort, pagination at scale, mobile filter sheet |

**If a secondary site is blocked**, record `BLOCKED` with the evidence and try **one** substitute
for the same lesson, stopping at the first that loads: https://www.article.com/,
https://www.maiden-home.com/, https://www.ethnicraft.com/ or https://www.johnlewis.com/.
Never spend more than two attempts per site.

**Pages to visit at minimum**

* **Globus**: `/`, `/store`, `/store/armchairs-and-sofas`, one product page reached from the
  catalog, `/services/furniture-tour`, `/services/kitchens`, `/interiors`, `/about-us`,
  `/work-conditions/delivery`, `/contact-us`, plus the header, catalog menu, footer and mobile view.
* **West Elm**: home, `/shop/furniture/`, one sofa category, one sofa PDP, the mega menu, mobile
  navigation.
* **Castlery**: `/us/all-products`, one sofa category, one sofa PDP with fabric/colour options.
* **Goodee**: `/collections/furniture` (filters open and closed, sort), one PDP.

**How to observe**

* **Structure and text**: use `fetch_webpage`. Globus is known to be reachable from this machine.
  Its homepage currently runs: hero with two CTAs → "Equip your home, office or restaurant" category
  tiles → value/trust cards → services → manufacturers + product carousel → YouTube videos →
  testimonials → consultation form → footer (address, hours, socials, "What to Explore", "How It
  Works", …). **Verify this yourself; don't trust the summary.**
* **Visuals**: headless Edge screenshots (RULES §10) at **1440 and 390** for every page, plus
  **820** for home pages and listings. Use full-page heights of 3000–6000 px and save them to
  `.research/<site>/<page>-<width>.png`. For the 390 captures, also pass a mobile user agent
  (`--user-agent=` with a current Android Chrome string) so sites that sniff the agent serve their
  mobile layout. Create `.gitignore` with `.research/` if it doesn't exist. Inspect every capture
  with the image viewer tool, and note any cookie or promo overlay that hides content.
* **Blocked sites**: if a site blocks you (403, bot wall, TLS), record `BLOCKED` with the evidence
  and continue with the others. Ask the owner for screenshots only if the **primary** reference is
  unavailable.
* **Never describe what you did not observe.** Cite the page and width for every observation.

### 2.1 Image budget (a hard platform limit: obey it)

A request carrying more than **20 images fails outright**, and every image you view stays in the
conversation. Attempt 1 died this way.

* **View at most 10 images in the whole session, and at most 2 per message.**
* **Write down what you saw immediately** after each view, into `.research/NOTES.md` (see §2.2).
  Then never open that image again: read your notes instead.
* **Prefer text over pixels.** The capture tool already dumps the DOM geometry (headings, links,
  images, buttons, fixed elements, form fields, with x/y and sizes) as JSON next to each
  screenshot. Summarise those JSON files in the terminal: it costs no image budget and gives exact
  numbers. Spend the image budget only on questions text cannot answer (proportion, crop, colour,
  density, hierarchy).
* **Batch into contact sheets.** One downscaled JPEG grid of 6–8 pages counts as a single image.
  Use one sheet per site and width instead of individual captures.
* If you ever see "Too many images in request", **stop viewing images for the rest of the session**
  and finish from your notes and the JSON dumps.

### 2.2 Reuse, and keep your work on disk (so this session can be resumed)

* `.research/` already contains attempt 1's captures: **Globus is complete** (home, store,
  category, product, furniture-tour, kitchens, interiors, about-us, delivery, contact-us, the
  catalog and services menus, the footer and the mobile menu, at 1440, 390 and 820 with
  above-the-fold crops) and **West Elm** has home and `/shop/furniture/` plus the mega menu and
  mobile navigation. **Never re-capture a page that already has a PNG**; check with
  `Get-ChildItem` first. Castlery and Goodee still need capturing.
* Keep your capture and summary scripts in `.research/_tools/` (git-ignored), not in `%TEMP%`, so
  a resumed session reuses them. Attempt 1's scripts may still be in `%TEMP%\cw01`: copy them
  across if they are.
* Maintain `.research/NOTES.md` as you go: one section per site and page, with the observations,
  the numbers you measured and the file name of every capture you cited. **Append to it after
  every page**, never at the end.
* Write the deliverables **incrementally**: finish the Globus part of `REFERENCE_ANALYSIS.md`
  before starting the next site, and so on. Never leave all the writing until the end.
* `.gitignore` already lists `.research/`; leave it alone.

## 3. What to study (answer with observations, not opinions)

### Globus (primary)

1. **Section sequence**: each homepage section in order, with its job (discovery, trust, service,
   proof, conversion), density, and what is above the fold at 1440×900 and 390×844.
2. **Hero**: image ratio and crop, overlay or scrim, headline size and measure, the CTA pair
   (primary vs secondary), mobile adaptation.
3. **Category discovery tiles**: ratio, label placement, tiles per row per breakpoint, hover.
4. **Value/trust and service cards**: image-to-text balance, "Learn more" pattern, rhythm.
5. **Consultation form**: placement, fields, consent line.
6. **Footer IA**: every group and link, contact block (address, hours), socials, legal, column
   widths, visual weight, mobile collapse. **The owner specifically values this footer's
   completeness.**
7. **Header**: utility row, main row, catalog trigger, search, icons, sticky behaviour, mobile menu.
8. **Catalog, category and product pages**: card anatomy, PDP structure.
9. **Rhythm**: section spacing, background alternation, type hierarchy, image-to-text ratio,
   transitions.

### West Elm

Mega-menu organisation (category / room / collection / finish), category landing (hero,
sub-category tiles, editorial), card hover with an alternate image, swatches on cards,
merchandising (new, bestseller, featured), PDP gallery + options + dimensions + delivery
messaging, mobile navigation.

### Castlery

Listing card (image ratio and background, hover lifestyle image, swatch dots, New/Sale/Bestseller
badges, compare-at price), material and colour selection on the PDP with explanations, dimensions
presentation, delivery and trust points, gallery behaviour.

### Goodee

Filter layout (sidebar vs top bar), facet types and counts, applied chips, "clear all", sort,
pagination vs load-more, mobile filter sheet, empty results.

## 4. Map every principle to ClearWood reality

**ClearWood facts that change the design (verified):**

* **ClearWood is its own manufacturer.** Globus's "274 manufacturers / brand replicas" has no
  equivalent. It becomes a **"one workshop, every piece"** story: in-house manufacturing, zero
  outsourcing, made to order, a Bengaluru workshop. Copy comes from CMS and settings
  (`site.usp_lines`, the about-us page), **never hardcoded**.
* **Services exist as data**:
  * Lead forms **Home Interiors** (`home-interiors`), **Bulk Order** (`bulk-order`) and **Become a
    Partner** (`become-a-partner`) are LEAD_FORM items in the MAIN menu.
  * **Contract Based Work** is a SERVICE category tree (custom hotel, café, restaurant, lobby,
    office, home and bank furniture; form `contract-work`).
  * **Complete Interior Solutions** covers rooms: living room, bedroom, kitchen, hall, lobby,
    office.
  * Every product root has a **Make your own** category.
* **Globus's "Equip your home, office or restaurant" maps naturally**: product categories for the
  home, plus Contract Based Work for business.
* **Catalog shape**: 14 product root categories with up to 21 children each, plus "New Arrivals" (a
  rule category). The MAIN menu is "Furnitures" (with "All Products" and 14 groups spread over
  `menuColumn` 1–10), "New Arrivals", "Contract Based Work" and the three lead forms.
* **Enquiries have no file upload.** Videos are available only through the CMS VIDEO_EMBED block
  (YouTube/Vimeo whitelist).
* **Not available**: reviews, newsletter, brand pages, a configurator, online payment and returns.
* **Seeded testimonials and stores** render only what the CMS publishes; the owner confirms they
  are real.
* **Image slots**: some become admin-controlled only after backend change **BC-1/2/3** (Prompt 02A).
  Design the slot and its graceful empty state either way.
* **Image pipeline** (`shared/src/constants.ts` `RENDITION_PRESETS`): THUMB 160, SMALL 320,
  MEDIUM 640, LARGE 1024, XLARGE 1600, MOBILE 750 and DESKTOP 1920 px wide (`fit: inside`, WebP
  plus the source format; AVIF only when `ENABLE_AVIF=true`), and SQUARE 800×800 (`cover`).
  * **Cards carry only SMALL and MEDIUM**, so a card image is at most 640 px wide. A card wider
    than about 320 CSS px looks soft on 2× screens unless BC-2b adds LARGE (or SQUARE). Size the
    grid with this in mind (decision 1).
  * A product gallery image must be at least `MIN_PRODUCT_IMAGE_DIMENSION` (env, default 1024 px)
    on its shortest side when the admin attaches it (`backend/src/modules/media/product-media.service.ts`,
    422 `IMAGE_TOO_SMALL`).
* **Local demo images are synthetic.** The seed composes flat colour blocks with captions using
  sharp (`backend/prisma/seed/media-assets.ts`): 1200×900, or 800×1000 for the mobile LIFESTYLE
  shot. They exercise the pipeline but look nothing like photography, so local visual reviews
  will need **stand-in photography** (the MEDIA_BRIEF stand-in plan).
* **Reference imagery is never usable**: it is copyrighted. Production images come only from the
  owner, through the admin.

**Pre-filled Section Support Matrix.** Verify each row in the backend before relying on it; keep
these columns and extend the table.

| Section | Backend support | Data source | Image source |
| --- | --- | --- | --- |
| Announcement bar | YES | `GET /content/announcement` | — |
| Utility bar | YES | `GET /navigation/TOP_BAR` + settings | — |
| Mega menu | YES | `GET /navigation/MAIN` | category/nav imagery AFTER BC-3 |
| Hero | YES (CMS HERO_SLIDER) / typographic fallback | `/content/home` | slide media ✓ (renditions AFTER BC-1) |
| Category discovery | YES (CATEGORY_CIRCLES block; fallback: tree roots) | block data / `/catalog/categories/tree` | block icon media ✓; tree images AFTER BC-3 |
| New / featured / best sellers | YES | PRODUCT_CAROUSEL, PRODUCT_GRID, FEATURED_COLLECTION blocks; `/catalog/new-arrivals`, `/featured`, `/best-sellers` | card PRIMARY ✓; hover AFTER BC-2 |
| Editorial / workshop story | YES | IMAGE_WITH_TEXT, BANNER_FULL, BANNER_SPLIT, RICH_TEXT | ✓ |
| Collections | YES | FEATURED_COLLECTION (banner ✓); `/catalog/collections` | list images AFTER BC-3 |
| Why ClearWood | YES | USP_STRIP / TRUST_BADGES blocks, `site.usp_lines` | icons ✓ |
| Services / consultation | YES | LEAD_FORM_CTA block, MAIN lead-form items, SERVICE category, `POST /enquiries` | block media ✓ |
| Shop by room | YES | Complete Interior Solutions children (tree) | AFTER BC-3 |
| Video | YES (only if ClearWood has videos) | VIDEO_EMBED | poster ✓ |
| Testimonials | YES (confirmed real only) | TESTIMONIALS block, `/content/testimonials` | avatar ✓ in the block |
| Instagram-style grid | YES | INSTAGRAM_GRID (curated images) | ✓ |
| Stores | YES | STORE_LOCATOR, `/content/stores` | store images AFTER BC-3 |
| FAQ / assistance | YES | FAQ_ACCORDION, `/content/faqs`, help centre | — |
| Footer image panel | AFTER BC-3 | `/content/banners?placement=FOOTER` | banner media |
| Category hero banner | AFTER BC-3 | landing `bannerMedia`, CATEGORY_TOP banners | — |
| PDP promo / cart promo | AFTER BC-3 | PDP_SIDEBAR / CART_PROMO banners | — |
| Newsletter | **NO** | — | — |
| Reviews / ratings | **NO** (ratingCount is 0 in production) | — | — |
| Brand wall | not applicable (single brand) | BRAND_STRIP exists; omit unless the owner asks | — |

## 5. Decisions you must make (justify each with observations)

**Fixed by RULES §7** (do not change): the palette, fonts, radius tokens, shadows, motion tokens,
and "no global custom cursor". You may retune the two derived neutrals (oat, porcelain) by up to
±3% lightness, with a contrast table.

**You decide:**

1. **Product-card image ratio**: one ratio for every product grid, plus the media background
   treatment. It must suit wide pieces (sofas, dining sets) and tall ones (wardrobes, chairs),
   work with `object-fit: cover` and backend focal points, and match the photography brief.
   State the largest card width per breakpoint and whether MEDIUM (640 px) is sharp enough at
   2×. If not, recommend BC-2b (LARGE, or SQUARE for a 1:1 ratio) with the payload trade-off.
2. **Hero**: desktop and mobile ratios, text placement, and a scrim rule that keeps CMS-authored
   text colours AA-legible.
3. **Header**: heights at desktop and mobile, utility bar, sticky behaviour, and a mega-menu layout
   for 14 groups × ~20 links. Also where the lead-form items and Contract Based Work sit.
4. **Footer IA** (Globus-level completeness, data-driven):
   * Top-level FOOTER_PRIMARY items with children become column headings; a flat menu becomes one
     column.
   * FOOTER_SECONDARY becomes the legal row.
   * A "Shop" column comes from the MAIN groups.
   * Contact, address, hours and socials come from settings; a stores teaser from
     `/content/stores`.
   * An optional image panel comes from the FOOTER banner placement.
   * Copyright.

   Also write the **admin data changes** that make it complete: the footer links seeded today
   (`/about`, `/contact`, `/shipping`, `/returns`, `/warranty`, `/privacy`, `/terms`) don't match
   the page slugs (`about-us`, `contact-us`, `shipping-policy`, `cancellation-policy`,
   `warranty-policy`, `privacy-policy`, `terms-and-conditions`).
5. **Listing filters**: the desktop pattern (left rail vs top bar with popovers) and the mobile
   pattern (bottom sheet), with applied chips, sort and count.
6. **PDP layout**: gallery pattern (thumbnail rail, stacked grid or hybrid), sticky purchase
   panel, the order of options, material descriptions, dimensions, delivery and lead time, and
   tabs vs accordions.
7. **Homepage composition**: sections in order, each with its purpose, CMS block type, fallback
   when absent, and image slot.
8. **Motion spec**: per interaction (duration, easing, property) and the reduced-motion behaviour;
   also whether to adopt **one** contextual pointer label (for example "View" on editorial tiles,
   "Zoom" on the PDP gallery; fine pointer only; native cursor stays).
9. **Type scale, spacing scale, and grid/containers** for every width in RULES §8.
10. **Empty-state and missing-image treatments** (never fake content).

## 6. Deliverables (Markdown, in `docs/design/`)

1. **`REFERENCE_ANALYSIS.md`**: for each reference, the pages visited (URL, width, access status),
   a **REFERENCE · WHAT WE LEARNED · WHAT WE WILL ADAPT · WHAT WE WILL NOT COPY** table, and 5–10
   principle statements. Finish with "10 principles ClearWood adopts".
2. **`DESIGN_LANGUAGE.md`** (normative; the build sessions implement it literally):
   * tokens (CSS variable names and values), type scale, spacing scale, grid and containers per
     breakpoint, radius usage, shadows, iconography;
   * imagery rules (ratio per slot, focal point, placeholders, art direction, scrims);
   * motion spec, hover and cursor spec;
   * component specs: header, mega menu, mobile nav, footer, product card, listing toolbar and
     filters, PDP blocks, buttons, inputs, chips, badges, drawers, toasts, skeletons, empty states;
   * responsive rules per width, and a contrast table.
3. **`PAGE_BLUEPRINTS.md`**: ASCII wireframes at desktop 1440 and mobile 390 for header, footer,
   home (CMS and fallback), category/listing, PDP, search, cart, checkout (high level) and account
   (high level). Annotate every block with its data source (endpoint, block type or field) and
   the admin screen that edits it, and include the **final Section Support Matrix**.
4. **`MEDIA_BRIEF.md`**, for the owner and photographer. For every image slot (product PRIMARY,
   HOVER, GALLERY, LIFESTYLE, DIMENSION_SHEET; hero desktop and mobile; category banner; collection
   banner; CMS story images; footer panel; store; avatar), give:
   * aspect ratio and minimum pixels (by default the admin refuses product gallery images under
     1024 px on the shortest side; recommend ≥ 2000 px);
   * safe area, background and styling guidance, focal-point use;
   * alt-text guidance;
   * **exactly where it is uploaded in the admin** (screen, field, role).

   Add a **stand-in imagery plan** for local visual reviews only. The owner's real photography
   is the only production source.
   * Which slots need stand-ins, and how many images (for example one PRIMARY and one HOVER for
     about 24 demo products, 3 hero slides, and the category and collection banners).
   * Permitted sources: the owner's own photos first; otherwise free-licence libraries (Unsplash
     License, Pexels License). Check whether each library is reachable from this machine and
     record OK or BLOCKED with the evidence.
   * Rules: upload **only through the local admin** to the local stack; never commit images to
     any repo, hotlink them or use them in production; record every image used (source URL,
     author, licence, slot) in `docs/design/IMAGE_LICENSES.md` when a build prompt uses them.
   * Art direction for choosing them: warm natural light, cream and oat backdrops, solid wood, no
     visible third-party logos.
   * Don't download or upload anything in this session. A build prompt does that, with the
     owner's approval.
5. **`HOME_CMS_RECIPE.md`**: how the owner builds the designed homepage in the admin with existing
   block types, in order, with configuration guidance and the registry limits (HERO_SLIDER 1 per
   page, COUNTDOWN_DEAL ≤ 2, CUSTOM_HTML ≤ 5; NEWSLETTER_SIGNUP not used). Also state what the
   storefront shows while the production home has zero blocks.
6. **`ADMIN_CONTROL_MAP.md`**: the owner's "where do I change this?" guide. Use one row per
   storefront element: announcement, each menu, each footer column, contact details, USP lines,
   hero, each home block, category banner, product image roles, badges, price note, delivery
   message, FAQs, policy pages, stores, testimonials, SEO titles and so on. Columns:
   **storefront element · API endpoint and field · admin screen (route under
   `admin_clearwood/src/app/(app)`) and field · when it shows on the storefront** (the RULES §8
   TTL, or "after BC-n"). Mark anything set by env or backend code (for example the COD cap) as
   "not editable in the admin".

Also create `docs/DECISIONS.md`, with one entry per decision 1–10 (**context · options considered
· decision · evidence · consequence for the build prompts**), and `docs/PROGRESS.md` with this
session's entry.

## 7. Quality bar

* Specific enough that two engineers would build the same page: pixel values, ratios, breakpoints
  and states.
* Every visual idea is traced to a reference observation **and** to a ClearWood data source.
* A reader should think "premium professional furniture company", then "clearly ClearWood". It
  must not read as a Globus clone.
* No copied assets or copy. No hotlinks. Screenshots stay in `.research/`.

## 8. Self-verification (this session's tests)

Research gets verified like code. Write each check as a small Node script **in `%TEMP%`** (never
in this folder, and never `node -e`; RULES §10). Run it, fix what fails, and re-run until it
passes. Quote the command and its output in the report.

| # | Check | Pass condition |
| --- | --- | --- |
| V1 | Deliverables | the 6 `docs/design/` files, `docs/DECISIONS.md` and `docs/PROGRESS.md` exist, aren't empty, and contain every section this prompt requires |
| V2 | Tables | every Markdown table row has as many cells as its header (watch for pipes inside code spans) |
| V3 | Contrast | every pair in the DESIGN_LANGUAGE contrast table is recomputed with the WCAG 2.2 formula; each stated ratio is within ±0.05 of the computed one; text pairs reach 4.5:1, and large text and non-text UI reach 3:1 |
| V4 | Evidence | every screenshot the analysis cites exists under `.research/`, is a PNG of the stated width, and isn't blank; report the count per site and width |
| V4b | Image budget | the session viewed at most 10 images, and `.research/NOTES.md` has an entry for every one of them |
| V5 | No invented API | every endpoint path, query field and CMS block type named in PAGE_BLUEPRINTS and ADMIN_CONTROL_MAP exists in `admin_clearwood/contracts/route-inventory.json` (non-admin routes) or `shared/src/cms/blockRegistry.ts`; zero unmatched |
| V6 | Admin coverage | every Section Support Matrix row marked YES or AFTER BC-n has an admin screen in ADMIN_CONTROL_MAP |
| V7 | Hygiene | `.gitignore` lists `.research/`; no image files exist outside `.research/`; nothing is copied from a reference beyond short UI labels quoted as evidence |

## 9. Stop here

Do **not** scaffold the app, install packages, or change the backend or admin.

## 10. Final message: the REPORT

The owner pastes this back to the lead session, which checks it and then finalises the next
prompt. End with exactly this block, filled in, in at most about 120 lines:

```
REPORT — Prompt 01 (reference research + design language)
A. Access: site → pages fetched · screenshots per width · reused from attempt 1 · BLOCKED (evidence)
B. Deliverables: file → lines → required sections complete (Y/N)
C. Self-verification: V1–V7 → command → result (with numbers), including the image count (V4b)
D. Decisions 1–10: one line each (the decision + the observation behind it)
E. Section Support Matrix: rows added or changed since the pre-filled one (with evidence)
F. Backend or admin facts corrected (file:line)
G. Backend changes: BC-1/2/3 still needed? BC-2b (LARGE or SQUARE) yes/no? any new BC (WHY)
H. Admin data changes the owner should make (footer links, menus, settings)
I. Owner inputs needed (logo, photography, testimonials and stores real?, payment/COD, domain)
J. Stand-in imagery: libraries reachable (OK/BLOCKED), images needed per slot
K. Top 3 risks
L. Design direction summary for the reviewer (≤ 20 lines: the five strongest decisions and why)
M. Handoff block (RULES §14)
```
