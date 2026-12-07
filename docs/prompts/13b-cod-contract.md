# PROMPT 13B — The cash-on-delivery contract (DRAFT)

> **Status: DRAFT (2026-12-07), not READY.** From the lead's decision of 2026-12-07
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1j): the shop that runs today, cash on delivery
> and manual shipping, is finished first; online payment and courier tracking come last. 13B runs
> after the backend's Phase 3 is on its `origin/main` (re-scoped to the cash-on-delivery shop: COD
> caps, COD collected and offline COD refunds, GST credit notes, settings, placement, the
> worker). The lead finalises it from that day's backend `main`. Do not start it from this draft.

## Step 0

* **The real-API runs 13A and 14A owed** (all three: neither's STACK GATE got an answer, so none
  ran; `docs/PROGRESS.md`, D84), now on 14A's code: `npm run e2e:real` (the shipment page, D79's
  close step, D82's resend words), `npm run e2e:dev`, and D81's per-shopper proof on a second API
  on **:7187** (:7188 is the backend Phase 3's own; the proof refuses it).
* **The register ids** (D78): BC-43 (`hasPassword`), BC-44 (free delivery said) and the
  renditions ask, against the backend's `docs/BC_REGISTER.md` on its `origin/main`.
* **The re-pin**: the backend's `main` clean and equal to `origin/main`, then `npm run
  contracts:sync -- --backend ../clearwood-backend-repo` and `contracts:check --
  --against-backend`.

## Scope (from the lead's decision)

1. **COD caps and their words**: today an environment value only (`COD_MAX_ORDER_PAISE`,
   `COD_ENABLED`, RULES §4); the assisted-order panel says why from the method's code (BC-37,
   D74). Phase 3's caps and their codes, in words.
2. **The refund state from `paymentStatus`** (A-078): what the account's order page says once a
   cash-on-delivery order is refunded offline (COD collected, offline COD refunds).
3. **The place replay and reset** (A-080): a replay answered RAZORPAY (D60); Phase 3's answer and
   its reset.
4. **BC-43, `hasPassword`** (D75, raised as "BC-40"): Security offers "Choose a password" with no
   current-password field; the close page offers only the re-authentication that works.
5. **A-076's re-pin**: it can move a rounded total by ₹1. The storefront never recomputes a total
   (the cart, the review, the confirmation and the order read the API's numbers), but the fake's
   fixtures, the e2e totals and the fidelity scenario move with it.
6. **GST credit notes**: if the documents list gains one, the order page offers it the way it
   offers the invoice (D62).
7. **Guest verification before cash on delivery**, only if Phase 3 asks for one (the old 13's
   item 2; a code needs `/version` → `drivers.otp` not `log`, RULES §3.5).

## Inputs (not yet decisions)

* D59 (cash on delivery and the assisted-order panel), D60 (placing once; A-003, A-080), D70
  (Phase 1's words), D74 (BC-37, the panel's codes), D75 (the account), D79 (`cancelNotice`: a
  cancel that crossed a change), D80 – D82.
* The cancel page says nothing of money: cash on delivery is the only method and nothing is paid
  before delivery. Offline COD refunds may change that for a delivered order (returns are 13C's).

## Open questions for the lead

* Does a refunded COD order show the refund's amount and date, or only its state?
* A-076: which totals may move, and should the shopper ever be told?
