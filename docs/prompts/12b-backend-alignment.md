# PROMPT 12B — Backend alignment and account completeness (DRAFT)

> **Status: DRAFT (2026-12-05), not READY.** Created in the re-plan of 2026-12-05
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1i). It runs **after the backend's Phase 2**,
> once the backend agent has stopped using the local stack, and after 12A. The lead finalises it
> from the backend `main` of that day. Do not start it from this draft.

## Scope (from the re-plan)

Bring the storefront back in line with the backend after its Phases 1 and 2, and finish the
account where the backend now allows it.

## Inputs carried from 12A (not yet decisions)

1. **Re-pin the contracts** (`npm run contracts:sync`; 12A never ran it) and pass
   `contracts:check -- --against-backend`.
2. **`npm run fake:fidelity` against the real API** (12A built it and ran it fake-against-fake
   only): run it against the local stack, fix every shape the fake gets wrong, and wire it into
   `e2e:real`.
3. **The checks 12A could not run** (its hard limits): `npm run e2e:real`, `npm run e2e:dev` (the
   dev-mode console check RULES §11 requires after a UI prompt: 12A changed the WhatsApp button,
   the refresh states and its P1 fixes), and the full `npm run e2e` **three passes in a row on a
   free machine** with the worker count and budgets 12A recorded (D66).
4. **The audit's backend rows**: every `docs/UX_AUDIT_12.md` row marked 12B, and the gaps from
   BC-38 onwards (DECISIONS).
5. **The gaps Prompt 11 left** (D63): BC-30 to BC-37, AG-2; and BC-9 (shoppers' cancel), BC-28
   (the dev outbox), BC-29 (self-delete), AG-1 (block and unblock in the admin): re-check each
   against the backend's Phase 2 and build what landed.

## Account completeness (if the backend's Phase 2 delivers it)

* Cancel an order (BC-9: an order's `cancellable`): a page under `/account/orders/{n}/…`, which
  the floating WhatsApp button already avoids (12A, `src/lib/shell/whatsapp.ts`).
* Close the account (BC-29): a page under `/account/…`, likewise.
* Whatever else the backend's Phase 2 adds to the customer's own routes.

## Open questions for the lead

* What did the backend's Phases 1 and 2 change in the customer-facing contract?
* Which backend gaps from Prompts 09–12A did they close?
