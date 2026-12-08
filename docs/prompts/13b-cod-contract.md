# PROMPT 13B — Catch up with the backend (re-scoped: no cash on delivery)

> **Status: DONE (2026-12-09), re-scoped.** The draft below this line's first section was "the
> cash-on-delivery contract"; the owner decided on 2026-12-09 that the shop takes online payment
> only (lead decision L2 (13B/14C), D93), so the lead re-scoped it to catching up with the backend
> without cash on delivery, in the brief "PROMPT 13B + 14C". Part A of that brief is this prompt;
> its Part B (14C, the design pass) is recorded in `docs/PROGRESS.md` and DECISIONS from D100.

## What was built (Part A of the 13B/14C brief)

* **Step 0**: the backend pinned at `07d3c2e` (Phase 3 and the Part A of Phases 4 – 5; D92); the
  register re-checked (BC-43 DONE `66d7056`; BC-44, BC-46 the renditions ask, BC-47 the shipment
  DTO ask: open, backend Phases 4 – 5); the baseline (D99).
* **A1** the fake API answers the pinned shapes; **A2** money per GST head (D94); **A3** the
  cancellation window (D95); **A4** `hasPassword` (D96); **A5** the Phases 4 – 5 rows in the pin
  (D98: `d4b5daa`, `2a470a8`, `c2ec7b5`, `b5bd676`'s address part, `774208c`, `87d80ed`); **A6**
  their proofs on the real stack; **A7** the glossary, DECISIONS D92 – D99 and these drafts.

## What the draft held, and where it went

| Draft item | Now |
| --- | --- |
| 1. COD caps and their words | **Dropped** (D93): vendored by the pin, never adopted |
| 2. The refund state from `paymentStatus` (A-078) | **Prompt 15**: refunds follow online payment |
| 3. The place replay and its reset (A-080) | **Prompt 15** (`14b3878`) |
| 4. BC-43, `hasPassword` | **Done**: A4, D96 |
| 5. A-076's re-pin | **Done**: A2, D94 (the shopper is never told about rounding) |
| 6. GST credit notes | **13C** (D97): the shopper has no download for one yet; an ask |
| 7. Guest verification before cash on delivery | **Dropped** (D93): the mobile-number code step is never called |
| The COD confirmation email (`6406e17`) | **Dropped** (D93) |
| Step 0's owed real-API runs (13A's and 14A's) | Run in Part A's gate (`docs/PROGRESS.md`) |

The draft's open questions are answered: a refunded order's words are Prompt 15's (the handoff's
`OrderDto.refund` words); A-076 moves totals by paisa and the shopper is never told (L3, D94).
