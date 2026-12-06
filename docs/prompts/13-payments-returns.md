# PROMPT 13 — Online payment, guest COD verification, returns and shipment tracking (DRAFT)

> **Status: DRAFT (2026-12-05), not READY.** Created in the re-plan of 2026-12-05
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1i). It runs **after the backend's Phases 3 and
> 4** and after 12B. The lead finalises it from the backend `main` of that day (every route, field,
> code and driver below is re-verified there first). Do not start it from this draft.

## Scope (from the re-plan)

1. **Online payment (Razorpay)**, only where `session.methods[]` lists RAZORPAY as available
   (RULES §4): the Razorpay script is the one third-party script allowed (RULES §8), loaded on the
   review page only; `POST /checkout/verify` only then (RULES §3.5); the place → pay → verify
   flow, a failed or abandoned payment, and a replay that says RAZORPAY (A-080, D60) never paying
   twice. Without JavaScript: cash on delivery stays the way to order.
2. **Guest COD verification**: whatever the backend's Phase 3 or 4 asks of a guest before cash on
   delivery (a code to the phone needs `/version` → `drivers.otp` not `log`, RULES §3.5).
3. **Returns** for shoppers (`/me/orders/*/returns*` is frozen until the backend opens it, RULES
   §3.5): eligibility from the API only, never from dates in code.
4. **Public shipment tracking** (`GET /track/shipments/{awb}`) once it has its own limiter (BC-32,
   D62); `/track-order` links to it.

## Inputs (not yet decisions)

* D59 (cash on delivery and the assisted-order panel), D60 (placing once; A-003, A-080), D61
  (tracking, the one-process answer store, D64 (b)), D62 (shipments and the invoice).
* BC-30 (`orderNumber` on the session), BC-32 (the AWB limiter), BC-34 (shipment and document
  types), BC-37 (a COD reason code), and whatever 12B leaves open.
* RULES §3.3: no control that cannot work; online payment appears only when checkout advertises
  it.
* The production COD settings are env values only (`COD_ENABLED`, `COD_MAX_ORDER_PAISE`; F7).
* From 12B-1 (D70), the backend's Phase 1 answers that belong here:
  * **A-016**, the payment page: when `POST /checkout/verify` answers a status other than
    CONFIRMED with `paymentStatus: CAPTURED` (a payment that arrived after the order closed),
    say "Your payment arrived after this order was closed. We’ve started a full refund; it
    usually reaches you in 5–7 working days." (The cancel side of A-016, 409 `ORDER_CHANGED`, is
    mapped already: `payment-arrived`.)
  * **A-017**: a return's status can be `COMPLETING`, a short state while one `complete` call
    runs (vendored in `RETURN_STATUSES` since D69). The returns pages must say it; the backend
    gives admin words only ("Completing…").
* From 12B (D75 – D77):
  * **The cancel page and money** (BC-9): it says nothing about refunds, because cash on delivery
    is the only method and nothing was paid. With online payment the cancel page must say the
    refund. The API already records one for a paid order (`order.service.ts` `requestRefundFor`);
    get its words from the backend. A-016's race (409 `ORDER_CHANGED`) is built and shown
    (`payment-arrived`); only a live payment can reproduce it on the real API.
  * **BC-32, the public AWB page**: `GET /track/shipments/{awb}` has had its own limiter
    (`shipment-track`) since backend `550a715`; show its 429 in the `rate-limited` words. 12B did
    not build the page: it is this prompt's item 4.
  * **Proved in 12B**: e2e:real reads the API's development outbox (BC-28, D76) on a second server
    (:3102). Payment and guest-COD codes can be proved the same way.
  * **Still open**: BC-40 (`hasPassword`), BC-41 (free delivery said) and BC-42 (wider
    renditions) are for Prompt 14 or the backend, not this prompt.

## Open questions for the lead

* Does online payment launch with the site (Prompt 14) or after it?
* Which payment failures does the shopper see in words, and which go to the assisted-order panel?
* Returns: pickup, refund to source or store credit? (The backend decides; the storefront says it.)
