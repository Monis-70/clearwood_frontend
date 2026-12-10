# PROGRESS

> One entry per completed session. Newest first.

---

## 13B/14C checklist (live; the lead's brief of 2026-12-09, re-scoped: no cash on delivery)

Lock label `store-13b14c-20261209-0131-e071`. Each item: pending, in progress, or done with its
commits. A session pasted with the same brief resumes from the first item not done.

**Step 0.1** (2026-12-09 01:31 IST): storefront `main` = `origin/main` `8283cd0`, clean; the
backend's main checkout clean at `4ef517f` = its `origin/main` (Phase 3); `check-local-api.ps1
-Port 7181`: OK, launch `740ca5174357` serving `4ef517f`; locks: STACK free, HEAVY held by
`backend-p45-20261208-1538-3bb9` (its Part A gate).

| Item | State | Commits |
| --- | --- | --- |
| 0.1 the label, the state, this checklist | done | `ced05ae` |
| 0.2 baseline `npm run verify` (HEAVY) | done (03:56, at `ced05ae`): contracts, coverage, gates, typecheck, lint, format, 584 tests green; the build not run (a linked `node_modules`, D99) | — |
| 0.3 re-pin (STACK and HEAVY; L1) | done (03:57): backend `07d3c2e` (D92) | `0a938d2` |
| 0.4 the register (BC-43 done, BC-44 open, BC-46 renditions) | done: BC-43 DONE `66d7056`; BC-44, BC-46 (renditions) and BC-47 (the shipment DTO) open, backend Phases 4 – 5 | A7 |
| A1 the fake API at the pin | done | `8cc47b5` |
| A2 money (A-076, L3) | done (D94) | `8419f35` |
| A3 the order page: cancellation window (L4) and documents (L6) | done (D95; L6 to 13C, D97) | `2e91a79` |
| A4 BC-43 `hasPassword` (L5) | done (D96) | `0529bf7` |
| A5 the Phases 4 – 5 rows the pin includes (L1) | done (D98) | `3c70b2d` `9a82a43` `3563423` `885524e` `3ee0158` `9a46e34`; `41332c3` (the shipment e2e's words, found by the gate) |
| A6 e2e:real (Phase 3's assertions; the close tests) | done (run in the gate) | `754ca95` |
| A7 Part A's docs | done | `1493bce` |
| Part A gates (verify, e2e ×3) and push sequence | done: gated HEAD `41332c3`; pushed `8283cd0..41332c3` (04:44) | see the 13B entry below |
| B1 reference round 2 | done (2026-12-09 08:29): nine sites captured (`.research/round2/`), Pepperfry (403) and Benchmark's home (523) BLOCKED with evidence; `REFERENCE_ANALYSIS.md` §5, ten new principles | `a27a813` |
| B2 the design audit (`docs/DESIGN_AUDIT_14C.md`) | done: the capture tools (UX_OUT, UX_SET=design, `ux/layout.ts`, `ux:check`, baseline-diff, contact sheets); the "before" in `.artifacts/design-14c/before/` and `baselines-before/`; 24 findings (9 P1, 15 P2), the scores before → after | `52a9594`, `be08907`, `821a951`, `369c945`, `0cbd4e2`, `8f5a074` |
| B3 directions A, B and C | done: one token file per direction and its AA test; the ten states captured in each (`.artifacts/design-14c/directions/`); `docs/design/DIRECTIONS.md`, recommending A; the owner's gallery | `4cb9962`, `23aa93b`, `8f5a074` |
| B4 direction A built, the audit fixed | done: 21 findings fixed (every P1), each commit with its failing-first test and its moved baselines with their diff numbers (D110) | `55343f6` … `585b98f` (DESIGN_AUDIT_14C §3) |
| B5 the owner's guides | done (HOME_CMS_RECIPE, MEDIA_BRIEF, SHOT_LIST) | `d6632e5` |
| B6 the proof on the final code | done (2026-12-10, D112): the matrix in `.artifacts/ux-14c/` (nothing worse than 14A), Lighthouse (`.artifacts/perf-14c/`), JavaScript unchanged on every route, CSS 17.0 KB, fonts unchanged, the gallery, the last look (views 8 – 10 of 10, nothing to fix) | `10808d4`, `d69ab59` |
| B7 Part B's docs | done: DESIGN_LANGUAGE, PAGE_BLUEPRINTS, DIRECTIONS, DESIGN_AUDIT_14C, D100 – D112, `14c-design-elevation.md`, the index, PLAN §1k | `22bfeb1`, `dcf3c37`, `aaf6169`, `8f5a074`, and the commit holding this line |
| Part B gates (verify, e2e ×3), the real-stack checks and the final push | the last step, from the commit holding this line: the HEAVY gates on it, then the push sequence (STACK and HEAVY); nothing tracked changes after it, so its range and results are only in the session's report | — |

---

## 2026-12-10 — Prompt 14C (Part B of the 13B/14C brief: the design pass)

**Complete; the HEAVY gates and the final push follow the commit holding this entry** (their range
and results are only in the session's report). Run beside the backend's Phases 4 – 5 and the
admin's pass 5 under the lead's STACK and HEAVY locks (label `store-13b14c-20261209-0131-e071`);
the backend and the admin read-only. Most of B4 was written in a worktree while the admin held
HEAVY (as in D99) and landed on main after the "before" capture; each fix is its own commit with a
failing-first test and its moved baselines with their numbers (D110).

* **Research** (B1, `REFERENCE_ANALYSIS.md` §5): the makers' shops tell the story with one large
  photograph, one short headline and one link per band; sets are equal tiles in one treatment;
  the product page earns trust with the piece in its own proportions beside a ruled table of
  facts, the drawing with the measurements; the marketplaces show what to avoid (offer stickers,
  EMI banners, popups at load).
* **The audit** (B2, `docs/DESIGN_AUDIT_14C.md`): 24 findings, 9 P1 and 15 P2; 22 STOREFRONT, 1
  BACKEND (V21), 1 ADMIN (V22). **21 fixed** (every P1); left: V15's words on phones (by design),
  V21 and V22 (asks), V23 (no change needed). Scores before → after in its §2.
* **Directions** (B3, D100): A "ClearWood refined" built (every 03A hue kept, plus the espresso
  band); B "Forest and brass" and C "Indigo and teak" previewed, every drawn pair AA;
  `DIRECTIONS.md` recommends A. The owner's gallery: `.artifacts/design-14c/index.html` (before
  and after) and `directions/index.html`.
* **Built** (B4, D101 – D108, D111): the 12 px wordmark; one grid; the designed sets; one category
  tile; card rows without dead space; the listing header band; related categories as cards; no
  bare price bar; the assurance block under "Add to cart"; the workshop claimed only from its
  field (L14); the gallery in each piece's own proportions; the drawing beside the measurements;
  the slider's controls on the picture from 768; the espresso band from the admin's `band-dark`;
  the order's progress as a timeline; the WhatsApp button stepping aside on the cart (while its
  summary shows) at every width; the account's sections as a set.
* **Guides** (B5): `HOME_CMS_RECIPE.md`, `MEDIA_BRIEF.md`, `SHOT_LIST.md`.
* **Proof** (B6, D112; the numbers in `docs/prompts/14c-design-elevation.md`): the whole matrix
  (`.artifacts/ux-14c/`, 1,869 cells) nothing worse than 14A's (text under 12 px 1,813 → 0, a
  covered control 2 → 0, a second h1 56 → 0, the new alignment checks 0); Lighthouse equal or
  better beyond noise (the product page on a phone: INP 240 → 168 ms); JavaScript unchanged on
  every route (`/` 146.7, the product page 149.8, `/cart` 150.7); CSS 16.4 → 17.0 KB; fonts
  unchanged; 40 of 68 baselines moved, each in its finding's commit; the last look found nothing
  to fix.
* **Asks** (D106): the backend: `manufacturedInHouse` on cart lines (or a public promise
  setting), for the workshop line in the cart and the checkout (V21); the admin: the palette as
  colour presets for announcements and banners, and the recipe's content guidance (V22, L17). The
  lead's tools (D110): naming `cms-home.spec.ts` runs the desktop and mobile projects in full; a
  command line through `powershell -File` loses its quoted arguments; a lock lapses while idle.
* **For the owner**: choose A, B or C in the gallery; the photographs (`SHOT_LIST.md`); the logo.

---

## 2026-12-09 — Prompt 13B (Part A of the 13B/14C brief: catch up with the backend, no cash on delivery)

**Complete and pushed** (`8283cd0..41332c3`). Re-scoped by the owner's decision of 2026-12-09
(online payment only, D93). Run beside the backend's Phases 4 – 5 and the admin's pass 5 under
the lead's STACK and HEAVY locks; the backend and the admin read-only.

* **The pin**: backend `07d3c2e` (`0a938d2`, D92): Phase 3 and the Part A of Phases 4 – 5.
* **Built**: A1 the fake at the pin; A2 money per GST head (D94); A3 the cancellation window
  (D95); A4 `hasPassword`: "Set a password" and closing by it (D96); A5 the rows `d4b5daa`,
  `2a470a8`, `c2ec7b5`, `b5bd676`'s address part, `774208c`, `87d80ed` (D98); A6 their real-stack
  proofs; A7 the glossary, D92 – D99 and the drafts. L6's credit notes and `ed85169`'s words go to
  13C (D97, D98).
* **Gates on the gated HEAD `41332c3`** (under HEAVY): `npm run verify` green (606 unit tests, all
  gates, the build, the bundle report); `npm run e2e` (fake API, 2 workers) 333 passed three
  times in a row (5.9, 5.8 and 6.0 min). The first attempt's pass found the shipment e2e still
  expecting the general words for the API's own 503 (my defect, fixed in `41332c3`).
* **The real-stack hold** (STACK and HEAVY, 04:27 – 04:45): `check-local-api.ps1 -Port 7181` OK,
  serving `07d3c2e` = the backend's `origin/main` = the pin; `contracts:check` and
  `--against-backend` OK (no row after the pin); `fake:fidelity` against :7181 **51 steps, 0
  differences**; `npm run e2e:real` **54 passed** (the window line equals the API's
  `cancellableUntil`; a code-made account sets a first password and closes by a code; a password
  account is offered no code; a taken email marked from `details.field`); `npm run e2e:dev` **6
  passed**, nothing logged; **D81's per-shopper proof passed** on a second API on :7187 (with the
  address A was limited after 3 and B still answered; without it B was refused too), its scratch
  database dropped and its uploads deleted. One server-side Node warning in e2e:real's log
  (`MaxListenersExceededWarning` on the standalone server's gzip under parallel requests), not a
  page console message.
* **JS per route** (gzip, against 14A): unchanged everywhere: `/` 146.7, the product page 149.8,
  `/cart` 150.7, the review 145.2, the confirmation 144.8, `/account` 144.7, the cancel page
  147.0, Security and the close page 147.8.
* **Asks for the lead** (named in words, D78): the cancellation-window ask (D95), the
  first-password ask (D96), the credit-note ask (D97); the lock helper's machine-wide activity
  scan (D99).

---

## 2026-12-07 — Prompt 14A (13A's owed real-API runs, then a full UI/UX quality pass of the shop that runs today)

**Complete; its Step 0 not run.** Run beside the admin's pass 4 and the backend's Phase 3 on one
machine, under the lead's limits: the backend and the admin read-only (the backend's checkout
`main` `a143814`, clean); no real-API run without the STACK GATE; never backend Phase 3's :7188;
no process stopped that this session did not start (the API on :7181, the admin's :3000, the
user's :3001 untouched); no deploy. Every build and gate ran against the fake API (:7998).

**Gates** (final tree):
* `npm run verify` against the fake API: 584 tests in 74 files (570 in 71 at 13A), 8/8 gates,
  contracts and coverage checks, every page within budget, `/` 146.7 KB JS and 16.4 KB CSS.
* `npm run e2e -- --workers=2` three passes in a row, no retries: 327 passed each time (6.3, 7.0
  and 6.2 min; 289 at 13A; new: the `errors` project's 20, the keyboard journeys' 7, the
  findings' tests). Two workers on the shared machine (D66). Seven earlier attempts stopped;
  each failure was classified, and fixed in its own commit where the code or a test was at
  fault:
  1. the CMS project's stores baseline, which F4 had moved (`1d67b9c`, compared first);
  2. a cart keyboard test pressing a key before React had hydrated the cart (`ffe6d9d`, test
     drift);
  3. the WhatsApp button's phone test, which found F12, a storefront bug (`2b7e456`);
  4. the keyboard journey asserting the `?welcome=new` address that the account drops once its
     notice is said (`0c12dd5`, test drift). Re-running the journeys then found two contexts that
     took over 30 s to close while the machine stalled (both workers at once, its CPU at 93 %;
     the page itself closes in 30 – 62 ms): the journeys, whose bodies had come within a second
     of the default 30 s, get 90 s (`6c7a5bc`; the config's note, `34232e4`);
  5. after two green passes, F12's own test: the first fix held only most of the time, as on a
     phone the field was replaced twice while its live check loaded (`7466fd3`, a storefront
     bug, D89);
  6. after a green pass, the machine, not the code: the site's `/api` rewrite got "read
     ECONNRESET" from the fake API on one suggestion request and answered a bare 500 (as once in
     13A's runs, on another path); 144 deliberate requests through the site at the keep-alive
     edge, and a standalone model of it, never reproduced it, so nothing changed (14B's draft
     carries it for deploy Option B);
  7. after a green pass, the phone baseline of the open filter sheet: a click right after
     `settle()` met the header still sliding back down, and Playwright's fourth try scrolled its
     target to the top, under the sheet (`780f14a`, test drift).
* `npm run fake:fidelity`, fake against fake: 55 steps, 0 differences.
* `npm run contracts:check -- --against-backend`: 29 shared files, 123 routes, backend `a143814`,
  matching its working tree.

**Step 0** (D84): the STACK GATE asked once; the lead was not available, so the stack was never
confirmed free and nothing ran against it. `16a045e`: D81's proof now takes its second API on
:7187 and refuses :7188 (backend Phase 3's). **Owed to 13B's Step 0**, on 14A's code: `npm run
e2e:real`, `npm run e2e:dev`, D81's per-shopper proof.

**Q1, the width matrix** (D85): `58d96a1` the tool and its gallery, `5cc73b5` two false signals.
74 states on 39 routes at the 12 widths, signed out, signed in and without JavaScript: 1,869
captures, each measured (overflow, clipping, targets, type size, raw values, money, dates,
shift, blank pages, heading order, axe). Gallery: `.artifacts/ux-14a/index.html` (route ×
width; git-ignored, `npm run ux:matrix && npm run ux:gallery`), re-captured on the final code
(touch targets under 44 px 245 → 0, covered controls 9 → 2; what is left is known, the audit's
list), the audit's own captures kept in `.artifacts/ux-14a-before/`. **The audit**
(`docs/UX_AUDIT_14.md`): 28 findings, 9 P1 and 19 P2; 27 STOREFRONT, 1 ADMIN, 0 BACKEND; 26
fixed, 2 left (F9, the wordmark, waits for the owner's logo; F11 is the admin's content).

**The fixes**, each with a test that fails without it: `3ee14e9` and `d970a96` R22 (`FieldChecks`,
UX_AUDIT_12 row 22), `12bd1b1` F1 (the filter sheet a modal; N1, its INP), `45b18fd` F2,
`26b3edc` F8, `766a67c` F3, `4cf4240` F4 (UX_AUDIT_12 row 17), `c1038e8` F7, `a9cfbde` F5,
`870edd8` F6 and C3, `c8d6edd` F10, `bf7e763` C1, C2, C4, C5 (the copy pass), `f6e1bc3` E1 – E8
(the error matrix, D88) and S1 (Open Graph, D90), `2b7e456` and `7466fd3` F12 (found by gate
passes: on a phone the delivery field's first tap could lose the keyboard and the first digits),
`fdb6883` the fake's failures on request; `1945138` and `1d67b9c` 36 baselines, each compared old
against new first.

**Q2, the glossary** (D87, `docs/COPY_GLOSSARY.md`, `src/tests/copy-glossary.test.ts`, 32 hits on
13A's tree).

**Q3, accessibility** (D89): axe on every matrix capture with JavaScript, 0 violations;
`49af688` seven keyboard-only journeys, focus visible at every stop, the drawer and the search
dialog give focus back; touch targets F2, F3, F4, F10; row 22; F12 (on a phone the delivery
field is no longer replaced while its live check loads, and where a form is replaced, the
island's own field takes the keyboard at once).

**Q4, performance** (D86, `c7293ff` Lighthouse 13.7.0 as a dev dependency): LCP 0.76 – 1.22 s on
phones and 0.55 – 0.65 s on desktop, CLS 0, INP within 200 ms on the seven pages after N1 (the
listing's "Filters" 216 → 152 ms; the product page's 240 ms reading in the final run was the busy
machine's, 136 ms re-measured). The enlarged images' cost named (D86), for 14B on real photos.

**Q5, SEO** (D90, `9722b53` the checker, `9ba92bc` its build ignored): 38 routes, 0 problems;
every public page its own Open Graph (S1).

**Q6, the error matrix** (D88): 238 rows on 13A's code found plain-text 500s (home, collections,
help) and blank pages without JavaScript (a piece, search, FAQ, CMS and help pages); 336 rows
after: every page answers 200 inside the shop's frame and says what it could not load, with a
way to try again, with and without JavaScript.

**JS per route** (gzip, against 13A): `/` 146.7 (146.6; +0.1, F12's hand-over in the shared
lazy-island helper), the product page 149.8 (149.6; +0.2, F12), `/cart` 150.7 (150.4; +0.3, the
shared `leadTimeText`, C3), the review 145.2 (145.2), `/account` 144.7 (144.7), the cancel page
147.0 (145.6) and `/account/security` and `/close` 147.8 (146.4) (+1.4, `FieldChecks`, R22),
`/account/closed` 143.5 (143.5), `/track-order/shipment` 143.5 (143.5). Every route's budget test
passes (the cart's `/` + 12 KB, the product page's `/` + 8 KB and 150 KB, the bundle report's 150
KB for the prerendered pages).

**Raised for the lead** (register ids only, D78): the backend's `SITEMAP_BASE_URL` must be the
storefront's public origin in production (D90; 14B's deploy checklist); the renditions ask
(still not registered); BC-43 and BC-44 as at 13A. Nothing new for the backend's code. For 14B's
infrastructure pack: Next's `/api` rewrite answers a bare 500 when its upstream connection is
reset (seen twice on the fake stack under load); it is the shoppers' path only under deploy
Option B.

**Pushed** (fast-forward, `origin/main` an ancestor): `7d965bd..` this entry's commit, 31 commits
(the 30 above and this record), after the gates above. A push deploys nothing.

**Next**: 13B after the backend's Phase 3 is pushed (`docs/prompts/13b-cod-contract.md`; its Step
0: the three runs above, the register re-checked, the re-pin); then 13C and 14B
(`docs/prompts/14-hardening-launch.md`).

---

## 2026-12-07 — Prompt 13A (12B reviewed and pushed, the shipment page, one budget per shopper, the small items, the plan)

**Complete.** Run beside the admin's pass 3 and the backend's Phase 3 on one machine (its CPU at
76 to 93%), under the lead's hard limits: the backend and the admin read-only (the backend's
checkout `main` `a143814`, clean, never fetched, merged or checked out); no real-API run before
the lead's STACK GATE; no process stopped that this session did not start (the API on :7181,
started by 12B, left running; the admin's :3000 and the user's `next dev` on :3001 untouched);
no secret printed; no deploy. Every build and gate before the STACK GATE ran against the fake API
(:7998).

**Gates** (final tree):
* `npm run verify` against the fake API: 570 tests in 71 files (558 in 69 at the first push, 550
  in 68 at 12B), 8/8 gates, contracts and coverage checks, every page within budget, `/` 146.6
  KB JS and 16.4 KB CSS.
* `npm run e2e -- --workers=2` three passes in a row, no retries: 289 passed in 9.3, 7.7 and
  7.6 min (281 at the first push, 280 at 12B). Two workers on the shared machine (D66).
* `npm run contracts:check -- --against-backend` green: 29 shared files, 123 routes, backend
  `a143814`, matching its working tree.
* `fake:fidelity`, fake against fake (item 3): 55 steps, 0 differences.

**Item 1, 12B reviewed and pushed** (D79): an independent review of `d07b78e..f4791bd` (39
commits). Five findings, each fixed in its own commit with a test that fails without it:
`0eb2e17` the production nginx site answered 404 for every form (high, outside the range; also
found in 13A's own reading), `a3440cc` the close page's code step stays when a new code is
refused (medium), `0652970` a cancel that crossed a change says what changed, `219efbd`
`/account/closed` is never a sign-in's `next`, `61fb0a0` the cancel and close pages say a
sign-in's welcome; `c33b85f` D79. **First push**: `d07b78e..c33b85f`, 45 commits, fast-forward,
after `verify` (558 tests) and `e2e` (281 passed). `1b8a65f` adds finding 1's real-API test
(through the outbox).

**Item 2, the register's ids** `b9c5e50` (D78): "BC-40" is BC-43 (`hasPassword`), "BC-41" is
BC-44 (free delivery said in the breakdown), "BC-42" is the renditions ask (not registered yet).
Register ids only from now on.

**Item 3, the public shipment-tracking page** `591daa8` (D80, BC-32): `/track-order/shipment?awb=`,
a GET form and a server-rendered answer, the same with or without JavaScript and no script of its
own; noindex, `private, no-store`. Found: the status in D62's words, the courier, "Delivered" or
"Expected" (only on its way), the events. A malformed or unknown number at the field; the 429 and
a failure above the form. Asked as the shopper (D81); a found answer kept two minutes (D61's
store). `/track-order` links to it. The fake API answers the route as the backend does.

**Item 4, one rate-limit budget per shopper** `90a8254` (D81, BC-5's second half, Prompt 14's
item 1): the audit of every server-side call to a named-limiter route found each already sent
as the shopper. So that it stays so, the anonymous senders refuse those routes, and the
forwarded chain keeps its address entries (the nearest ten) instead of being dropped whole.
DEPLOY.md: nginx's `X-Forwarded-For` and the API's `TRUST_PROXY=loopback`
(`verify-production.sh` warns). The proof: `scripts/e2e/per-shopper-proof.mjs`.

**Item 5, the small items** (D82): `ca96f82` `OTP_RESEND_TOO_SOON` says how long to wait;
UX_AUDIT_12 rows 19 `2189ba2`, 20 `73970b1` and `32cfc55`, 23 `be8b80b`, 24 `7ef98af` (the
404's late element, measured frame by frame), 27 `cd29505`; `83f712e` `account-home-1440`,
stale since D67; `9d26150` D82. Images re-recorded only after comparing old and new, region by
region: `cart-1440`, `cart-issues-1440`, `wishlist-1440` (19), `mini-cart-1440` and `-390`,
`home-1440` and `-390` (20), `cart-390`, `cart-issues-390` (23), `pdp-in-stock-390`,
`pdp-made-to-order-390` (27), `account-home-1440`.

**Item 6, the plan** `6cc9018` (D83, PLAN-NEXT-PROMPTS §1j): the cash-on-delivery shop first,
the integrations last. 13 SUPERSEDED, kept for its inputs; this prompt's record
`13a-tracking-limits.md`; drafts 13B (after the backend's Phase 3), 13C (Phases 4 and 5), 15
(Phase 9) and 16 (Phase 10); 14 re-headed (after Phases 6 and 7, a cash-on-delivery launch
rehearsal, minus what 13A took).

**JS per route** (gzip, against 12B): `/` 146.6 (146.6), the product page 149.6 (149.6), `/cart`
150.4 (150.4), the review 145.2 (145.2), `/account` 144.7 (144.7), the cancel page 145.6
(145.6), `/account/security` and `/account/security/close` 146.4 (146.4), `/account/closed`
143.5 (143.5); new: `/track-order/shipment` 143.5, with 15.0 to 15.8 KB of HTML. No route grew.

**The STACK GATE**: asked once, after the fake-API gates; the lead was not
available to answer, so the stack was never confirmed free and nothing ran against it: no
`e2e:real`, no `e2e:dev`, no second API, no outbox read. **Owed to 13B's Step 0**, all written
and type-checked, none yet run on the real API:
* `npm run e2e:real`, which now holds `e2e-real/track-shipment.spec.ts` (item 3: from
  `/track-order`, a number nobody has is a miss in our words, axe-clean; a malformed one is
  refused at the field), the outbox test "a new sign-in code asked at once" (D82's words) and
  `1b8a65f`'s close-page code step (D79, finding 1), besides the fidelity run (50 steps against
  the real API at 12B; one step added since, the unknown tracking number).
* `npm run e2e:dev` (6 tests at 12B).
* D81's proof: a second API on :7188 (`TRUST_PROXY=loopback`, its own Redis prefix, 3 lookups a
  minute, from a session script), the production build, then `node
  scripts/e2e/per-shopper-proof.mjs`; expected "with the address A: answered ×3, limited; then
  B: answered", "without it A: answered ×3, limited; then B: limited".

**Raised for the lead** (register ids only, D78): BC-43 (13B's) and BC-44 (14 or the backend);
the renditions ask (not registered yet); the shared `PublicShipmentTrackingDto` with its OpenAPI
schema (D80, not registered yet). No ask for the per-shopper limits (D81: nothing needed one).

**Pushed** (the second of 13A's two pushes, fast-forward, `origin/main` an ancestor):
`c33b85f..` this entry's commit, 15 commits (the 14 above and this record), after the gates
above. A push deploys nothing.

**Next**: 13B after the backend's Phase 3 is pushed (`docs/prompts/13b-cod-contract.md`; its
Step 0: the three runs above, the register re-checked, the re-pin).

---

## 2026-12-06 — Prompt 12B (backend alignment and account completeness, FINAL)

**Complete.** Run on a free local stack after the backend's Phase 2 (`origin/main` `a143814`,
checked clean and equal to its `main` at the start and at the end). Baseline `a928fc0` (12B-1,
not pushed). The API on :7181 was restarted with the stack's own environment plus
`DEV_OUTBOX_ENABLED=true` (BC-28) and `INTERNAL_SSR_TOKEN` (BC-5) by a session script (D71,
AG-3); the storefront's untracked `.env.local` holds the matching `CLEARWOOD_INTERNAL_TOKEN`.
The admin's :3000 and the user's own `next dev` on :3001 were left running and untouched.

**Gates** (final tree):
* `npm run verify` green: 550 tests in 68 files (523 in 64 at 12B-1), 8/8 gates, contracts and
  coverage checks, every page within budget, `/` 146.6 KB JS and 16.4 KB CSS.
* `npm run e2e` three passes in a row, no retries, default workers (D66): 280 passed in 5.1, 5.6
  and 6.0 min (266 at 12B-1).
* `npm run e2e:real`: 49 passed in 5.3 min (41 at Prompt 11; 12A could not run it), with the
  fidelity run and the outbox server (:3102) inside it.
* `npm run e2e:dev`: 6 passed in 6.6 min; the account walk now ends by closing its own customer
  through the close page.
* `npm run contracts:check -- --against-backend` green.

**Step 0 and the pin** `020b8bf` (D71): every item the prompt lists is DELIVERED on `a143814`.
The backend's checkout was fast-forwarded to `origin/main` (no change of its own). 29 shared
files, 123 routes (+4: the sessions and close routes). Still open on the backend, nothing built:
BC-14, 16, 17, 18 (decisions), BC-15 (Phase 7), BC-39 (Phase 8, D13's old "BC-11"), A-030
(Phase 5).

**Phase 2, one commit per item** (D72 – D75):
* API client: `1f7036a` BC-5 (the SSR token on anonymous server reads only; a request bringing
  it from outside gets a 404), `a95395a` BC-7 (no personal route or write can get a cache
  policy).
* Catalog: `aaac1ba` BC-12 (`listingCount`), `93bc246` BC-11 (LARGE tiles, `subTile` and
  `gridTile` sizes), `d48417f` BC-8 (the announcement names its device; `device=ALL` not
  adopted, D73), `0c73b87` BC-4 (`/{slug}` links; the `/c/` 301 kept).
* Checkout: `75a363e` BC-31, `7801202` BC-36, `e06203a` BC-33, `f6b7360` BC-37, `43f5d59`
  BC-30, `fa8fdf8` BC-38, `8b06c97` BC-35.
* Account: `e6ee411` BC-34, `4ab02e5` BC-26 (the merge report from the sign-in, no second
  call), `897370b` BC-9, `7e62b33` BC-27, `721bb39` BC-29.

**New pages** (each works without JavaScript with 303 answers, is axe-clean, has a keyboard
test and a budget test):
* `/account/orders/{n}/cancel` (BC-9): typed CANCEL, an optional note, refusals reload the order
  with the reason; A-016's `ORDER_CHANGED` says the payment arrived.
* "Where you’re signed in" on `/account/security` (BC-27): device names, sign out one, sign out
  everywhere else.
* `/account/security/close` (BC-29): typed CLOSE MY ACCOUNT and the password (or a code while
  codes are live), then `/account/closed`: signed out, and told what was removed and what was
  kept.

**Proved on the real API** (D76):
* `fc804fb` fidelity: the first run against :7181 found 13 of 39 steps differing (126
  differences); the fake was corrected in 7 places, the scenario extended to 50 steps (cancel,
  sessions, close), 0 differences; it runs inside `e2e:real`.
* `b77baf6` BC-28: the development outbox on a second server (:3102) proves reset, code sign-in,
  A-001's claimed sign-in and contact-change code, A-002, and close by code.
* `8788c55`: A-039 (the stock comes back after a cancel), BC-9, BC-27, BC-29, BC-33, BC-36, BC-4
  and D65's `/account/otp` 404.
* `5e9697b`: BC-5 under a burst on a second API (:7187, 20 a minute): with the token 40 of 40
  renders answered, the API counted none; without it 18 answered, 22 refused; the header from
  a browser is a 404. UX_AUDIT_12 finding 26 on the real renditions: 446 images, 0 stretched,
  11 enlarged (the renditions ask, raised as "BC-42", not registered yet, D78).
* `ca0b43e`: A-002 on the real API waits for each answer and the API's clocks (one test).
* Not reproducible locally, each proved by the fake e2e and unit tests: A-001
  PASSWORD_REQUIRED, A-003, A-004, A-005, A-006, A-016; BC-31, BC-35, BC-38, BC-34 with content.

**Other commits**: `4102aa4` budget tests for the new pages, `114f226` the heart test waits for
the header's wiring (a race seen once under load), `fbd4337` e2e:dev closes its customer.
Baselines changed only where the UI did, each compared first: 4 cart images (the real engine
sends no zero delivery row, BC-44) and 2 order images (the DELIVERED order's sentence, BC-9).

**JS per route** (gzip, against 12A): `/` 146.6 (146.6), the product page 149.6 (149.6), `/cart`
150.4 (150.3), the review 145.2 (145.2), `/account` 144.7 (144.7); new: the cancel page 145.6,
`/account/security` and `/account/security/close` 146.4, `/account/closed` 143.5. Every route
within 12A + 0.1 KB.

**Raised** (D77, for the backend's register; raised as "BC-40", "BC-41" and "BC-42", renumbered
by D78): BC-43 `hasPassword`, BC-44 free delivery said in the breakdown, the renditions ask (not
registered yet); AG-3 the stack script's outbox and token. Admin notes in D77 (AG-1, shoppers'
cancels, two settings, portrait hero media).

**Not pushed**: 39 commits on `origin/main` `d07b78e` (12B-1 and 12B).

**Next**: Prompt 13 after the backend's Phases 3 and 4 (its inputs from 12B are in
`docs/prompts/13-payments-returns.md`).

---

## 2026-12-06 — Prompt 12B-1 (the backend's Phase 1 contract, adopted)

**Complete.** Run beside the backend agent building its Phase 2, under the prompt's hard limits:
nothing against :7181 and no local-stack command (no `e2e:real`, no `e2e:dev`, no `fake:fidelity`
against the real API). Only unit tests, the fake-API e2e (:3201 and :7998, checked free before
each start), `npm run verify` and `npm run build`, every build against the fake API (D69). **:7181,
:3101 and :3301 were not touched.** Baseline `d07b78e` (= `origin/main`): `npm run verify` green
(506 tests in 64 files, 8/8 gates, `/` 146.6 KB), built against the fake API. Final: `npm run
verify` green against the fake API (523 tests in 64 files, 8/8 gates, `/` 146.6 KB JS, CSS 16.4
KB). `npm run e2e -- --workers=2` twice in a row, no retries: 266 passed in 7.0 min, then 266
passed in 8.0 min (the machine shared with the backend agent). Every route's size equals 12A's
final run: `/` 146.6 KB, the product page 149.6 KB, `/cart` 150.3 KB, the review 145.2 KB,
`/account` 144.7 KB (the e2e budget tests).

**Item 1** `7eab5cf` (D69): pinned to backend `main` `dcd74fa`, checked clean and equal to
`origin/main` first. 3 shared files changed; 119 routes, none added or removed.
`contracts:check` (also `--against-backend`) and `coverage:check` green. D69 also corrects the
12A report: its closing build read public data from :7181.

**Item 2** `5f17f59`: the fake API answers Phase 1's codes as `dcd74fa` does (A-001 – A-006).
Later additions: a count of place requests (`a285ec8`) and the OTP driver switch (`7e8f7a9`).

**Item 3** (D70), one commit per AUDIT id: `346ddde` A-002, `49e0d0a` A-001, `a285ec8` A-003,
`3d30d22` A-006, `ac4f00f` A-004, `8e22ba3` A-005, `faa50f8` A-016. `7e8f7a9` proves A-001's
refusal with codes off, in a new `otp-off` Playwright project that runs after `cms`.

**Item 4**: a unit test per code. Six new fake-API e2e tests:
* the claimed sign-in;
* a new email saved only with its code;
* the refusal with codes off;
* a placement in progress;
* a coupon switched off at placement;
* a coupon not this buyer's at placement.

No visual baseline changed: every new state sits behind a steer or an address no baseline
visits.

**Not built** (as the prompt says): A-016's late-payment text and A-017's `COMPLETING` are
Prompt 13's inputs. A-006 and A-016 are mapped but cannot be reached from today's pages: there
are no options, and no cancel page.

**Notes**:
* Prompt 12A-2 (the lead's draft) asks to record its rulings as D69. 12B-1 took D69 and D70, so
  12A-2 takes the next free number (D71).
* The backend addendum's A-039 and A-030 sit on a local, unpushed backend branch
  (`work/phase1-2`), not on its `main`. They are 12B's (`12b-backend-alignment.md`).

**Next**: 12B after the backend's Phase 2: the real-API proof of these answers, and every Phase 2
item.

---

## 2026-12-05 — Prompt 12A (robustness and UX, backend-independent)

**Complete.** Run while the backend agent ran its Phases 1 and 2 on this machine, under the
prompt's hard limits: the fake stack only (:3201, :7998, checked free before each start), at most
2 Playwright workers, no `e2e:real`, no `e2e:dev`, no `contracts:sync`, no SQL. **:3101, :3301 and
:7181 were never touched** (the API's process changed during the session: the backend agent
restarted it). Baseline `20ede3a` (= `origin/main`): `npm run verify` green (461 tests in 60
files, 8/8 gates, `/` 146.6 KB). Final: `npm run verify` green (506 tests in 64 files, 8/8 gates,
`/` 146.6 KB JS, CSS 16.4 KB); `npm run e2e -- --workers=2` twice in a row, no retries: 260
passed in 5.0 min, then 260 passed in 5.0 min; the product page 149.6 KB (unchanged).

**Part 0**: `f593132` the lead's rulings on Prompt 11 (D64); `6dbf60a` the re-plan: 12A (this
prompt, READY), 12B (backend alignment, DRAFT), 13 (payments and returns, DRAFT), 14 (hardening
and launch, the old 12, DRAFT); `docs/prompts/12a-robustness-ux.md` written in the 05–11 form.

**Part A**:
* A1 `e70434c` (D65): every `redirect()` and `notFound()` audited (22 rows, with file:line).
  Probed: without JavaScript both send Next's error document, which is blank, for `notFound()` as
  well as `redirect()`. Malformed account ids and order numbers are real 404s in the proxy; a
  session that ended or a blocked account (account ×8, cart, wishlist) gets `SignInFirst`, a
  0-second refresh with a link (checkout's pattern, now the shared `PageMessage`); an order or
  address that is not the customer's is said on the page; public pages render the branded
  not-found if a record vanishes after the proxy's check. `e2e/no-js-routing.spec.ts` proves every
  row with JavaScript off.
* A2 `a5bb0b8`: the fake API counts calls per test; the debounce test passes 5 of 5 on a reused
  stack.
* A3 `73e5da6`, `8421540`: `npm run fake:fidelity` (43 steps, shapes only; its comparator's unit
  tests); fake against fake: no difference. Its first run caught the fake answering 200 to a body
  the API's strict schemas refuse; the fake validates with the vendored schemas now.
* A4 `6d60a36`: the slowest walk traced and split (API setup), `test.slow()` kept on one walk
  only; unloaded `workers: 4`, recorded (D66).
* A5 `366c680`: direct tests for Prompt 11's helpers and handlers; `src/lib/checkout` 100 % lines
  but `model.ts` (98 %).

**Part B** `0a07633` (D67): the floating WhatsApp button's one route list
(`src/lib/shell/whatsapp.ts`: `/checkout`, `/account`, `/track-order`), hidden by CSS from the
routes' layouts (no JavaScript; Next 16's hidden `<Activity>` handled); 1 rem above the safe area,
above the product page's sticky bar, out of the way while a text field has focus; an e2e checks it
covers no control on five pages at 320, 390 and 768 (a probe at 1024–1920 too).

**Part C** (D68, `docs/UX_AUDIT_12.md`): 33 pages and states × 6 widths, 198 captures in
`.artifacts/screens/12a/` with contact sheets, measured in the page, plus focus and reduced-motion
probes; three image views. 16 P1 found and fixed (`0a07633`, `59098aa` touch targets, `a526941`
the toolbar count, `d788410` one primary action, `ac37151` the lead form's height, blur checks and
pincode); 9 P2 for Prompt 14; 2 for 12B (BC-38: a delivery estimate before a pincode). 24 phone
baselines re-recorded in `506d401`, each compared row by row first (the footer's 44 px contact
rows on all; the toolbar count, the zero-results button, the hidden button; `home-cms-390` also
predated Prompt 07's fix-up `e9cf094`).

**Deviations**: RULES §11's closing `npm run e2e:dev` was not run (the hard limits forbid :3301 and
the local API): 12B runs it, with `e2e:real` and the fidelity run against the real API. The OTP
row of the redirect audit is proven by the proxy's unit test only (the fake's OTP driver is live
for Prompt 10's tests).

**Next**: 12B after the backend's Phase 2 (`docs/prompts/12b-backend-alignment.md`).

---

## 2026-12-05 — Prompt 11 fix-ups and Prompt 11 (checkout and orders)

**Complete.** Backend `main` `41c3394` (Phase 0 of the backend's production program, 9 commits
on `bf82c0b`; not on origin yet: the backend's `origin/main` is `bf82c0b`). Baseline `14aebe0`
(= `origin/main`, Prompt 10 done). The local stack was up (`/version`: `payment: mock`,
`shipping: manual`, `mail` and `otp` `log`; admin on :3000; `npm run dev` on :3001). Final gates:
`npm run verify` green (461 tests in 60 files, 8/8 gates, `/` 146.6 KB), `npm run e2e` 243 passed
on a fresh stack, `npm run e2e:dev` 6 passed, `npm run e2e:real` 41 passed.

**Part 0, fix-ups**:
* 0.1: contracts re-pinned to backend `41c3394` (`npm run contracts:sync`), **formatting only**:
  Prettier re-wrapped `cms/blockRegistry.ts`, `enums.ts`, `schemas/cms.ts` and
  `schemas/fulfilment.ts` (backend `docs/CONTRACT_CHANGES.md`, `f885878`); 119 public routes, the
  route inventory identical apart from source lines; `contracts:check` green in both modes,
  `coverage:check` green.
* 0.2: the lead's rulings on Prompt 10's deviations recorded in D57: a streaming personal page may
  answer an unknown order with the branded not-found and 200 (noindex, private no-store; public
  pages keep real 404s); the two re-recorded mini-cart baselines are accepted.

**Prompt 11 READY**: finalised from the draft; 14 backend facts re-verified at `41c3394` (corrected:
init resolves addresses before serviceability and PATCH never checks it; the idempotency hash
excludes the path; the shipments and documents responses differ from their shared types; the
public AWB lookup has no item names; place ignores its `customerNote`); RULES §4's checkout bullet
corrected (F6, F7, F10).

**Prompt 11 Part A complete** (checkpoint A: `npm run verify` green, 453 tests in 60 files, 8/8
gates; `npm run e2e` 200 passed, the one failure the account axe walk running past 30 s under the
suite's load (it passes alone; now `test.slow()`)): A1 the personal client reaches checkout and
tracking (`6117e7c`); A2 the payment choice, the price change, the words and the place lock
(`34beb50`); A3 the handlers and the invoice (`e67e6d3`); A4 the fake API's checkout, tracking,
shipments, documents and invoice (`b58f894`).

**Prompt 11 Part B** (D58–D63):
* Pages: `5b893f2` the address fields shared with the address book (a name prefix for billing, no
  `required` on fields CSS may hide; the lookup fills prefixed fields; ActionForm keeps its
  problem's code as `data-problem`); `1380da2` `/checkout` (a guest's contact and address, a
  customer's book default first or a new address, billing the same unless unticked, the note) and
  `/checkout/{id}` (the pieces, the session's money, the estimate, Change address, cash on delivery
  or the assisted-order panel, Place order with one key per render); `4fb06e5` the confirmation
  and `/track-order`; `4ab6a08` the account's order: its shipments and "Download invoice";
  `6c4f329` checkout live (the cart and the mini cart lead with Checkout; "Rather talk to us?"
  stays on the cart page).
* Found while building, decided: a page `redirect()` under Cache Components only works with
  JavaScript (probed: 200, no `Location`, no refresh), so checkout's "go to the cart" is a 0 s
  refresh with a link (D58); a no-JavaScript server action loses its `useActionState` answer on
  resume, so tracking without JavaScript answers with a 303 to a two-minute answer id (D61); a
  customer's new address is checked with the public serviceability first, so one init would refuse
  is never saved.
* Tests: `0e97f39` 21 fake e2e tests (every §1 row with JavaScript off and on, axe on every page
  and state, a keyboard walk, a double click and a double submit → one order each, the trap,
  budgets); `68a3ef0` six checkout baselines (details, review, confirmation at 1440 and 390) and
  eight re-recorded on purpose (cart, cart with issues and mini cart lead with Checkout, decision
  10; the account's order shows its shipment and invoice link, allowed once); `0bc473e` e2e:real
  (decision 12) and e2e:dev.
* Fixed after review: `2b185d6` the real-stack captures showed every line as "A piece in your
  cart": the API numbers a breakdown's lines `L1`, `L2`… and pairs them with the cart's lines by
  position; checkout now does the same (guarded by product and variant), the fake API numbers its
  lines like the API, and e2e:real checks the names; `5862d86` a space between a shipment's status
  and its number (screen readers).
* B7 (admin UI only, D49; `.artifacts/b11/proofs/proofs.mjs`), every row PASS:

  | Change (admin UI) | Storefront | After | Restored |
  | --- | --- | --- | --- |
  | Chai Balcony Table (natural) ₹6,499 → ₹7,499 while a guest was on the review | "The total changed from ₹8,258 to ₹9,438", "Place order at ₹9,438", placed `CW/2026-27/000007` at ₹9,438 | 0.6 s | price emptied back to the base |
  | "Cancel order" on the guest's `000007` | `/track-order` (the guest's email) "Confirmed" → "Cancelled" | 0.4 s | cancelled |
  | `000008` (a customer's) → Processing | `/account/orders/{n}` and `/track-order` say "Being prepared" | 0.3 s | cancelled below |
  | "Ship items" (manual, draft) and "Issue tax invoice" | the shipment listed; "Download invoice" → `INV/2026-27/000001`, 200 `application/pdf`, private no-store | 0.5 s, 0.3 s | the invoice cannot be withdrawn (listed) |
  | "Cancel order" on `000008` | "Cancelled" | 0.3 s | stock 17 → 19 through "Adjust stock" (cancel returns none: A-039, AG-2) |

* Orders placed on the local stack (all cancelled): `CW/2026-27/000006` and `000009` (e2e:real,
  each one unit of Arjun Wingback Lounge Chair that cancel does not return, A-039; one order each
  from a double click and two plain-form submits of the same attempt), `000007` (the proofs' one
  guest order) and `000008` (the proofs' customer order, with draft shipment `CWS/2026-27/000005`
  and invoice `INV/2026-27/000001`).
* B8: 54 captures in `.artifacts/screens/11/` (9 states × 6 widths), contact sheets and
  `NOTES.md` (design checklist); six of eight image views.
* B9 (real stack, final build): `/checkout` LCP 1.38 s, CLS 0; the review LCP 1.28 s, CLS 0
  (390 × 844, 4× CPU, 150 ms RTT); JS: every checkout page loads less than `/` (145.8, 145.2,
  144.8, 145.4 KB vs 146.6); HTML 31–36 KB gzip; the product page 149.6 KB; every checkout page
  `private, no-cache, no-store`, noindex, `strict-origin-when-cross-origin`.
* B11 `e98b6d7`: `verify-production.sh` checks `/checkout` without cookies (307 to `/cart`,
  `private, no-store`) and `/track-order` (200, noindex, never public); the four lines pass on the
  local build.
* Gaps (D63): BC-30 to BC-37 and AG-2; BC-5, BC-9 and BC-29 referenced. Prompt 12 has a DRAFT
  (`docs/prompts/12-hardening-launch.md`, renumbered `14-hardening-launch.md` in the re-plan).
* Left behind (BC-29, no self-delete): customers `e2e-real-af9eafbf-654@example.com` (a first
  e2e:real attempt that reached another session's server, below; one piece in its cart),
  `e2e-real-4b5d13c2-56c`, `e2e-real-c58dc010-f81`, `e2e-real-9cc9c456-d6d`,
  `e2e-real-2468a423-5f1`, `proof11-customer-mxaey4ll`, `e2e-captures-3d84ee06-3`,
  `e2e-captures-a7f05d48-7`, `e2e-captures-7a6c4e61-e` and `e2e-dev-e9462b07-811` (all
  `@example.com`); the guest checkout sessions of the measurements and captures stay ACTIVE (no
  expiry jobs, A-028), their carts emptied.
* Environment: another session on this machine ran Prompt 10's e2e:real twice from its own copy
  (`C:\Users\mansuri.268\cw-sf-14aebe0`) and held :3101 meanwhile; this session waited for it
  rather than stop it.

---

## 2026-12-04 — Prompt 10 fix-ups and Prompt 10 (sign-in and the account)

**Complete.** Backend `main` `bf82c0b` (BC-23, BC-24 and BC-25 fixed). Baseline on `dab6138`
(= `origin/main`): `npm run verify` green (379 tests in 55 files, 8/8 gates, `/` 146.6 KB);
`npm run contracts:check -- --against-backend` failed as expected (`types/cart.ts` and the cart
routes' source lines changed). The local stack was up (API ready, `/version` drivers `mail: log`,
`otp: log`; admin on :3000; `npm run dev` on :3001).

**Part 0, fix-ups**:
* 0.1: contracts re-pinned to backend `bf82c0b` (`npm run contracts:sync`): `CartValidationDto`
  gains `droppedCoupon`; 119 public routes, unchanged apart from source lines;
  `contracts:check` green in both modes, `coverage:check` green.
* 0.2 (BC-24, D51): every cart write except "Fix my cart" names the version the page rendered
  as `If-Match` (island, mini cart, and a hidden `version` field in every no-JavaScript form); a
  409 reads the cart again and says what changed. The fake API keeps a real version with the
  backend's rule. Two tabs on one guest: the stale tab's Remove is refused and the line survives,
  on the fake API (with and without JavaScript) and on the local stack.
* 0.3 (BC-25, D53): "Fix my cart" reads the API's `droppedCoupon`; the `COUPON_INVALID`
  workaround and its unit test are gone. The fake API's `validate` answers `droppedCoupon`; e2e:
  a coupon the admin deleted is taken off by Fix my cart, which says it fixed the cart.
* 0.4 (BC-23, backend `b358026`, D48/D53): the B9 row "unpublish, then Publish now" re-run
  through the admin UI alone on Chai Balcony Table in a guest cart: UNAVAILABLE in 0.07 s, fine
  again 0.06 s after Publish now; `publishedAt` and the API's new-arrivals order identical
  before and after; `probe:local` identical. Local drift recorded, not repaired (D49): Prompt
  09's proofs had already re-stamped this product's seed date (2026-03-15 → 2026-12-03).

**Prompt 10 READY** (`82d194f`): finalised from the draft; 25 backend facts verified at `bf82c0b`.

**Prompt 10 Part A complete** (checkpoint A: `npm run verify` green, 424 tests in 58 files, 8/8
gates, `/` 146.6 KB; `npm run e2e` 186 passed): A1 the personal client reaches the customer's own
routes (`d25e90d`); A2 `safeNext`, the account words, `resolveCustomer` (`57da994`); A3 the form
handlers with the explicit merge (`adb01a0`); A4 the browser session (`ad5af78`); A5 the fake
API's customers (`8e74368`).

**Prompt 10 Part B** (D54–D57):
* Pages: `b370738` the sign-in pages (login, register, forgot and reset, the one-time code; the
  "contact us" state while mail is `log`); `c80a7ba` the account (home, profile, addresses,
  security, orders, the order at `/account/orders/CW%2F…`); `a9c0f44` the trap on `/cart` and
  `/wishlist` ("Signing you in…", never a guest by mistake) and the proxy's 307 for a guest's
  `/account/*`; `2a8e102` `/account/otp` is a real 404 while OTP is `log` (decided in the proxy:
  a page streams, D21), and only a 401 ends a session in the browser (the dev stack's CORS 403
  does not).
* Tests: `16433aa` 21 fake e2e tests (every §1 row with JavaScript off and on, axe on every page,
  keyboard walks, the trap, two tabs refreshing at once, `TOKEN_REUSE`, the merge notice);
  `057cf30` 8 baselines (login, register, account home, order detail at 1440 and 390);
  `0a061ee` e2e:real (a customer of its own: sign-in, profile, an address with the API's
  pincode autofill, the trap, sign-out; the seed's blocked customer) and e2e:dev; `76b91e9`
  e2e:real: a guest cart merged on sign-in through the API's explicit merge (BC-26's way round).
* Fixed after review: `28ff985` an order's GST is a note when prices include it and its number
  never breaks (found in the captures); `c846ebe` the orders list goes a page at a time
  (`?page=`, the API's `PaginationMeta`) instead of stopping at 20; `81ee924` the account's client
  islands carried tailwind-merge (8.6 KB, against D20): the full e2e caught `/cart` at `/` +
  12.3 KB; now `/cart` is 150.2 KB and every account page loads no more than `/`; Remove on an
  address is red as designed; `e2dd923` two e2e waits (the login's notice before its address,
  the pincode lookup before submitting); `733dcdf` the mini cart's two baselines re-recorded with
  the page behind at the top (on an idle machine Playwright's click scrolled the sticky header's
  link into view, 44 px at 390 and 94 px at 1440; under load it did not, so the 390 baseline
  failed in the full suite; the drawer is pixel-identical).
* B5 (admin UI only, D49; `.artifacts/b10/orders-proof.mjs`): Aarav's `CW/2026-27/000001`
  "Return requested" → "Delivered": `/account/orders` showed it 0.6 s after the save; back to
  "Return requested" 0.6 s, restored; `probe:local` identical. Drift: the order's timeline keeps
  the two customer-visible steps. Blocking a customer is not possible in the admin (AG-1: no
  customer screen; `/customers` has no page, the only related links are "Customer groups" and
  "Carts & wishlists"); the seed's blocked customer is told the account can't be used (e2e:real).
* B6: 54 captures in `.artifacts/screens/10/` (9 states × 6 widths) with `NOTES.md` (design
  checklist); 4 of 8 image views.
* B7 (real stack, final build): `/account/login` LCP 2.26 s (2.01 s in an earlier run), CLS 0;
  `/account` LCP 1.33 s, CLS 0 (390 × 844, 4× CPU, 150 ms RTT); HTML 30–34 KB gzip; every account
  page `private, no-cache, no-store` and `noindex, nofollow`; a guest's `/account` is a 307.
* Production: `96f013b` `verify-production.sh` checks `/account/login` (200, noindex, private)
  and `/account` without cookies (307 to the login, `private, no-store`); dry run on the local
  build: the four account lines PASS (TLS, robots, the media origin and `/_cw/status` fail by
  design locally). DEPLOY step 8.
* Docs: `282a72f` D54–D57 with the gaps BC-26 (the sign-in answer drops the merge report), BC-27
  (no customer sessions route), BC-28 (no dev outbox for reset and OTP), BC-29 (no self-delete)
  and AG-1 (no admin customer screen or block); RULES §8 (`cw:session`).
* e2e:dev: the account walk is a test of its own, and the long page walk is `test.slow()`: on
  `next dev` it took 134–172 s of its 180 s, and writing its trace (~100 MB) counts too.
* **Left behind** (the API has no self-delete, BC-29; never cleaned with SQL, D49):
  `e2e-real-64573640-b29`, `e2e-real-ff6a66fa-03e`, `e2e-real-a15fa353-5cf`,
  `e2e-real-d24ff232-603`, `e2e-real-e1a39c39-1af`, `e2e-real-b49b7665-be0`,
  `e2e-measure-43164238-3`, `e2e-measure-fab312a6-6`, `e2e-measure-f939500d-f`,
  `e2e-measure-af290890-e`, `e2e-captures-e32fdf75-f`, `e2e-dev-289e2321-cda`,
  `e2e-dev-fa934ecf-53c`, `e2e-dev-542aa8d3-b3e` (all `@example.com`), and one
  `e2e-dev-…@example.com` from the first e2e:dev run, which did not print its address yet. Each
  e2e:real run adds two, each e2e:dev run one; none keeps a cart line (the merge test empties its
  customer's cart).

**Gates** (HEAD before the docs commit, `1af7dfd`): `npm run verify` green (426 tests in 58 files,
8/8 gates, `/` 146.6 KB); `npm run e2e` 216/216 (product page 149.6 KB, `/cart` 150.2 KB, every
account page at or under `/`); `npm run e2e:real` 39/39; `npm run e2e:dev` 5/5; every commit since
`dab6138` typechecks and lints on its own. Next: Prompt 11 (checkout and orders), drafted (DRAFT,
not run): `docs/prompts/11-checkout-orders.md`.

---

## 2026-12-03 — Prompt 09 fix-ups and Prompt 09 (cart and wishlist)

**Complete.** Backend `main` `fc67b3e` (BC-21 and BC-22 fixed); `npm run contracts:check` OK
(pin `7a87ffb`). The local stack was up (API ready, admin on :3000, `npm run dev` on :3001).
Baseline on `7041d4f` (= `origin/main`): `npm run verify` green (348 tests in 50 files, 7/7
gates, `/` 146.6 KB JS).

**Part 0, fix-ups**:
* `91478ce` (0.1, BC-21): product suggestions show the API's THUMB rendition in a fixed 40 px
  box (lazy panel only, `alt=""`, text only when null); a unit test and an e2e test fail without
  it; only the two open-list baselines changed; the PDP guard stays green (D47, D48).
* `58524b5` (0.2, BC-22): re-proved through the admin UI alone (no SQL): trash → the product page
  404 in 1.2 s; Restore → DRAFT; "Publish now" → 200 → the product page 200 in 0.8 s, back in
  results in 0.9 s and suggestions in 1.0 s; `probe:local` identical. Not restorable: "Publish
  now" stamps a new `publishedAt`, so Chai Balcony Table is now the newest arrival (BC-23, D48).
* `8f8d9a3` (0.3): D49 and RULES §11: no direct database writes in proofs or tests; gate G-H
  enforces it for committed code (red with a probe, green without).

**Prompt 09 Part A** (Checkpoint A: `npm run verify` green, 378 tests in 55 files, 8/8 gates;
`npm run e2e` 150/150): `e57b12b` the personal server client and gate G-D (D50); `8dc03f8` the
cart view, actions and words; `c2a50ab` hints and recently viewed; `bf12700` the no-JavaScript
form handlers (PRG); `edf3207` the fake cart and wishlists. No cart write sends `version`: the API
ignores it (D51, BC-24).

**Prompt 09 Part B**:
* `f6ba0f9` `/cart` (one island fed the server's view, every action a form, money only from the
  breakdown, WhatsApp and phone instead of Checkout until Prompt 11, `CART_PROMO` last);
  `8dde5b7` the mini cart in `components/cart`, "View cart" live; `c4c3f6a` header badges,
  hearts and recently viewed through the lazy header wiring (no page's initial JS grew, D52);
  `4b1ef37` `/wishlist` and the shared view (404 for an unknown or revoked token, D53).
* Tests: `d9484d1` 18 fake e2e tests (JavaScript off and on, 409, failing and slow writes,
  issues and Fix my cart, keyboard, budgets, the fresh visitor's zero calls, hearts, share and
  revoke, recently viewed) and 12 baselines (cart, issues, empty, wishlist, shared, mini cart at
  1440 and 390; the earlier baselines hide the hearts and are unchanged); `0c9fef7` the sort test
  waits for hydration; `9714635` e2e:dev with a seeded cart, list and shared view;
  `4ac0c7a` e2e:real (a guest cart through the product page: quantity, an unknown coupon,
  pincode, save for later, wishlist share / shared view / revoke, and the PRG forms; all undone).
* Fixed after review: `ead0e35` the wiring never touches markup that may still be hydrating
  (e2e:dev found a hydration mismatch; the rail now lives in the wiring's own node and follows
  React's `<Activity>`-kept routes); `afe83a3` the shared view renders at request time;
  `008a895` "Fix my cart" that drops a deleted coupon says so (BC-25, found by B9); `beea115` the
  mini cart's Remove is a 44 px target (B10); `0fdcf16` the header's mini cart updates in place
  instead of remounting on every change; `e92b48e` after an action the keyboard lands on its
  result, never on `<body>` (keyboard e2e for every cart and wishlist action, the hearts and the
  mini cart); the wishlist's cards sit in subgrid rows and line totals keep their corner on
  phones (before the Part B commits).
* B9 (admin UI only, D49; a guest cart made through the storefront and emptied; all restored;
  `probe:local` identical, run twice): a variant's price → the price change and the new
  breakdown in 0.09 s; its stock → 0 → OUT_OF_STOCK in 0.13 s and "Fix my cart" removes the line;
  a new 10 % coupon applied in 0.30 s (discount = breakdown), deleted → COUPON_INVALID ("Your
  coupon no longer applies") in 0.09 s; unpublish → UNAVAILABLE in 0.12 s, publish → fine again
  in 0.08 s (BC-23: Chai Balcony Table's `publishedAt` is re-stamped each time).
* B11 (production build, real stack): `/cart` 149.2 KB JS (`/` + 2.6 KB), 32.6 KB HTML gzip
  with 3 lines, LCP 1.22 s and CLS 0 at 390 (4× CPU, 150 ms RTT; median of three cold runs);
  product page 149.6 KB (cap 150); a fresh visitor's listing makes no cart or wishlist call, a
  returning one `GET /cart/summary` and `GET /wishlists`. `/cart` and `/wishlist`:
  `private, no-cache, no-store`, `noindex, nofollow`; `verify-production.sh` checks both
  (`e4bdbea`, DEPLOY step 8).
* Captures in `.artifacts/screens/09/` (six widths, six states, real data, `NOTES.md` with the
  design checklist; 8 of 10 image views).
* Next: `docs/prompts/10-auth-account.md` drafted (DRAFT, not run): what Prompt 09 hands over, the
  backend facts to re-verify and the lead's open decisions (the silent-guest trap, the merge).

**Gates** (HEAD before the docs commit, `e92b48e`): `npm run verify` green (379 tests in 55 files,
8/8 gates, `/` 146.6 KB); `npm run e2e` 183/183 (product page 149.6 KB, `/cart` 149.2 KB);
`npm run e2e:dev` 4/4; `npm run e2e:real` 34/34; every commit typechecks and lints on its own.

---

## 2026-12-03 — Prompt 07 fix-ups (D46) and Prompt 08 (search)

**Complete.** Backend `main` `d75b0f7` (BC-19 and BC-20 fixed); `npm run contracts:check` OK (pin
`7a87ffb`). The local stack was down at the start (Docker stopped); it was started with
`stack.ps1 up`, `backend` and `admin`, plus `npm run dev` on :3001, and the gate passed
(`/catalog/resolve?path=/about-us` answers PAGE). An uncommitted, stale `00-INDEX.md` change (an
old status table) was discarded.

**Part 0, fix-ups** (each with a test that fails without it; D46):
* `81657f4` (0.1): gated islands print their server HTML on a cold first render: rails as server
  HTML with lazy controls, the delivery form as the check's fallback; `e2e/cold-server.spec.ts`.
* `e9cf094` (0.2): on phones the hero CTA leaves the WhatsApp button's lane (geometry e2e at 390,
  375 and 360; the button keeps its corner).
* `5a81fea` (0.3): BC-19 proof re-run through the admin UI (old URL 301 in 3.2 s, restored); an
  e2e:real test for a renamed page's 301; D42 and D39 updated.
* `dcc77cf` (0.4): no enquiry field depends on a form key (RULES §3.1): business fields in a
  "Buying for a business?" disclosure on every form; with it, a silent failure on budgets (a
  `toPaise` throw) fixed.
* `13d8654` (0.5): an HTML budget guard for the CMS home (desktop and phone, 60 KB gzip).

**Prompt 08** (`400ae7c`, finalised READY from the draft with the lead's 8 decisions; backend facts
verified in source):
* Part A: `9ce4053` `q` in the listing's URL state (`/search` only); `d876c3d` the `/search`
  reader (one call per search, the 422 as a message); `4c7fd30` the suggestion model and recent
  searches; `b840255` the fake API's search, suggest and `q` on the listing.
* Part B: `bc29a01` and `3edfc26` (room under the PDP cap: recent searches out of the shell's
  module, the toast region mounts with the first toast); `0ff79e4` the 404's ways on shared;
  `3b4bb5d` `/search`; `81e09fe` the lazy header panel and APG combobox; `21825ac`, `972d939`
  tests on the fake API, the real stack and the dev console; `956329d` the production check.
* One search = one `GET /search` (the backend logs every call); "Show more" reads
  `/catalog/products?q=`; nothing prefetches `/search`; no click beacon (D47). No redirect,
  did-you-mean or popular searches (the API has none); text-only suggestions (BC-21).
* B9 (admin UI, restored; `probe:local` identical; admin snapshot identical apart from price
  metadata): product rename found in 0.6 s; trash gone in 0.1–0.2 s (its restore needed a local
  database status reset: Restore returns DRAFT and the seed product fails the publish gate, BC-22);
  a synonym set in effect in 0.1 s (D48).

**Gates** (HEAD after the docs commit): `npm run verify` green (348 tests, 7/7 gates, `/` 146.6 KB);
`npm run e2e` 149/149 (the PDP guard at 149.5 KB, `/search` 145.4 KB); `npm run e2e:dev` 4/4;
`npm run e2e:real` 32/32; every commit typechecks on its own. `/search?q=sofa` on the real
stack: 52.6 KB HTML gzip, LCP 568 ms and CLS 0 at 390 (4× CPU, 150 ms RTT). Captures in
`.artifacts/screens/08/` (six widths, four states, `NOTES.md`).

**Next**: Prompt 09 (cart and wishlist) is drafted (`docs/prompts/09-cart-wishlist.md`, DRAFT);
the lead finalises it. Open for the lead: click-through analytics (`POST /search/click`), BC-21
(suggestion thumbnails) and BC-22 (seed products fail the publish gate).

---
## 2026-12-01 — Prompt 07 (home and CMS content): verification pass, four fixes

**Complete.** The same brief was sent again after Prompt 07 had been finished and pushed
(`eb9f401`), so this session re-checked it instead of redoing it. Baseline on `eb9f401`
(= `origin/main`): `npm run contracts:check` OK (pin `7a87ffb`; backend `main` `524633b`);
`npm run verify` green (328 tests, 7/7 gates); `npm run e2e` 121/121; `npm run e2e:real` 27/27.
Checking the code against the lead's 10 decisions, and then the failures the re-runs showed,
found four gaps, each fixed in its own commit with tests that fail without it:

* `cc63c9e`, lead decision 2: the unknown-type warning was written twice per fake e2e run (one
  copy of `src/lib/log.ts` per route bundle). It is now written once per process (D39).
* `e45ecc2`, lead decision 3 (pause on hover and focus, for both motion blocks): only the hero
  held. The countdown now holds while the pointer or keyboard focus is on it and shows the true
  time again when they leave. A press of its button applies at once (D40).
* `fda9e15`, §1 "a timed deal: without JavaScript the end date is printed": the countdown's
  `Suspense` fallback was empty, so the first render after a server start streamed the deadline
  in a hidden chunk. A page without JavaScript never showed it; the no-JS test failed both times
  it ran on a fresh server on its own. The fallback now prints the deadline (D40).
* `2d09efc`, lead decision 1 and §2.1 (the server renders the home): with JavaScript off, `/`
  showed only the loading skeleton (no `h1`, no blocks, no products) on desktop and phones. The
  home's `loading.tsx` boundary was outlined into a hidden chunk only a script reveals, the D28
  trap the listings had already left. Found through an e2e:real failure: the definition-of-done
  test read the home's cards right after `load`, before the script ran ("checked: none"). The
  home has no `loading.tsx` now (D39); a no-JS e2e covers each home.

**Gates after the fixes** (HEAD `b3f862d` plus this entry): `npm run verify` green (332 tests,
7/7 gates, `/` 146.8 KB JS; home HTML gzip 58.3 KB desktop and 45.9 KB phone, down from 59.4 and
46.6 without the skeleton and its reveal script); `npm run e2e` 123/123 (two new no-JS home tests;
the PDP budget guard green; no baseline changed); `npm run e2e:real` 27/27; `npm run e2e:dev`
4/4; each of the five new commits typechecks on its own. One more test-only commit, `b3f862d`:
two Prompt 06 keyboard tests now wait for the options to hydrate (the roving `tabindex`). One fake
run failed when an arrow key landed before hydration.
B9 evidence re-checked: the admin snapshots and probes in `.artifacts/b9-07/` are byte-identical,
and `npm run probe:local` today matches the post-proof probe line for line.

**Vitals, re-measured** (production build against the local API, 390 Pixel 7 profile, 4× CPU,
150 ms RTT, cache off): home LCP medians 1.99–2.50 s over five runs, CLS 0; at 1440, LCP 1.33 s,
CLS 0.0007 (the header re-fit, D25). The machine was slower than in the first run (`/about-us`
1.33–1.45 s against 1.14 s then). An interleaved A/B against the same code with `loading.tsx`
restored gave 1.97 vs 2.22 s (6 loads each) and 2.28 vs 2.50 s (4 loads each), with overlapping
spreads. In both, first paint = LCP comes after the scripts have downloaded (about 1.8 s), while
the hero image is in by about 0.6 s: on a 4× slower CPU the main thread decides, not the image.

**Noted, not changed**:

* One fake e2e run (of five) timed out in Prompt 05's `catalog.spec.ts` "unknown categories ...
  are the server-rendered 404": the second `page.goto` (`/a/b/no-such-thing`) never reached its
  load event, though its trace shows every request finished (404 in 12 ms). It runs first on a
  cold server and is slow there (8.6, 13.1, 8.7 and 23.2 s in the passing runs, against a 30 s
  limit).
* Prompt 06's gated islands (`LazyRail`, `DeliveryCheck`) also have empty `Suspense` fallbacks.
  On the first render after a server start, their server HTML (the relation rails) streams in a
  hidden chunk that a page without JavaScript never shows. Same fix as the countdown if wanted.

---

## 2026-12-01 — Prompt 07 (home and CMS content): COMPLETE

**Complete.** `npm run verify` green (328 tests, 7/7 gates, `/` 146.8 KB JS, CSS 14.8 KB, desktop
home HTML 59.4 KB); `npm run e2e` 121/121 (10 new baselines; the 26 existing ones unchanged);
`npm run e2e:dev` 4/4; `npm run e2e:real` 27/27. The prompt was finalised with the lead's 10
decisions (READY), then run.

**Done**

* Home: the CMS home when any block renders, otherwise the fallback composition, unchanged; both
  server-rendered with one `h1` and exactly one priority image (the first hero slide) (D39).
* One block registry for the 22 block types of the pinned contracts, typed by `BlockType`;
  unknown types dropped with one server warning; NEWSLETTER_SIGNUP and empty blocks render
  nothing; admin order kept; cream bands never touch; BC-20 (testimonial and store selection)
  applied by the reader (D39).
* Hero slider: fixed frame, server-rendered slides, pause/play, previous/next, dots (or "n / N"),
  no autoplay under reduced motion, holds on hover, focus, off screen and hidden tab. Countdown:
  deadline printed on the server, the live timer counts against the API's clock (one `GET
  /version`), with its own pause (D40).
* CMS HTML only through `CmsHtml` (sanitised on the server): `class` dropped, `h1` → `h2`, a
  repeated title dropped; site links stay in the app (prefetch, client navigation), external ones
  get `rel`, tel/mailto open in place; FAQ answers and help articles never embed; video as a
  facade (D41).
* Root CMS pages decided in the proxy (live → render with SEO and canonical, `/pages/{slug}` →
  301, unpublished or unknown → branded 404); policy pages as documents; the made-to-order
  "Cancellation terms" link appears only while the cancellation page is live (D42).
* FAQ (grouped, topic links, deep links, GET search `noindex`), help centre (index, topic,
  article), stores page (footer "+N more showrooms" links it), lead-form pages for offered forms
  (dialog in place with JavaScript, the page without) (D43).
* HTML budget: the desktop CMS home was 62.7 KB gzip; card and shell class lists are now written
  once (`@utility` + `@apply`, identical rendering) and the hover picture keeps only its WebP
  source: home 59.4 KB, `/products` 53.2 KB, product page 44.6 KB (D45).
* B11 (production build, 390, 4× CPU, 150 ms RTT, median of 3): home LCP 1.49 s, CMS page 1.14 s,
  FAQ 1.09 s, help article 1.03 s, stores 1.11 s; CLS 0 on all. At 1440 the home's LCP is 1.84 s;
  CLS 0.0007, the header's priority+ row re-fitting when the fonts arrive (every page, D25).
  JS: content pages 143.1–146.8 KB (≤ `/`), the product page 149.7 KB (the e2e guard green).
* B10 captures at 1366/1440/1920/412/390/375 in `.artifacts/screens/07/` (with `NOTES.md` and the
  design QA; a help article no longer repeats an excerpt cut from its own body). B12: 10
  baselines (CMS home and stores in the `cms` project; a CMS page, the FAQ and a help article; at
  1440 and 390).
* Fake API: every block type plus an unknown, empty, newsletter and scheduled block, pages (live,
  renamed, retired), FAQs, help articles with HTML to sanitise, stores; the CMS home, stores and
  the cancellation page behind a scenario switch used by the `cms` Playwright project, which runs
  last and restores the default (D44). 32 CMS e2e tests (registry, sanitising, links, hero and
  countdown with fake clocks, video facade, lead forms with and without JavaScript, routing and
  SEO, FAQ, help, stores, axe and 12-width overflow per page, keyboard walkthroughs, CLS) plus 10
  in the `cms` project (6 checks, 4 baselines). `e2e:real` picks pages, questions, articles,
  stores and forms from the API (D32); the Prompt 03 definition-of-done tests now take their cards
  from whatever the home shows. `verify-production.sh` checks a live CMS page (from the API's
  sitemap) 200, `/pages/…` 301, `/faq`, `/help`, `/stores` 200 (DEPLOY.md step 8).
* B9: eight admin-UI proofs, each visible on the storefront through instant refresh and restored:

  | Proof (admin UI) | Visible after |
  | --- | --- |
  | Block added to the home (no recipe UI: a Rich text block), then deleted | 2.4 s / 1.9 s |
  | Block text edited (Trust badges, item 1 label), then restored | 1.8 s / 2.5 s |
  | Two blocks reordered ("Move up" + "Save order"), then back | 1.8 s / 2.3 s |
  | Block scheduled for tomorrow ("Show from"): gone, then cleared | 1.7 s / 1.8 s |
  | Block deactivated ("Show on the page" off), then on | 1.7 s / 1.8 s |
  | Page created and published: 200 with its body | 1.2 s |
  | Page slug renamed: new URL 200; old URL **404** (BC-19) | 0.5 s |
  | Page unpublished: 404, then deleted | 1.2 s |
  | FAQ added (shown under its group on `/faq`), then deleted | 1.4 s / 1.3 s |

  `probe:local` identical before and after; the admin snapshot (the home page with every block's
  config, the pages list, the FAQs, the public home, FAQs and the proof page's status) is
  byte-identical. Left behind: the home page's history entries, the proof page's PAGE
  `SlugRedirect` and any soft-deleted rows the admin keeps. Evidence in `.artifacts/b9-07/`.
* Backend gaps: BC-19 (a renamed page's old URL 404s: the resolver's `findEntity` ignores PAGE
  redirects), BC-20 (TESTIMONIALS and STORE_LOCATOR hydration ignore the block's selection),
  BC-3 still open for PDP_SIDEBAR and CART_PROMO banners (not built, lead decision 7). Data
  note: the QA store photo is 1.6 : 1 in the 3:2 store frame (cropped, with a dev hint).
* Test fixes: the fake suite runs 5 workers (one server answers them all; more only slowed
  hydration enough to race tests), and the sticky-toolbar test scrolls once the header's island
  listens.
* Prompt 08 drafted (`docs/prompts/08-search.md`, DRAFT, not run).

**Next step**: the lead finalises Prompt 08 (search).

---
## 2026-11-30 — Prompt 06 (product detail): COMPLETE

**Complete.** `npm run verify` green (285 tests, 7/7 gates, `/` 144.4 KB JS, CSS 13.3 KB);
`npm run e2e` 73/73 (10 new product page baselines; the 16 existing ones unchanged);
`npm run e2e:dev` 4/4; `npm run e2e:real` 18/18. The prompt was finalised with the lead's 14
decisions (READY), then run.

**Done**

* Route: `/products/{slug}` is decided in the proxy: a live product renders, a renamed slug 301s,
  anything else is the branded 404. Cards link and prefetch on hover intent
  (`PRODUCT_PAGES_LIVE`) (D33).
* Data: four cached reads per render (the detail with its embedded options and related, the
  gallery, `/price`, the product's FAQs), `catalog`/`cms` tags, zero API calls on a warm render;
  one view beacon per view (sendBeacon, 429 ignored) (D33).
* Price only from the pricing engine (`/price` on the server, again on each variant change);
  MRP and "% off" only when the API returns a saving and the settings allow it (D33).
* Variants cascade without dead ends; impossible values stay focusable with the reason; option
  groups are radio groups that work as `GET ?variant=` links without JavaScript; `replaceState`,
  canonical without `?variant`; `/price` and `/gallery` load in parallel. Availability is one
  plain line; `stockQty` never reaches the browser (D34).
* Gallery in the API's order; lightbox (largest rendition, 2× zoom with pan and pinch, arrow keys,
  Esc, focus returns); dimension sheets in Dimensions; video only on request; 360 as a still; the
  designed empty state; only the first image is priority.
* Description, care and the manufacturing note as plain-text paragraphs; specification table;
  dimensions in cm and inches; FAQs sanitised again on the server (D38), hidden when none;
  relation rails hydrate near the viewport; no ratings (the API has none).
* Customise (WhatsApp and call from settings), delivery check (pincode remembered on the device,
  ETA and COD as returned), phone sticky bar (WhatsApp rides above it, safe area, no layout
  shift) (D36). Add to cart with one Idempotency-Key per click, guest cart, mini cart (lines,
  quantity, subtotal, remove); "View cart" and "Checkout" wait for `CART_PAGE_LIVE` (D35).
* SEO: title and description with fallbacks, absolute JSON-LD Product + Offer (price from
  `/price`) + BreadcrumbList. Back from a product page restores the listing (filters, pages,
  scroll), e2e-tested.
* JS (measured like `bundle:report`): product page 149.9 KB vs `/` 144.4 KB (+5.5; budgets
  `/` + 8 and the 150 KB cap), now guarded by an e2e test on the production build (D37); on
  demand: variant change 7.4 KB, lightbox 15.2 KB, mini cart 11.9 KB. HTML 45.0–46.5 KB gzip
  (budget 60).
* B11 (production build, 390, 4× CPU, 150 ms RTT): LCP medians 1.08–1.13 s, CLS 0 (three
  products). At 1440: LCP 0.90–0.91 s, CLS 0.0007–0.0044, all of it the header's main
  navigation measuring its "More" menu (D25), on `/` and `/products` too, not the product page.
* B10 captures at 1366/1440/1920/412/390/375 in `.artifacts/screens/06/` (with `NOTES.md` and the
  design QA). B12: 10 baselines (in stock, out of stock, made to order, customisable, lightbox
  open, at 1440 and 390).
* Fake API product fixtures (variants, impossible combinations, out of stock, made to order,
  customisable, no images, cart writes); 21 product e2e tests incl. axe on the page, lightbox and
  mini cart, a keyboard walkthrough and the JS/HTML budgets; `e2e:real` picks qualifying products
  from the API (D32);
  `e2e:dev` covers a product page; `verify-production.sh` checks a live product (200) and an
  unknown one (404), documented in DEPLOY.md step 8.
* B9: eight admin-UI proofs, each visible on the storefront through instant refresh and restored:

  | Proof (admin UI) | Visible after |
  | --- | --- |
  | Base price ₹32,999 → ₹33,499 | page 1.5 s, card 2.3 s |
  | Gallery: "Make primary" on the 3rd photo | 1.9 s |
  | Specification (Ashoka: Leg type) | 1.2 s |
  | Product FAQ added, then deleted | 0.7 s / 1.9 s (other products unaffected) |
  | One variant out of stock (7 → 0) | 1.8 s |
  | Customisation available | 1.4 s |
  | Slug renamed (old URL 301s) | 1.3 s / 1.4 s |
  | Hidden (deactivate) | 404 1.0 s, gone from the listing 1.6 s |

  `probe:local` identical before and after. The admin snapshot diff shows only the expected
  `SlugRedirect` (`amber-…-proof` → `amber-2-seater-fabric-sofa`). Also left behind: the
  soft-deleted proof FAQ, the stock ledger entries (7 → 0 → 7) and the guest carts from tests.
  Evidence is in `.artifacts/b9-06/`.
* Backend gaps: BC-17 (no customisation enquiry form key on any live surface: WhatsApp and call
  only), BC-18 (the admin gallery cannot move a photo across roles; "Save gallery" renumbers
  positions). Data notes: Amber's specifications are not linked to its primary category (the
  admin's spec save answers 422, which also blocks its publishing); no XLARGE renditions yet.
* Test fix: the card swipe e2e waits for the transition to settle before measuring (a timing race
  on a loaded machine; the card markup is unchanged).
* Prompt 07 drafted (`docs/prompts/07-home-cms.md`, DRAFT, not run).

**Next step**: the lead finalises Prompt 07 (home and CMS content).

---

## 2026-11-30 — Prompt 05 (catalog browse): COMPLETE

**Complete.** `npm run verify` green (258 tests, 7/7 gates, `/` 143.6 KB JS, CSS 12.5 KB);
`npm run e2e` 42/42 (9 new listing baselines; the 7 existing ones unchanged); `npm run e2e:dev`
4/4; `npm run e2e:real` 12/12 (was 10/12).

**Done (from the resume point below)**

* B1: on touch, a card with a room shot swipes between its two images (transforms, no scroll
  container: axe-clean), fetching the room shot only when a swipe starts, with dots, no layout
  shift and reduced motion respected; one shell-level island also prefetches marked site links
  after 150 ms of hover (never tel:, mailto:, other hosts; product links once Prompt 06 exists)
  (D31).
* B4: the toolbar sticks under the header and moves with its condense/reveal; the rail follows;
  phones keep one toolbar row and reach the sheet mid-list (D31).
* HTML: the 24-card `/products` from 60.5 to **54.8 KB gzip** (budget 60), `/` 48.8 → 44.8 KB (D30).
* §1 rows: "Show more" keeps the scroll and focuses the first new card; back navigation restores
  the filtered, extended listing and its scroll position. This needed fixes for Next's hidden
  preserved pages (duplicate ids), Link clicks and scroll restoration (D29). Sort, aligned card
  rows, the failure state (calm message + retry), axe on five listing states and the open sheet,
  and a keyboard walkthrough are now e2e-tested too.
* B9: eight admin-UI proofs on the real stack (rename + 301, move product, Proof collection,
  curated order in a category and a collection, non-filterable attribute, out of stock,
  deactivated child, category banner), each visible in 0.1–4 s through instant refresh and
  restored; `probe:local` identical before/after; exact admin-API snapshot diff with the residuals
  listed (`.artifacts/screens/05/NOTES.md`).
* B10 captures at 1366/1440/1920/412/390/375 (listing, filtered, sheet, zero results, SERVICE):
  no overflow, no console errors. B11 at 390, 4× CPU, 150 ms RTT: LCP 912–1248 ms, CLS 0.
  JS per listing route 147.2 KB vs `/` 144.3 KB (+2.9 KB, budget +8); filter commit median 83 ms;
  "Show more" 20.0 KB RSC.
* `e2e:real` independent of local data (D32); `verify-production.sh` checks the catalog routes
  (live category 200, `/products` 200, unknown 404, nested 301), documented in DEPLOY.md step 8.
* Prompt 06 drafted (`docs/prompts/06-product-detail.md`, DRAFT, not run).

**Next step**: the lead finalises Prompt 06 (product detail), then 07 (home/CMS).

---

## 2026-11-30 — Prompt 05 (catalog browse): PARTIAL (Part A complete, Part B core)

**Partial.** `npm run verify` green (254 tests, 7/7 gates, listing routes 144.3 KB JS vs `/`
143.0 KB, CSS 12.2 KB); `npm run e2e` 20/20 (visual baselines unchanged); `npm run e2e:dev` 4/4.

**Done**

* A1 the proxy decides catalog routes before rendering (D27): live category → internal
  `/{device}/c/{slug}`; nested path, product slug at the root, renamed slug → 301; unknown paths
  and collections → the server-rendered 404; rupee fields → 307 to paise. Open-redirect guard.
* A2 canonical listing URL state (round-trip tested); A3 the facet model (tested on a captured
  real response); A4 data readers; A5 cumulative pages from the admin's page size; A6 SEO
  (canonical, noindex on filtered/sorted/paged, JSON-LD absolute + BreadcrumbList).
* B (core): `/{slug}`, `/products`, `/collections`, `/collections/{slug}`; header band,
  sub-category tiles/chips, toolbar, chips, one GET filter form (rail ≥ 1024, sheet below),
  cumulative "Show more", empty/zero/failure states, SERVICE / INTERIOR_SOLUTION /
  MAKE_YOUR_OWN panels, description, related categories, the enhancement island.
* Measured on a production build against the local API: filter commit median 81 ms (10
  toggles); fresh landing 0 browser API calls, CLS 0.0007; phone first card at 563 px of 844, one
  priority image; desktop first row 93 % visible; 24-card `/products` HTML 60.5 KB gzip (budget
  60 KB: 0.5 KB over).

**Next step** (resume `docs/prompts/05-catalog-browse.md` here): B1 the touch image track and the
delegated hover-prefetch island; B4 the sticky toolbar following `--cw-header-collapse`; trim the
listing HTML under 60 KB gzip (the facet form is the bulk); B9 admin-UI proofs (rename + 301,
move product, "Proof collection", curated order, non-filterable attribute, out of stock,
deactivate child, category banner), restored and diffed with `probe:local`; B10 the capture set
at the six widths; B11 LCP/CLS at 390 (4× CPU, 150 ms RTT); B12 listing visual baselines (1440,
390: listing, filtered, sheet, zero results, SERVICE) and the remaining §1 rows (Show more
focus/scroll, back-navigation restore). Then Prompts 06 and 07 (not started).

---

## 2026-11-30 — Fix-up session (lead's list 0–8), before Prompt 05

**Complete.** `npm run verify` green (219 tests, 7/7 gates, `/` 143.0 KB JS); `npm run e2e`
13/13 (visual baselines unchanged); `npm run e2e:dev` 4/4; `npm run e2e:real` 10/12 (the 2
failures come from local QA data: the newest arrival is a square upload without a hover image).

**Done**

* 0 The previous session's 9 files reviewed and committed as 4 commits (D22 crop + tiles, the
  production review, `verify-production.sh`).
* 1 Contracts pinned at backend `7a87ffb` (main): `linkUrlSchema` (tel:/mailto:); the admin-only
  resolved-attributes route is pinned as not-for-storefront. tel:/mailto: menu items, banner
  buttons and announcement links open in place (`AdminLink`, `isDeviceHref`), tested.
* 2 `UMBRELLA_TAGS` + `endpoints.test.ts`: every cached endpoint carries catalog/nav/cms/settings;
  DEPLOY.md step 4 documents `STOREFRONT_REVALIDATE_URL=http://localhost:7190/_cw/revalidate`.
* 3–4 The whole FOOTER banner (subheadline, button, AA colours) and up to 3 showrooms (D23).
* 5 Priority+ main navigation: labels never wrap, overflow in "More" (D25); verified at
  1024/1280/1440 with 6/7/9 items in `e2e-dev/nav-overflow.spec.ts`.
* 6 Enquiry confirmation without the raw id, with the shop phone and hours (D26).
* 7 Tile `sizes` match the rail; a test proves every width is offered (D24). Home tiles stay at
  320w until backend BC-11.
* Local API restarted on `7a87ffb` (same QA launcher, `STOREFRONT_REVALIDATE_URL` → :3001),
  `cwlocal:` keys flushed. Admin proof: a tel: banner button reached the storefront on the first
  request after the save; a MySQL-only change (no push) stayed cached until revalidated.

**Next step**: Prompt 05 (catalog browse), `docs/prompts/05-catalog-browse.md`.

---

## 2026-10-07 — Prompt 03B (structure and responsiveness pass)

**Complete.** `npm run verify` green; e2e fake (smoke + 7 visual baselines), real and dev green.

**Done**

* T0 a clean dev console: `npm run e2e:dev` (red before: getServerSnapshot, the image
  `data-loaded` hydration mismatch, the catch-all's instant validation, a client-rendered 404);
  unmatched URLs now get a server-rendered branded 404 (`app/global-not-found.tsx`).
* T1 one-line announcement (header 97 px at 320–480) and a catalog-first drawer.
* T2 a two-pane mega panel (vertical tabs): 23 links visible, no wrapped labels or collisions.
* T3 card v2: six subgrid rows (price baselines aligned), density by card width, one badge, one
  status line, dot-only swatches; a cards variant of the rail.
* T4 a shorter home fallback: two-column hero with the selling points, category text cards,
  one-row rails (3,739 px at 390, 3,359 px at 1440).
* T5 the 12-width table (no overflow), T6 visual baselines, T7 before/after review.
* Decisions: D21. Spec amendments: DESIGN_LANGUAGE §15, PAGE_BLUEPRINTS §3b.

**Next step**: Prompt 05 (catalog), building on card v2 and the visual baselines.

---

## 2026-09-29 — Prompt 03 (foundation + brand shell): Part B complete

**Part B complete.** Checkpoint B met: `npm run verify` green (186 unit tests), fake e2e and real
e2e (definition-of-done spec: zero browser API calls on `/`, every image loads, SQUARE
`currentSrc` at DPR 1 and 2, hover swap, no hover image on touch, axe clean, keyboard paths),
gates G-A…G-G pass.

**Done (Part B)**

* B1 tokens (every DESIGN_LANGUAGE value as a CSS variable, tested); B2 self-hosted subset fonts
  (typical page 84 KB) with the inline ₹ face; B3/B4 layout primitives and UI kit; B5 responsive
  image; B6–B13 shell (announcement, utility bar, header, mega panel, mobile drawer, footer,
  WhatsApp, offline banner), product card, category tile, enquiry dialog; B14/B15 `/_cw/design`
  and `/_cw/proof`; B16 admin → storefront proof (local admin API; product, content, navigation
  and banner edits visible after one revalidate, then restored; footer/top-bar data fix kept);
  B17 visual review (3 fixes, commit 62fe71d); B18 measurements (see the Prompt 03 REPORT).
* Decisions: D20.

**Next step**: the next prompt listed in `docs/prompts/00-INDEX.md`, after the owner reviews the
Prompt 03 REPORT.

---

## 2026-09-29 — Prompt 03 (foundation + brand shell): Part A complete

**Part A complete.** Checkpoint A met: `npm run verify` green (contracts, coverage, 7 gates,
typecheck, lint, format, 127 unit tests with the media resolver at 100% branches, build, bundle
budget); both e2e smokes green (fake API 6/6, real local stack 4/4); `probe:local` 71 rows,
0 MISSING/FAIL; every task committed.

**Done (Part A)**

* A0 local backend restarted at cad49c2; A1 git + hygiene; A2 scaffold (exact versions); A3
  contracts vendored and pinned (28 files, 119 public routes); A4 endpoint registry (113),
  coverage gate, `probe:local`.
* A5 anonymous server client (Cache Components reads, per-request dedupe, call log); A6
  same-origin browser client; A7 the one error registry; A8 frame-aware media resolver; A9 URL
  and format helpers.
* A10 spikes → DECISIONS D11–D19 (same-origin API, Cache Components, device-segment proxy,
  `/_cw/revalidate`, CSP, ₹ subset plan, resolver rule, engineering choices).
* A11 `CORS_ORIGINS` += `:3001,:3101` in `admin_clearwood/local-stack/stack.ps1` (**uncommitted**,
  as instructed); guest `POST /api/v1/cart/items` from a `:3001` page: 403 before → 201 after,
  replay `Idempotent-Replay: true`, qty stays 1.
* A12 Playwright fake + real configs with shared guards, `/_cw/status`, standalone `npm start`,
  bundle budget (baseline 130.3 KB JS / 2.6 KB CSS gzip).
* A13 gates G-A…G-G, each proven red with a probe and green after reverting.

**Next step**: Part B, starting at B1 (tokens) in `docs/prompts/03-foundation.md`.

---

## 2026-09-29 — Prompt 01 (attempt 2): reference research + ClearWood design language

**Scope.** Research and design direction only. No application code, no backend change, no admin
change. The folder is still not a git repository (Prompt 03 creates it).

**Done**

* **Reference research.** Globus (10 pages plus the catalogue panel, services menu, footer, mobile
  menu and scrolled header) was reused from attempt 1; **Castlery** (`/us/all-products`,
  `/us/sofas`, a sofa PDP) and **Goodee** (`/collections/furniture`, a PDP, the facet panel, the
  sort control, the footer) were captured fresh — all status 200. **West Elm's category, listing
  and product pages are BLOCKED (403 "Restricted Access", geo)**; its home page, mega menu and
  mobile drawer were usable. Raw observations and every number are in `.research/NOTES.md`.
* **Image budget respected**: 2 images viewed (two contact sheets), against a limit of 10.
  Attempt 1 died at ~24. Everything else was read from the per-page DOM geometry dumps.
* **Deliverables written** in `docs/design/`: `REFERENCE_ANALYSIS.md`, `DESIGN_LANGUAGE.md`
  (normative), `PAGE_BLUEPRINTS.md`, `MEDIA_BRIEF.md`, `HOME_CMS_RECIPE.md`,
  `ADMIN_CONTROL_MAP.md`; plus `docs/DECISIONS.md` (D1–D10) and this file.
* **Backend and admin facts verified in source** (not assumed): the 22 CMS block types and their
  publish schemas and limits; the 119 non-admin routes; the rendition ladder and
  `CARD_RENDITION_LABELS`; `SQUARE`'s saliency crop; the seeded navigation, settings, testimonials
  and stores; and — for each media slot — **whether the owner can actually set it in the admin**.
* **Contrast**: all 38 documented pairs pass with the RULES §7 palette **unchanged**; the hero
  scrim minima were solved numerically rather than guessed.

**Decisions taken** (`docs/DECISIONS.md`): D1 card ratio 1 : 1 + a 330 px card cap + BC-2b =
`SQUARE`; D2 hero ratios and the solved scrim rule; D3 header heights and the 12-column mega panel;
D4 footer IA + the admin data fix; D5 desktop rail / mobile sheet filters; D6 PDP hybrid gallery +
accordions; D7 homepage composition and fallback; D8 motion spec and **no** contextual pointer
label; D9 type, spacing, grid and containers; D10 empty states.

**Corrections to earlier documents**

* There are **3** seeded stores (Peenya, Indiranagar, **Chennai**), not 2
  (`backend/prisma/seed/43-testimonials-stores.ts:86-120`). 8 testimonials is correct.
* `FOOTER_PRIMARY` and `FOOTER_SECONDARY` are **flat, 5 items each** — neither has children today,
  so the footer's column rule must handle both shapes.
* `site.usp_lines` is **read-only** in the admin (`site-settings-form.tsx:193-205`) → new **BC-10**.
* Category icon/banner, collection image/banner and `SWATCH_IMAGE` values have **no admin field at
  all**, so BC-3 alone will not make them editable.
* `/catalog/deals` exists as a public route and was missing from the Section Support Matrix.
* Navigation icons, testimonial avatars, banner media, page OG and the default OG image **are**
  settable in the admin today (they are simply ID-only in the public DTOs).

**Not done, deliberately**: no scaffold, no package install, no image download or upload, no git
init, no backend or admin change.

**Next step**: the lead reviews the Prompt 01 REPORT, sets BC-2b in `02A-backend-media-contract.md`
to `SQUARE`, adds **BC-10** (editable `site.usp_lines`) and the "admin media fields" request, then
finalises the next prompt. The owner makes the navigation data fix in
`DESIGN_LANGUAGE.md` §5.6.1 and answers the open inputs in the report.
