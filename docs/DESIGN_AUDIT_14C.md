# DESIGN_AUDIT_14C — the shop after Part A, looked at as a designer (14C B2)

> Prompt 14C, B2. The "before" is the shop as Part A left it (`9ecfe2d`), on the fake API: the ten
> states of `UX_SET=design` at 390 and 1440 in `.artifacts/design-14c/before/`, and every visual
> baseline in `.artifacts/design-14c/baselines-before/`. Findings are measured where they can be
> (`ux/layout.ts`, now part of every capture and of `npm run ux:check`); the rest are read from
> the code and the captures. P1 = the page looks broken or unfinished, hides what a shopper needs
> to decide, or contradicts the brand; P2 = polish.

## 1. Method

- **Captures**: `UX_OUT=.artifacts/design-14c/before UX_SET=design npm run ux:matrix`, then
  `npm run ux:gallery` (the same UX_OUT). Contact sheets: `scripts/ux/contact-sheet.mjs`.
- **Measurements** (`ux/layout.ts`, written for this audit, kept in every capture):
  - `edges` / `lefts`: the content edges of main's sections; a page should have one, the header's;
  - `actions`: a section header's action ("View all") that does not end on its content's edge;
  - `holes`: a designed set whose row leaves width empty (measured, not counted);
  - `dead`: space between one card row's last words and the next row, beyond the row gap;
  - `measure`: paragraphs wider than 68 characters a line;
  - `fill`: a product photo that fills under 70 % of its frame;
  - `fab`: what the WhatsApp button covers on the first screen.
- **The before, measured** (`ux:check` on `.artifacts/design-14c/before/`, 20 cells: ten states at
  390 and 1440): TINY 20 of 20 (the wordmark's 9 px line); EDGES 2 (the fallback and CMS homes at
  1440 start sections at 40 and 113 px); ACTION 1 (the FAQ's "All questions" ends at 1313 px, its
  answers at 785); HOLE 1 cell (the CMS home at 1440: categories 56 % of a row empty, testimonials
  34 %; its image-with-text was a false positive of the first row rule, fixed in the tool); DEAD 2
  (the listing: 74 px at 1440, 54 px at 390, beyond the row gap); MEASURE 1 (the 404, 78 average
  characters, 62 ch); the WhatsApp button over a control in 2 cells (the cart's Checkout and the
  slider's next button at 1440) and over words in 3; axe, overflow, targets, raw values, CLS: 0.
- **The lead's candidates** (14A's gallery) were each checked against the code, the captures and
  the measurements; kept only where shown.

## 2. Scores (1 – 5), before → after

Each surface scored on ten criteria, before (after Part A, `9ecfe2d`) → after (this pass): H
hierarchy · T typography · Co colour · R rhythm · A alignment · I imagery (with the fake's flat
images and the designed no-image states; real photographs will raise every I) · S the workshop
story · B buying confidence · M motion · Cn consistency.

| Surface | H | T | Co | R | A | I | S | B | M | Cn |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Home, CMS | 3 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 2 → 5 | 2 → 3 | 2 → 4 | 3 → 3 | 3 → 3 | 2 → 4 |
| Home, fallback | 3 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 2 → 5 | 2 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 3 → 4 |
| Listing | 3 → 4 | 4 → 4 | 4 → 4 | 2 → 4 | 3 → 5 | 3 → 3 | 2 → 2 | 3 → 4 | 3 → 3 | 3 → 4 |
| Product (in stock, made to order, out of stock) | 4 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 3 → 4 | 2 → 4 | 2 → 4 | 3 → 4 | 3 → 3 | 3 → 4 |
| Search | 3 → 3 | 4 → 4 | 4 → 4 | 2 → 4 | 3 → 5 | 3 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 3 → 4 |
| Cart | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 5 | 3 → 3 | 2 → 2 | 3 → 4 | 3 → 3 | 4 → 4 |
| Checkout steps | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 5 | 3 → 3 | 2 → 2 | 4 → 4 | 3 → 3 | 4 → 4 |
| Order page | 3 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 4 → 5 | 3 → 3 | 2 → 2 | 3 → 4 | 3 → 3 | 3 → 4 |
| Account | 3 → 4 | 4 → 4 | 4 → 4 | 3 → 4 | 3 → 5 | 3 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 3 → 4 |
| Help and content pages | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 4 | 3 → 5 | 3 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 4 → 4 |
| 404 | 4 → 4 | 4 → 4 | 4 → 4 | 4 → 4 | 3 → 5 | 3 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 4 → 4 |
| Header, mega panel, drawer, footer | 4 → 4 | 3 → 4 | 4 → 4 | 4 → 4 | 4 → 5 | 3 → 3 | 2 → 2 | 3 → 3 | 3 → 3 | 4 → 4 |

