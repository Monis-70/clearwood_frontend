# PROMPT 14C — The design pass: theme, colour and layout (DONE)

> **Status: DONE (2026-12-10).** Part B of the lead's brief "PROMPT 13B + 14C" (Part A is
> `13b-cod-contract.md`). The owner asked on 2026-12-08 for the storefront's theme and layout to
> be "ekdum best": an Indian shopper should read it, within seconds, as a premium maker's own
> shop — calm, warm, crafted and trustworthy — and find it easy to buy from on a phone. This file
> is that brief's Part B as the storefront's own prompt, with what was done.

## The lead's bounds (L11 – L17)

- **Direction A**, "ClearWood refined", is built: every 03A hue keeps its value and role, plus a
  deep espresso band for at most one editorial band per page. **B** ("Forest and brass") and **C**
  ("Indigo and teak") are previews only, chosen later by the owner from a gallery; switching is a
  change to one token file. No dark mode.
- Fraunces and Inter stay (weights, sizes and tracking may be tuned). No new runtime dependency;
  zero JavaScript added to the product page; other catalog routes at most 1 KB with a reason; CSS
  ≤ 35 KB; no new API call. Content stays the admin's: no fake features, no stock photographs.
- At most 10 image views in the session; contact sheets, notes after each view, measurements first.

## What was done

| Item | Done | Commits |
| --- | --- | --- |
| B1 reference round 2 | Nine sites captured (five Indian, three workshop stories), Pepperfry and Benchmark's home BLOCKED with evidence; `REFERENCE_ANALYSIS.md` §5 with ten new principles | `a27a813` |
| B2 the audit | The capture tools (`UX_OUT`, `UX_SET=design`, `UX_DIRECTION`, `ux/layout.ts`, `npm run ux:check`, baseline-diff, contact sheets); the "before" kept in `.artifacts/design-14c/before/` and `baselines-before/`; `docs/DESIGN_AUDIT_14C.md`: 24 findings | `52a9594`, `be08907`, `821a951`, `369c945`, `0cbd4e2` |
| B3 directions | One token file per direction (`src/styles/directions/`), every drawn pair AA (`tokens.test.ts`); the ten states in each direction; `docs/design/DIRECTIONS.md`; the owner's gallery | `4cb9962`, `23aa93b` |
| B4 direction A and the fixes | The wordmark at 12 px; the designed set (any count fills its rows); one category tile; one grid; card rows without dead space; the listing header band; related categories; the price bar; the assurance block; the workshop claimed only from its field; the gallery's own proportions; the drawing; the slider's controls; the espresso band; the order timeline; the cart's WhatsApp button; the account's sections. Each commit carries its moved baselines and their pixel-diff numbers | `55343f6` … `585b98f` (DESIGN_AUDIT_14C §3) |
| B5 the owner's guides | `HOME_CMS_RECIPE.md` (counts, icons, `band-dark`, headings, the palette pairs), `MEDIA_BRIEF.md`, `SHOT_LIST.md` | `d6632e5` |
| B6 the proof | See "The proof" below (D112) | `10808d4` (the measurements) |
| B7 docs | `DESIGN_LANGUAGE.md` §0, §1.1 – §1.3, §2.1, §2.3, §14, §15; `PAGE_BLUEPRINTS.md` notes; `DESIGN_AUDIT_14C.md` §5; DECISIONS D100 – D112; this file; the index; PLAN §1k | `22bfeb1`, `dcf3c37`, `aaf6169`, `8f5a074`, the closing docs commit |

## The proof

On the final code (the tree of `10808d4`), under HEAVY (2026-12-10). The captures, Lighthouse and
the e2e budget tests ran on the fake API; the bundle report's build read the local API (see HTML).

