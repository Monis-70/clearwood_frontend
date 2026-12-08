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

## From 13B (2026-12-09): online payment only (lead decision L2 (13B/14C), D93)

The owner decided on 2026-12-09 that the shop takes **online payment only**. Until this prompt
is live the shop takes no real orders (cash on delivery stays only as the local stack's way to
place test orders).

* **Checkout pays online only.** The review offers the online payment and nothing else; the
  assisted-order panel's cash-on-delivery reasons go with it.
* **Every cash-on-delivery word leaves the shopper's pages**: the cart, the product page, checkout,
  the confirmation, the order page and the cancel page (the COD lines, the COD limit and its
  words, "Cash on delivery" as a method, the glossary's row). Their tests are replaced, not kept.
* **Without JavaScript** an online payment cannot run (the provider's script): what a shopper
  without it is offered (the assisted order, a payment link) is an open question for the lead.
  Item 1's "without JavaScript, cash on delivery stays the way to order" no longer holds.

## The online-payment actions the 13B pin already vendors (lead decision L1 (13B/14C), D92)

The backend's `07d3c2e` holds these; 13B built nothing for them (RULES §3.3, §3.5), and the fake
carries their fields only so its shapes match:

* opening Razorpay; `POST /checkout/verify` and its outcomes (`d363c78`); the method's `DISABLED`
  state for RAZORPAY (`d62f98f`);
* the place replay and its reset (A-080, `14b3878`);
* a late payment refunded (A-016) and the abandon call;
* the refund words on the order (`OrderDto.refund`, `db9723e`; the handoff's §4: REQUESTED,
  PROCESSING, PROCESSED, ATTENTION), and the refund state beside the status from `paymentStatus`
  (`cc51d87`: "Partly refunded", "Refunded");
* `b5bd676`'s payment part: the payment refusals beside the payment choice (`paymentProvider`).
