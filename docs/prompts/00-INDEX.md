# ClearWood Storefront — Prompt Pack Index

## How we work: one step at a time

1. Open a **new** chat session in the folder the prompt names.
2. Paste the launcher message below as the first message (or paste the whole prompt file).
3. When the session ends, copy its final **REPORT** or **HANDOFF** block back into the lead session.
4. The lead checks the report against the repositories, updates the saved analysis in
   [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md), and finalises the next prompt. Only then run it.

**Launcher message** (swap in the prompt's file name):

```
Read docs/prompts/00-RULES.md, then execute docs/prompts/01-reference-research-design-language.md
exactly as written. It is your whole task for this session. Finish with the REPORT block it specifies.
```

For the backend prompts (02A, 02B), open `C:\Users\mansuri.268\Desktop\clearwood-backend-repo`
and use absolute paths:

```
Read C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\prompts\00-RULES.md, then execute
C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\prompts\02A-backend-media-contract.md exactly
as written. Finish with the handoff it specifies.
```

## Status

| # | Prompt | Open this folder | Status | Send the report to |
| --- | --- | --- | --- | --- |
| 00 | [00-RULES.md](00-RULES.md): binding rules for every session | — | FINAL | — |
| 01 | [01-reference-research-design-language.md](01-reference-research-design-language.md) | `frontend_clearwood` | **DONE + verified** (2026-09-29): `docs/design/` × 6, `DECISIONS.md` D1–D10, V1–V7 all green when re-run by the lead | sent to the reviewer |
| 02A | [02A-backend-media-contract.md](02A-backend-media-contract.md) (BC-1, BC-2, BC-2b=SQUARE, BC-3, BC-10) | `clearwood-backend-repo` | **DONE + verified** (2026-09-29): branch `feat/storefront-media-contract` @ `cad49c2`, 6 commits, not merged; backend suite 1142 pass / 0 fail | lead |
| 02B | [02B-backend-urls-seo-limits.md](02B-backend-urls-seo-limits.md) (BC-4 to BC-7, BC-11, BC-12) | `clearwood-backend-repo` | READY; run in a backend window any time before Prompt 09 (it can run alongside 05: backend tests use their own database). Same approval rule | lead |
| 03 | [03-foundation.md](03-foundation.md): foundation (Part A) + brand shell and product card (Part B) | `frontend_clearwood` | **DONE + verified** (2026-09-30): HEAD `5bb0405`, 22 commits; the lead re-ran `npm run verify`: 186 tests, 7/7 gates, budgets OK | sent to the reviewer |
| 04 | [04-stand-in-photography.md](04-stand-in-photography.md): licensed stock photos in the **local** admin only | — | **NOT NEEDED** (owner, 2026-10-07): the owner will upload real photos through the admin later. The UI is built and reviewed with the seed's demo images and its designed no-image states | — |
| 03B | [03B-structure-responsive-pass.md](03B-structure-responsive-pass.md): two-pane mega panel, card v2 structure, shorter home, clean dev console | `frontend_clearwood` | **DONE + verified** (2026-10-07): HEAD `1fa70b2`; the lead re-ran `npm run verify` (193 tests, 7/7 gates) and `npm run e2e:dev` (2/2) | sent to the reviewer |
| 05 | [05-catalog-browse.md](05-catalog-browse.md): landings, listings, filters, collections | `frontend_clearwood` | **DONE** (2026-11-30): `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B9 proofs restored; see `docs/PROGRESS.md` | lead + reviewer |
| 06 | [06-product-detail.md](06-product-detail.md): product detail page | `frontend_clearwood` | **DONE** (2026-11-30): `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B9 proofs restored; see `docs/PROGRESS.md` | lead + reviewer |
| 07 | [07-home-cms.md](07-home-cms.md): home and CMS content | `frontend_clearwood` | **DONE** (2026-12-01): `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B9 proofs restored; re-checked the same day against the lead's decisions (four fixes: the home without JavaScript, the countdown's hold and its deadline without JavaScript, one log line); see `docs/PROGRESS.md` | lead + reviewer |
| 08 | [08-search.md](08-search.md): search combobox and results | `frontend_clearwood` | **DONE** (2026-12-03): after the Prompt 07 fix-ups (D46); `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B9 proofs restored; see `docs/PROGRESS.md` | lead + reviewer |
| 09 | [09-cart-wishlist.md](09-cart-wishlist.md): cart and wishlist | `frontend_clearwood` | **DONE** (2026-12-03): after the fix-ups (BC-21 thumbnails, BC-22 re-proved, D49); `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B9 proofs restored; see `docs/PROGRESS.md` | lead |
| 10 | [10-auth-account.md](10-auth-account.md): sign-in and the account | `frontend_clearwood` | **DONE** (2026-12-04): after the fix-ups (BC-24 `If-Match`, BC-25 `droppedCoupon`, BC-23 re-proved); `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B5 proof restored; gaps BC-26–BC-29 and AG-1 (D54–D57); see `docs/PROGRESS.md` | lead |
| 11 | [11-checkout-orders.md](11-checkout-orders.md): checkout and orders | `frontend_clearwood` | **DONE** (2026-12-05): after the fix-ups (contracts at backend `41c3394`, the D57 rulings); `npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; B7 proofs restored (orders listed); gaps BC-30–BC-37 and AG-2 (D58–D63); see `docs/PROGRESS.md` | lead + reviewer |
| 12A | [12a-robustness-ux.md](12a-robustness-ux.md): robustness (the redirect audit, fake counters and fidelity, e2e under load, unit gaps), the WhatsApp button, a full UX review | `frontend_clearwood` | **DONE** (2026-12-05): fake stack only beside the running backend agent; `npm run verify` green (506 tests), `npm run e2e` (2 workers) 260 passed twice in a row, repeat-each=5, `fake:fidelity` fake against fake; D64–D68, BC-38, `docs/UX_AUDIT_12.md`; `e2e:dev` and `e2e:real` deferred to 12B by its hard limits; see `docs/PROGRESS.md` | lead + reviewer |
| 12B | [12b-backend-alignment.md](12b-backend-alignment.md): backend alignment and account completeness | `frontend_clearwood` | **DONE** (2026-12-06): **12B-1** pinned to backend `dcd74fa` (D69) and adopted its Phase 1 (D70: A-001 – A-006, A-016) on the fake API; **12B** pinned to `a143814` (D71), adopted Phase 2 (BC-4, 5, 7, 8, 9, 11, 12, 26 – 31, 33 – 38; D72 – D75) with the cancel, sessions and close-account pages, and proved Phase 1 and 2 on the real API (D76: fidelity 50 steps 0 differences, the outbox, BC-5 under a burst, finding 26); `npm run verify` green (550 tests), `npm run e2e` 280 passed three times in a row, `e2e:real` 49, `e2e:dev` 6, `contracts:check --against-backend`; asks raised as "BC-40" – "BC-42" (D77), the register's BC-43, BC-44 and one not yet registered (D78; registered since as BC-46, the renditions, D92); see `docs/PROGRESS.md` | lead |
| 13 | [13-payments-returns.md](13-payments-returns.md): online payment, guest COD verification, returns, shipment tracking | `frontend_clearwood` | SUPERSEDED (2026-12-07): split into 13A, 13B, 13C, 15 and 16 (D83, [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1j); kept for its inputs | lead |
| 13A | [13a-tracking-limits.md](13a-tracking-limits.md): push 12B after an independent review (D79), the register's ids (D78), the public shipment-tracking page (D80), one rate-limit budget per shopper (D81), the small open items (D82), the re-plan (D83) | `frontend_clearwood` | **DONE** (2026-12-07): fake API beside the admin's pass 3 and the backend's Phase 3; `npm run verify` green (570 tests), `npm run e2e` 289 passed three times in a row, `contracts:check --against-backend`; two pushes (`d07b78e..c33b85f`, then the rest); its real-API runs (`e2e:real`, `e2e:dev`, D81's proof) not run, no answer at the STACK GATE: 13B's Step 0; see `docs/PROGRESS.md` | lead + reviewer |
| 13B | [13b-cod-contract.md](13b-cod-contract.md): re-scoped by the owner's decision of 2026-12-09 (online payment only, D93): catch up with the backend without cash on delivery: the pin `07d3c2e` (D92), money per GST head (D94), the cancellation window (D95), `hasPassword` (D96), the Phases 4 – 5 rows in the pin (D98); documents to 13C (D97); the register: BC-43 done, BC-44, BC-46 (renditions) and BC-47 (the shipment DTO) open | `frontend_clearwood` | **DONE** (2026-12-09): Part A of the 13B/14C brief (D92 – D99); its gates and push in `docs/PROGRESS.md` | lead + reviewer |
| 13C | [13c-shipping-returns.md](13c-shipping-returns.md): manual shipping in words (RTO, LOST, cancellations) and shoppers' returns (A-047, A-017); from 13B: credit notes (D97), a gone shared list's words, every backend row after `07d3c2e` | `frontend_clearwood` | DRAFT (2026-12-07): after the backend's Phases 4 and 5 | lead + reviewer |
| 14A | [14a-ux-quality.md](14a-ux-quality.md): the owed real-API runs (Step 0), then a full UI/UX quality pass of the shop that runs today: the width matrix and audit (D85, `docs/UX_AUDIT_14.md`), the copy glossary (D87), accessibility (D89), performance (D86), SEO (D90), the error matrix (D88) | `frontend_clearwood` | **DONE** (2026-12-07): fake API beside the admin's pass 4 and the backend's Phase 3; 28 findings (9 P1), 26 fixed, 2 left (the logo, the admin's content); its Step 0 not run, no answer at the STACK GATE (D84): 13B's Step 0; see `docs/PROGRESS.md` | lead + reviewer |
| 14B | [14-hardening-launch.md](14-hardening-launch.md): production limits on the real stack, the infrastructure pack, the security review and the launch checklist (the rest of 14, was 12) | `frontend_clearwood` | DRAFT (2026-12-05; re-planned 2026-12-07, split 2026-12-07 D91): after the backend's Phases 6 and 7; the lead finalises it | lead + reviewer |
| 14C | [14c-design-elevation.md](14c-design-elevation.md): the design pass (Part B of the 13B/14C brief): direction A "ClearWood refined" built, B and C previewed for the owner; the design audit (`docs/DESIGN_AUDIT_14C.md`, 24 findings, 21 fixed); the designed sets, one grid, the listing band, the assurance block, the gallery's own proportions, the espresso band, the order timeline; the owner's guides (HOME_CMS_RECIPE, MEDIA_BRIEF, SHOT_LIST) | `frontend_clearwood` | **DONE** (2026-12-10; D100 – D112): `ux:check` on the whole matrix nothing worse than 14A, JavaScript unchanged on every route, the owner's gallery in `.artifacts/design-14c/`; applying the owner's choice of direction is a small follow-up; its gates and push in `docs/PROGRESS.md` and the session's report | lead + reviewer |
| 15 | [15-online-payment.md](15-online-payment.md): online payment (Razorpay), A-016's late payment, the cancel page's refund; from 2026-12-09 the only way to pay (D93): checkout online only, every cash-on-delivery word off the shopper's pages; the shop takes orders once it is live | `frontend_clearwood` | DRAFT (2026-12-07): after the backend's Phase 9 | lead + reviewer |
| 16 | [16-courier-tracking.md](16-courier-tracking.md): courier tracking detail (Shiprocket) | `frontend_clearwood` | DRAFT (2026-12-07): after the backend's Phase 10 | lead + reviewer |

**Order**: 01 ✓ → 02A ✓ → 03 ✓ → 03B ✓ → 05 ✓ → 06 ✓ → 07 ✓ → 08 ✓ → 09 ✓ → 10 ✓ → 11 ✓ → 12A ✓
→ 12B ✓ → 13A ✓ → 14A ✓ → 13B ✓ → 14C ✓ → **13C** (after Phases 4 and 5) → 14B (after Phases 6
and 7) → 15 (after Phase 9; the shop takes orders once it is live, with no cash on delivery) → 16
(after Phase 10), with 02B in a backend
window. Real photos come later from the owner, through the admin; no prompt waits for them. The
owner's choice of colour direction (A, B or C) is a small follow-up whenever it comes. (The
old Prompt 04, design system and shell, was merged into 03; the old 12 is now 12A, 12B, 13 and 14:
[PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1i; the old 13 is now 13A, 13B, 13C, 15 and 16: §1j
there; 14 is now 14A and 14B: D91; 14C, the design pass, came with 13B in one brief: §1k.)

## Before each prompt

* **01**: internet access only. No Docker, no local stack.
* **02A, 02B**: Docker Desktop running (the backend test suite uses local MySQL); a clean backend tree.
* **03 onwards**: Docker Desktop running and the local stack up (RULES §9).

## If a session stops early

Open a new session in the same folder and paste:

```
Resume: read docs/PROGRESS.md, then continue docs/prompts/<prompt file> from the first unfinished task.
```