- **The matrix** (B6.1): every state at the 12 widths, signed out and in, with and without
  JavaScript, into `.artifacts/ux-14c/` (1,869 cells, as many as 14A's). The first check found two
  measurement faults, fixed in `10808d4` (a control clipped out of sight counted as covered; a
  dialog's cell counting the page's h1 under it), and eight dialog states were captured again with
  `UX_REDO`. **The final folder is `.artifacts/ux-14c/`.** `UX_OUT=.artifacts/ux-14c npm run
  ux:check` against 14A's capture: nothing worse.

  | Check | 14A | 14C |
  | --- | --- | --- |
  | missing or failed cells, overflow, axe, targets under 44 px, raw API values, CLS above 0.01, HTTP errors, money, blank pages | 0 | 0 |
  | text under 12 px (the wordmark's 9 px line, F9) | 1,813 | 0 |
  | section edges, header actions, holes in a set, dead space between card rows, line length, photo fill (new in 14C) | not measured | 0 |
  | a control's centre under a fixed element | 2 | 0 |
  | more than one h1 (a dialog's cell no longer counts the page under it) | 56 | 0 |
  | clipped controls: the phone filter sheet's apply button while the sheet is closed | 70 | 70 |
  | console messages: the 404 page's own "404" | 36 | 36 |

  The WhatsApp button, reported as information (D107, D109): over words in 386 cells, over a
  control's corner (never its centre) in 133. The ten design states before and after (20 cells):
  TINY 20 → 0, EDGES 2 → 0, ACTION 1 → 0, HOLE 1 → 0, DEAD 2 → 0, MEASURE 1 → 0.
- **Lighthouse** (B6.2; `scripts/perf/lighthouse.mjs`, medians of 3; `.artifacts/perf-14c/`):

  | Page, form | Score | LCP (ms) | TBT (ms) | INP (ms) | CLS |
  | --- | --- | --- | --- | --- | --- |
  | home, phone | 1 → 1 | 1,217 → 1,215 | 65 → 37 | 64 → 56 | 0 → 0 |
  | home, desktop | 1 → 1 | 589 → 344 | 0 → 0 | 24 → 24 | 0 → 0 |
  | listing, phone | 0.99 → 1 | 933 → 859 | 126 → 59 | 176 → 112 | 0 → 0 |
  | listing, desktop | 1 → 1 | 587 → 591 | 2 → 0 | 24 → 24 | 0 → 0 |
  | product, phone | 0.99 → 1 | 949 → 887 | 103 → 63 | 240 → 168 | 0 → 0 |
  | product, desktop | 1 → 1 | 599 → 683 (5 runs: 619) | 0 → 0 | 48 → 40 | 0.0004 → 0 |
  | cart, phone | 0.99 → 1 | 859 → 848 | 101 → 57 | 0 → 0 | 0 → 0 |
  | cart, desktop | 1 → 1 | 545 → 542 | 0 → 0 | 0 → 0 | 0 → 0 |

  14A → 14C. The product page at 1440 was measured again with 5 runs
  (`.artifacts/perf-14c-product/`: 595, 688, 619, 233 and 700 ms): the fake's 16 px image makes
  its LCP noise, and its median is 619. The machine's benchmark index was higher than in 14A
  (about 3,150 – 3,730 against 2,000 – 2,950), so part of each gain is the machine. Every page is
  well inside RULES (LCP ≤ 2.5 s, CLS ≤ 0.05, INP ≤ 200 ms).
- **JavaScript per route** (B6.3; gzip; `npm run bundle:report` and the e2e budget tests on the
  final build): **no route changed** against 14A: `/` 146.7, the product page 149.8, `/cart`
  150.7, `/checkout` 147.1, the review 145.2, the confirmation 144.8, `/track-order` 146.7, the
  shipment page 143.5, `/account` 144.7, sign-in and register 147.0, a new address 147.4, an order
  and its cancel page 147.0, Security and the close page 147.8, `/collections`, `/help` and
  `/stores` 143.0, `/account/closed` 143.5. **CSS** 17.0 KB gzip on every page, against 16.4 in
  14A and 13B (+0.6 KB: the designed sets, the band, the timeline, the direction slots; the budget
  is 35). **HTML**: the e2e budget tests build against the fake API, as in 14A and 13B: the
  product page 24.2 → 25.1 KB against 13B (+0.9: the assurance block and the drawing beside the
  measurements; the budget is 60), every other page within 0.2 KB (Security's varies with the
  sessions the fake holds). The bundle report's prerendered pages are not
  comparable with 14A's: `npm run build` reads the local API's seed (as in 13B's gate), 14A's
  read the fake's, so `/` is 59.7 KB at 1440 (59.2 in 13B on the same data: +0.5 KB, the sets'
  markup) where 14A printed 21.5. **Fonts** unchanged
  (D17): the two latin files preloaded, 52,952 B (Fraunces) and 30,072 B (Inter), with the 1,080 B
  ₹ inlined: 84,104 B a page; the Latin Extended files (45,412 and 33,248 B) only where a page
  needs them; 162,764 B in all.
- **The owner's gallery** (B6.4): `.artifacts/design-14c/index.html`, before and after for the ten
  states at 390 and 1440 (40 pictures), and `directions/index.html`, A, B and C side by side (60);
  the checkout and order captures carry the note on the payment step.
- **The last look** (B6.5, image views 8 – 10 of 10; `.artifacts/design-14c/NOTES.md`): the ten
  states after at 390, and every moved baseline beside B2's copy (two sheets). Nothing wrong, no
  fix. **Baselines**: 40 of 68 moved against B2's copy, each in its finding's commit with its
  numbers (D110). The most moved: the search results (55.8 % at 390, 49.5 % at 1440), the listing
  (54.7 %, 41.3 %) and the filtered listing (53.4 %, 43.4 %), the product page (41.8 % at 1440),
  the CMS home (40.6 %, 29.1 %) and the stores page (32.0 % at 1440): the band, the tight rows, the
  assurance block and the designed sets. The 15 that moved by under 5 % are mostly the wordmark's
  line (F9): eight phone baselines moved by exactly its 20,695 px.

## Left, and for whom

- **The owner**: choose A, B or C (`.artifacts\design-14c\directions\index.html`); the photographs
  (`docs/design/SHOT_LIST.md`); the logo. Applying a chosen direction is a small follow-up: one
  token file, its DECISIONS entry, and the baselines.
- **The backend** (D106): the workshop line in the cart and the checkout needs
  `manufacturedInHouse` on cart lines (or a public promise setting).
- **The admin** (D106, L17): the palette as colour presets for announcements and banners; the
  recipe's content guidance.
- **Polish left** (DESIGN_AUDIT_14C §4): words under the WhatsApp button on phones (by design,
  D67); the prose measure (D109); the mega panel and the drawer, untouched by this pass.
