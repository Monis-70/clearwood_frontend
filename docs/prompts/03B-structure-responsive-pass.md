# PROMPT 03B — Structure and Responsiveness Pass (fix what the owner saw)

> **Status: FINAL. Run this now, before Prompt 05.** Open a **new** chat session in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the launcher from
> [00-INDEX.md](00-INDEX.md).
>
> **No stand-in photos** (owner decision, 2026-10-07): the owner will upload real photos through the
> admin later. Everything here must look finished with the flat demo images **and** with no image
> at all; real photos later need no code change.
>
> **Scope**: make the existing shell, home page and product card read **calm and structured at
> every width**. No new features, sections or dependencies.

You are a senior product designer and a senior frontend engineer doing a design-QA pass on a live
build. The owner opened the site and found the catalog menu and the product listings cluttered
and not properly responsive. The lead measured the build and confirmed it (§1). Fix the causes,
not the symptoms, and prove every fix with a measurement.

## 1. What the owner saw, and what the lead measured

Measured on 2026-10-07 on the dev build against the local stack (`.artifacts` captures are not
committed).

| # | Problem | Evidence |
| --- | --- | --- |
| P1 | **The "Furnitures" mega panel is a wall of links.** 14 groups are squeezed into about 12 narrow columns. Group headings wrap to 2–3 lines and **collide** ("Mattresses" with "Bedroom Headboard", "Furniture Accessories" with "Complete Interior Solutions"), and the type is small | the panel is 1425 × 620 px with **128 links** visible at once |
| P2 | **Product cards are ragged and busy.** Rows don't line up; up to two stacked badges sit on the image ("SALE" + "BESTSELLER"), and SALE repeats the savings already in the price; labelled swatch chips wrap to two lines; eyebrows wrap ("CAFETERIA & VISITOR CHAIRS"); price, savings and stock each take their own line | card heights 404–432 px in one desktop row, 257–318 px on phones |
| P3 | **The home page is long and repetitive on phones.** New arrivals and Best sellers are 8-card grids (4 rows each on a phone), and the "Why ClearWood" stack alone is 574 px | page height 5,915 px at 390 × 844 and 4,768 px at 1440 × 900 |
| P4 | **Category tiles without images look broken**: empty 4:5 frames with a hairline and a name at the bottom | screenshot review |
| P5 | **The hero headline is a 90-character sentence**: 6 lines at 38 px on a phone, while the right half of the desktop hero is empty | screenshot review and computed fonts |
| P6 | **On small phones the header is 140 px tall** at 320–375 because the announcement wraps to 3 lines (79 px) | DOM measurement |
| P7 | **The mobile drawer starts with utilities** (Track order, Help, Account, Wishlist) before the catalog | screenshot review |
| P8 | **At 320 px, cards are 131 px wide** but still carry every element (eyebrow, swatches, chips) | DOM measurement |
| P9 | **The dev console shows 3 errors on every page.** (a) A hydration mismatch on product images: the pre-paint script in `src/lib/preferences.ts` (`PRE_PAINT_SCRIPT`) adds `data-loaded` to React-owned `<img data-fade>` before hydration. (b) "The result of getServerSnapshot should be cached" from `src/components/ui/toast.tsx:56` (check `src/components/shell/offline-banner.tsx:16` too). (c) The inline ₹ font is blocked because the **dev** CSP says `font-src 'self'`, while `src/lib/security/headers.ts` allows `data:` in production | full console text captured with Playwright |
| P10 | **Prompt 03's "no hydration warnings" check could not catch P9(a)**: it runs on the production build, where React doesn't report attribute mismatches | analysis of the e2e setup |

## 2. Principles for this pass (binding)

1. **Fix structure; add nothing.** No new sections, components or dependencies unless a fix needs
   them.
2. **Data-adaptive layout** (this is what "dynamic" means here). Every component adapts to the data
   it receives by rule, never by special case:
   * the mega panel works for any number of groups and children;
   * card density follows the card's own width (container queries);
   * headline size follows headline length;
   * tiles become text cards when the set lacks images;
   * empty sections disappear.
3. **Structure is alignment, hierarchy and restraint**: one grid and one left edge, rows that line
   up, at most one badge, one status line.
4. **Prompt 03's standards and guarantees still hold**: the three standards in
   `docs/prompts/03-foundation.md`, the budgets, gates G-A…G-G, zero browser API calls on `/`, and
   admin-driven content.
5. **Specs that proved wrong are amended, not ignored.** Update `DESIGN_LANGUAGE.md` and
   `PAGE_BLUEPRINTS.md` with a changelog line ("design-QA pass, 2026-10-07"), and record each
   change in `DECISIONS.md`.

## 3. Read first