The story stays at 2 where no data exists to tell it (the cart, the checkout: an ask, D106) or
where the admin decides (the CMS pages); motion was already small and physical (underlines, a
0.98 press, eased sheets and drawers, all off under reduced motion) and was kept.

## 3. Findings

| Id | Route | Widths | State | What is wrong | Sev. | The fix | Owner | Commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V1 | every page | all | — | The provisional wordmark's second line is 9 px (F9): under the 12 px floor on every page (14A: TINY in 1813 of 1869 cells) | P1 | The line at the type scale's 12 px micro size | STOREFRONT | `55343f6` |
| V2 | `/` (CMS) | 1440 | 3 categories, one picture | Category tiles sit in a rail built for 4½, so 2 – 3 tiles leave over half the row empty (lead's candidate: confirmed) | P1 | The designed set (`cw-set`): any count fills its rows | STOREFRONT | `e0bad81` |
| V3 | `/` (CMS) | 1440 | 2 featured quotes | Two testimonials in a three-column grid leave a third of the row empty (confirmed) | P1 | `cw-set-cards` | STOREFRONT | `b8a32f0` |
| V4 | `/` (CMS) | 1440 | — | The FAQ sits in a 42 rem column on the 1280 container while "All questions" ends on that container's far edge (confirmed) | P2 | Two columns from 1024, the link under the heading; every section on one edge (V16) | STOREFRONT | `354cc63` |
| V5 | `/` (CMS) | all | 4 promises, one icon, one subtitle | The promise strip mixes an icon tile with text-only items (confirmed) | P2 | Icons only when every item has one; otherwise the walnut line on each | STOREFRONT | `bcbe470` |
| V6 | `/` (CMS) | 1440 | 2 slides | The slider's dots and controls take a 56 px band of their own under the hero (confirmed) | P2 | From 768 a porcelain pill on the picture's bottom-right corner | STOREFRONT | `a61d31c` |
| V7 | `/` (CMS) | 390 | 3 categories, one picture | An image tile (name below) beside a typographic tile (name inside) (confirmed) | P1 | One tile: a frame, the name below; a quiet panel without a picture | STOREFRONT | `e0bad81` |
| V8 | `/{category}` | 1440 | — | The header band holds only the h1; the count and the description sit outside it; sub-categories switch from chips to a short tile rail at 768 (confirmed) | P2 | One band: eyebrow, h1 and count, clamped description, chips; the banner above | STOREFRONT | `2c03592` |
| V9 | `/{category}`, `/products`, search | all | one-line names, no swatches | A blank reserved line under one-line names and an 8 px swatch strip on top of the row gap (confirmed) | P2 | Names take the lines they need (subgrid keeps rows aligned); the swatch margin comes with swatches | STOREFRONT | `0e20347` |
| V10 | `/{category}` | all | few price buckets | The Price filter draws one or two slivers on a line: reads as a broken control (confirmed) | P1 | The histogram from four buckets; the fields always | STOREFRONT | `048d3d4` |
| V11 | `/{category}` | all | one sibling | "Related categories" is a small uppercase label over small grey links: one small link (confirmed) | P2 | A section heading over compact category cards, in the set | STOREFRONT | `6cfed16` |
| V12 | `/products/{slug}` | all | workshop, warranty, assembly set | The three facts share one small grey line at the very bottom of the buy box (confirmed): the main promise is the quietest thing on the page | P1 | A designed assurance block under "Add to cart", body-size words, the workshop first | STOREFRONT | `bf7b8b3` |
| V13 | `/products/{slug}` | all | an upright piece | Every gallery frame is 4:3 with the photo contained, so an upright piece is a strip between two oat bands (confirmed in the code; the fixtures had no upright photo) | P1 | Each piece's own proportions (4:5 … 3:2), set by the server, no JavaScript | STOREFRONT | `b048226` |
| V14 | `/products/{slug}` | 1440 | a dimension sheet | The drawing fills up to 640 px under the table, the largest image of its section (confirmed) | P2 | Beside the measurements at 384 px, full size on a tap | STOREFRONT | `b42ad2c` |
| V15 | `/cart`; phones | 1440; 390 | a cart with lines; the first screen | Measured (`layout.fab`): at 1440 the WhatsApp button sat on the end of the cart summary's **Checkout** button (P1); on phones it covers words at the right edge of the first screen (the product page's "+ 18% GST", a card's eyebrow), never a control (14A's COVERED check) (P2) | P1 / P2 | The button steps aside on the cart at every width (the summary has its own "WhatsApp us"); the words under it on phones are left by design (D67: it never covers a control; words scroll from under it) | STOREFRONT | `49b0649` |
| V16 | most pages | 1280 – 1920 | — | Sections start on two edges 80 px apart: the 1440 container (header, rails) and the 1280 default | P2 | `Container` and `Section` default to the header's edge | STOREFRONT | `354cc63` |
| V17 | `/products/{slug}` | all | made to order | The made-to-order notice says "Made in our workshop" from the stock status, not from `manufacturedInHouse` (L14) | P1 | "Made to your order"; the workshop only from its field | STOREFRONT | `2594d0d` |
| V18 | `/` (CMS), `/stores` | all | 1, 2, 3 or 5 items | The badges (4 columns), showrooms (3), social tiles (3 / 6) and brands (a left wrap) leave holes at most counts | P2 | The designed set for each | STOREFRONT | `b8a32f0`, `bcbe470`, `eb74a90` |
| V19 | `/account/orders/{n}` | all | — | The order's progress is a run of small grey lines; the current step looks like the first | P2 | A calm timeline: a dot per step, the latest in walnut | STOREFRONT | `8ba1ef9` |
| V20 | `/` (CMS) | all | — | The workshop's story has no place of its own: every block sits on paper or cream | P2 | The espresso band on the block the admin marks `band-dark` | STOREFRONT | `fa8a2e3` |
| V21 | `/cart`, `/checkout` | all | — | No quiet workshop line where the shopper pays: no data backs one (cart lines lack `manufacturedInHouse`; no setting) | P2 | Ask (D106); nothing drawn until then | BACKEND | — |
| V22 | every page | all | an announcement | 14A's capture showed a navy announcement bar, outside the palette | P2 | Content guidance (HOME_CMS_RECIPE §5) and the presets ask (D106) | ADMIN | — |
| V23 | `404` | 1440 | — | The sentence under the h1 measured 78 average characters a line (the first metric); in the system's own unit it is 62 ch, inside DESIGN_LANGUAGE's 68 ch measure | P2 | None needed: the check now counts in ch (D109) | STOREFRONT | — |
| V24 | `/account` | 480 – 1920 | five sections | Five section panels two to a row leave the last row one panel beside a hole (view 2) | P2 | The designed set (`cw-set-cards`) | STOREFRONT | `585b98f` |

