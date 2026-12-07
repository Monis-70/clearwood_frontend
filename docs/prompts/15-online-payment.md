# PROMPT 15 — Online payment (Razorpay) (DRAFT)

> **Status: DRAFT (2026-12-07), not READY.** From the lead's decision of 2026-12-07
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1j): integrations come last. 15 runs after the
> backend's Phase 9 (its Razorpay work, moved there from Phase 3). The lead finalises it from that
> day's backend `main`. Do not start it from this draft.

## Scope (the old 13's item 1, and what 12B and 13A added)

1. **Online payment**, only where `session.methods[]` lists RAZORPAY as available (RULES §4): the
   Razorpay script is the one third-party script allowed (RULES §8), on the review page only;
   `POST /checkout/verify` only then (RULES §3.5); place → pay → verify, a failed or abandoned
   payment, and a replay that never pays twice (A-080, D60). Without JavaScript, cash on delivery
   stays the way to order.
2. **A-016, the late payment** (12B-1, D70): when `POST /checkout/verify` answers a status other
   than CONFIRMED with `paymentStatus: CAPTURED`, say "Your payment arrived after this order was
   closed. We’ve started a full refund; it usually reaches you in 5–7 working days."
3. **The cancel page and money** (BC-9, D75): with online payment it must say the refund (the API
   records one for a paid order: `order.service.ts` `requestRefundFor`); its words come from the
   backend. A-016's race (409 `ORDER_CHANGED`) becomes reproducible on the real API: prove
   D79's `cancelNotice` there (only a paid, still cancellable order says the payment came
   through).

## Inputs (not yet decisions)

* D59, D60, D61, D70, D75, D79; the old 13's open questions (does online payment launch with the
  site; which failures are said in words and which go to the assisted-order panel).