`docs/prompts/00-RULES.md`; "The three standards" in `docs/prompts/03-foundation.md`;
`docs/design/DESIGN_LANGUAGE.md` §1–§2, §5.1–§5.7, §6, §7, §8; `docs/design/PAGE_BLUEPRINTS.md`
§1–§3b; `docs/DECISIONS.md` D1, D3, D7, D9, D10 and D20.

**The code you change**: `src/components/shell/{header,announcement,desktop-nav,nav-disclosure,mobile-nav-drawer}.tsx`,
`src/components/product/product-card.tsx`, `src/components/layout/{grid,rail}.tsx`,
`src/components/catalog/category-tile.tsx`, `src/app/[device]/(home)/page.tsx`,
`src/components/media/responsive-image.tsx`, `src/lib/preferences.ts`,
`src/components/ui/toast.tsx`, `src/components/shell/offline-banner.tsx`,
`src/lib/security/headers.ts` and the dev header source in `next.config.ts`.

## 4. Tasks (commit after each once its gates pass)

### T0. A clean console in development, and a guard that can see it (P9, P10)

* **(a) Image hydration mismatch.** The pre-paint script intentionally changes `data-loaded` on an
  image before React hydrates. Either keep the fade and put `suppressHydrationWarning` on that
  `<img>` alone (React's documented escape hatch for an attribute changed on purpose; one-line
  comment), or drop the fade if it can't be made clean. Record which.
* **(b)** Every `getServerSnapshot` returns a module-level constant.
* **(c)** The dev CSP's `font-src` matches production (`'self' data:`).
* **New guard `npm run e2e:dev`**: Playwright against `next dev` (its own port, not 3001), at 1440
  and 390.
  * It visits `/`, `/_cw/design`, `/_cw/proof` and a 404, and opens the mega panel, the drawer and
    the enquiry dialog.
  * It fails on **any** console error or warning.
  * It must go red on today's code before the fixes. Quote that run.
* Add `e2e:dev` to RULES §11 as a required end-of-session check for every UI prompt.

### T1. Header and drawer (P6, P7)

* **The announcement is one line at every width.** Long text truncates with an ellipsis, the link
  stays visible, and the full text is in the accessible name. Target: header ≤ 100 px at 320–480,
  and unchanged on desktop.
* **Drawer order**, using the existing MAIN and TOP_BAR data (only the grouping rules are code):
  1. search;
  2. the catalog: category and collection items, and URL items, in MAIN order (Furnitures ›,
     New Arrivals, Contract Based Work ›);
  3. a "Services" group: every LEAD_FORM item;
  4. a compact 2 × 2 grid for Track order, Help, Account and Wishlist (icon plus label, ≥ 44 px);
  5. contact: phone and WhatsApp.

### T2. The mega panel: two panes instead of a wall (P1)

* **Left pane**: the groups (the children of "Furnitures" in MAIN), ordered by `menuColumn` and
  then position, with "All products" first. Rows are 40 px with 15 px text and a chevron, and the
  active row is tinted cream.
* **Right pane**: the active group's name (Fraunces) with its product count when the tree has one,
  then its children in up to 3 balanced columns (2 columns at 1024–1279), then "View all {group} ›".
  If a group has more children than fit, the right pane scrolls; the page never does.
* **Pattern**: vertical WAI-ARIA tabs inside the existing disclosure. Every group's panel is
  rendered on the server and the inactive ones are `hidden`, so switching costs no fetch.
  * Pointer: hovering a group switches the pane after an 80 ms intent delay.
  * Keyboard: arrows move within the groups, Tab enters the pane, and Esc closes the panel and
    returns focus to its trigger.
* **Size**: the container width (max 1280), a fixed height between 440 and 520 px, and no
  overflow at 1024.
* **Measured targets**: at most 40 links visible at once; no group label wraps beyond one line
  from 1280 up; no two text boxes intersect (an automated check).

### T3. Product card v2: one structure everywhere (P2, P8)

This becomes the base Prompt 05 builds on.

