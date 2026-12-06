# PROMPT 12B — Backend alignment and account completeness

> **Status: DONE (2026-12-06).** The lead's final version ran on backend `main` `a143814` (the
> backend's Phase 2), after 12B-1. Decisions D71 – D77; the record in
> [`docs/PROGRESS.md`](../PROGRESS.md). The draft below is kept as it was.

> **Draft status (2026-12-05), kept for the record: DRAFT, not READY.** Created in the re-plan of
> 2026-12-05 ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1i). It runs **after the backend's
> Phase 2**, once the backend agent has stopped using the local stack, and after 12A. The lead
> finalises it from the backend `main` of that day. Do not start it from this draft.

## Scope (from the re-plan)

Bring the storefront back in line with the backend after its Phases 1 and 2, and finish the
account where the backend now allows it.

## Done ahead of 12B: 12B-1 (2026-12-06), the backend's Phase 1

12B-1 ran beside the backend agent's Phase 2 under hard limits (nothing against :7181). It pinned
the contracts to backend `main` `dcd74fa` (D69) and adopted every Phase 1 answer a shopper can
meet, in the backend's words (D70: A-001 – A-006, A-016). What it leaves to 12B:

* **Re-pin** to the backend's `main` after Phase 2 (input 1 below).
* **The real-API proof of 12B-1's answers** in `e2e:real`. The local stack's OTP driver is `log`,
  so there the profile says `contact-change-off`, and a claimed sign-in needs a live driver. A
  placement in progress needs two submits racing. `COUPON_NOT_ACTIVE` needs a coupon switched off
  between the quote and the placement, and `COUPON_NOT_ELIGIBLE` two placements racing for one
  coupon. `ORDER_CHANGED` needs the cancel page (BC-9).
* **A-039** (a cancelled order returns its units once) is not on the backend's `main` yet: a
  local, unpushed backend branch `work/phase1-2` holds it (`db3b51f`, with A-030 `075a02c`). When
  it lands, `e2e-real/checkout.spec.ts` (its header and the line that prints "is not returned
  (A-039)") changes from "no stock returned" to "returned once", and asserts it.
* **Input 6** below can now run on the fake as well: 12B-1's `otp-off` Playwright project serves
  `/version` with the `log` OTP driver.

## Inputs carried from 12A (not yet decisions)

1. **Re-pin the contracts** (`npm run contracts:sync`; 12A never ran it) and pass
   `contracts:check -- --against-backend`.
2. **`npm run fake:fidelity` against the real API** (12A built it and ran it fake-against-fake
   only, 43 steps, no difference; D66): `FIDELITY_REAL=http://127.0.0.1:7181`, and
   `FIDELITY_REAL_FIXTURE=email|password|orderNumber` for a customer's order with a shipment and a
   tax invoice (else those steps are skipped). It writes a customer, a cart and an order on the
   local stack (D49 allows the API; list them, BC-29). Fix every shape the fake gets wrong (its
   first run already found one in the fake: bodies are now validated with the vendored schemas,
   `8421540`), then wire it into `e2e:real`.
3. **The checks 12A could not run** (its hard limits): `npm run e2e:real`, `npm run e2e:dev` (the
   dev-mode console check RULES §11 requires after a UI prompt: 12A changed the shared
   `PageMessage` and `SignInFirst`, the WhatsApp button's layouts and CSS, `cw-hit`, the footer's
   contact rows, the lead form), and the full `npm run e2e` **three passes in a row on a free
   machine** with the worker count and budgets 12A recorded (D66: `workers: 4`, 30 s per test).
4. **The audit's backend rows**: `docs/UX_AUDIT_12.md` findings 25 (**BC-38**, a delivery
   estimate before a pincode) and 26 (re-run the audit's image checks, sharpness and aspect
   ratios, on the real renditions: `.artifacts/b12a/ux/audit.mjs` against the local build).
5. **The gaps Prompt 11 left** (D63): BC-30 to BC-37, AG-2; and BC-9 (shoppers' cancel), BC-28
   (the dev outbox), BC-29 (self-delete), AG-1 (block and unblock in the admin): re-check each
   against the backend's Phase 2 and build what landed.
6. **The OTP row of D65**: `/account/otp` is a real 404 when `/version` reports the `log` driver;
   proven on the proxy's unit test only (the fake's driver is live): add it to `e2e:real`.

## Account completeness (if the backend's Phase 2 delivers it)

* Cancel an order (BC-9: an order's `cancellable`): a page under `/account/orders/{n}/…`, which
  the floating WhatsApp button already avoids (12A, `src/lib/shell/whatsapp.ts`).
* Close the account (BC-29): a page under `/account/…`, likewise.
* Whatever else the backend's Phase 2 adds to the customer's own routes.

## Open questions for the lead

* What did the backend's Phase 2 change in the customer-facing contract? (Phase 1: D69, D70.)
* Which backend gaps from Prompts 09–12A did they close?