## 4. What is left, and why

- **P2, by design**: the WhatsApp button covers words at the right edge of a phone's first screen
  (the product page's "+ 18 % GST"), and in two after-cells the corner of a control at rest (the
  fallback home's second category card at 1440, a card's heart at 390): no control's centre (14A's
  COVERED check: 0), and a scroll frees them (D67, D107).
- **P2, the owner's choice**: the prose measure (42 rem ≈ 68 ch) holds about 89 average characters
  of 16 px Inter; narrowing it is a typographic choice for the owner's content pass (D109).
- **P2, BACKEND**: the quiet workshop line in the cart and the checkout (V21, D106).
- **P2, ADMIN**: the announcement and banner colours (V22): content guidance and the presets ask.
- **P2, not reached**: the mega panel and the drawer, and the empty, zero and error states, are in
  the refined language through the tokens and the grid only; no change of their own this pass.
- **Imagery**: every photograph slot is designed without a photograph; the owner's photographs
  (SHOT_LIST.md) are what lift the I column. The fake's images are flat 16 px squares.

Numbers: 24 findings — 9 P1 (V1, V2, V3, V7, V10, V12, V13, V15 at the cart, V17), 15 P2; owners:
22 STOREFRONT, 1 BACKEND (V21), 1 ADMIN (V22). Fixed: 21 — every P1, and the P2s worth their cost
(V4 – V6, V8, V9, V11, V14, V16, V18 – V20, V24). Left: V15's words on phones (by design), V21 and
V22 (asks), V23 (no change needed).

## 5. The proof on the final code (B6)

The whole matrix again (`.artifacts/ux-14c/`, 1,869 cells): `npm run ux:check` finds nothing worse
than 14A's capture: every hard check 0 (text under 12 px 1,813 → 0; the new alignment checks 0), a
control's centre covered 2 → 0, a second h1 56 → 0. The last look (image views 8 – 10) saw the ten
states after at 390 and all 40 moved baselines beside their B2 copies: every change is its
finding's, nothing to fix (D112). Lighthouse, JavaScript, CSS and fonts:
`docs/prompts/14c-design-elevation.md`, "The proof". The owner's gallery:
`.artifacts/design-14c/index.html` (before and after) and `directions/index.html`.