* **Rows**, in a fixed order, with heights shared across a row through CSS subgrid in grids
  **and** rails:
  1. the image: 1:1 with the 14 px radius (the owner's decision);
  2. the eyebrow: one line, with an ellipsis;
  3. the name: two lines reserved, clamped;
  4. the price: **one line** with the price, compare-at and savings; compare-at is the first thing
     dropped when space runs short;
  5. the status: **one line, one message**, by priority: out of stock > only a few left > made to
     order with lead time > pre-order > nothing;
  6. the swatches: a fixed 20 px row with up to 4 dots plus "+N". A SWATCH_IMAGE value without an
     image becomes a neutral dot with its label in the accessible name. **No text chips on cards.**
* **Badges**: **at most one** on the image, never one that repeats the price row (no SALE badge
  when the savings already show). Take the first badge the API lists that isn't redundant.
* **Density by the card's own width** (container queries):

  | Card width | Shows |
  | --- | --- |
  | < 168 px | image, name, price only (no eyebrow, swatches or compare-at) |
  | 168–239 px | everything except compare-at |
  | ≥ 240 px | everything |

* **At 320 px**: 2 columns with a 12 px gap.
* **No image yet** (products will get photos later through the admin): the card keeps the exact
  frame and row structure with the D10 panel (oat, monogram, accessible name), so a row mixing cards
  with and without photos still lines up.
* **Measured target**: in every row of every grid and rail, the price baselines share one y
  (±1 px) at 1440, 820 and 390.

### T4. The home fallback: shorter, structured, still honest (P3, P4, P5)

* **Hero**:
  * The headline size follows its length: ≤ 40 characters → display XL; 41–80 → display L; more
    than 80 → display M. It wraps to at most 4 lines on a phone.
  * **Desktop: two columns.** Left: the headline and the two CTAs. Right: the `site.usp_lines` as a
    compact numbered list. This **replaces** the separate "Why ClearWood" section; nothing is lost.
  * **Phone**: the headline and the CTAs, then the selling points as a compact 2 × 2 grid
    (≤ 200 px tall).
* **Shop by category**:
  * If every category in the set has an image, use 4:5 image tiles in a rail.
  * Otherwise use **compact text cards**: the name in Fraunces, the product count and an arrow,
    about 96 px tall, in a 2-column grid on phones and 4–6 per row on desktop. **Never an empty
    frame.**
* **New arrivals and Best sellers**: **one-row rails**, never multi-row grids on the home page.
  Desktop shows 4 cards with arrows, tablet 3, phone 2.2 with a peek. At most 8 items, plus "View
  all".
* **Measured targets, with the same content**: home height ≤ 3,800 px at 390 × 844 (from 5,915)
  and ≤ 3,600 px at 1440 × 900 (from 4,768).

### T5. Responsive verification at all 12 widths

Report a table for 320, 375, 390, 412, 480, 768, 820, 1024, 1280, 1366, 1440 and 1920: header
height, card width, columns or rail items visible, page height of `/`, and overflow (must be 0).
Open the mega panel at 1024, 1280, 1440 and 1920, and the drawer at 320 and 767.

### T6. Visual regression baselines

On the fake API, using Playwright `toHaveScreenshot` (animations disabled, fonts loaded,
`maxDiffPixelRatio: 0.01`), at 1440 and 390 where relevant:

* the header and the mega panel open;
* the drawer open;
* the home page;
* a card in each density, with and without an image.

Commit the baselines. They protect this structure in every later prompt.

### T7. Visual review (image budget: at most 10 views, 2 per message)

* Build **before and after** contact sheets for P1–P8 at 1440 and 390, and write notes to
  `.artifacts/screens/03B/NOTES.md` right after each view.
* Answer the design-QA checklist from `05-catalog-browse.md` B10, plus: "does the mega panel read
  in 3 seconds?" and "does a row of cards read as one line of products?"

## 5. Definition of done (measured, not asserted)

| Item | Target |
| --- | --- |
| Console | zero errors and warnings in `e2e:dev`, the fake e2e and the real e2e |
| Mega panel | ≤ 40 links visible at once; group labels one line from 1280 up; no intersecting text boxes; arrows, Tab, Esc and focus return work |
| Cards | aligned price baselines (±1 px) in grids and rails at 1440, 820 and 390; ≤ 1 badge; one status line; no text chips; all three densities |
| Header | ≤ 100 px at 320–480; a one-line announcement |
| Home | ≤ 3,800 px at 390 and ≤ 3,600 px at 1440; no empty tiles; no "Why ClearWood" duplication |
| Overflow | 0 at all 12 widths |
| Budgets | JS on `/` ≤ 150 KB gzip (and no more than 2 KB above today's 141.8 KB), CSS ≤ 35 KB, CLS 0 |
| Gates | `npm run verify` green; e2e fake, real and dev green; visual baselines committed |

## 6. Final message: the REPORT

End with this block (at most about 110 lines), then the RULES §14 handoff.

```
REPORT — Prompt 03B (structure and responsiveness pass)
A. P1–P10: each → fixed (how) → the measurement before → after
B. T5 table: width → header px → card px → visible columns or rail items → page height of / → overflow
C. Mega panel: links visible, label wraps, intersections, keyboard result
D. Card v2: densities shown, baseline alignment results, badge and status rules
E. Console: e2e:dev red before (quoted) → green after; fake and real e2e
F. Budgets: JS / CSS per route before → after; CLS
G. Visual regression: baselines added (names)
H. Spec amendments: DESIGN_LANGUAGE / PAGE_BLUEPRINTS sections, DECISIONS ids
I. Visual review: sheets viewed (≤ 10), design-QA answers
J. Deviations and open risks
K. Handoff (RULES §14)
```
