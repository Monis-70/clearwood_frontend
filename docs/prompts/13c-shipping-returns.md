# PROMPT 13C — Manual shipping in words, and shoppers' returns (DRAFT)

> **Status: DRAFT (2026-12-07), not READY.** From the lead's decision of 2026-12-07
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1j). 13C runs after the backend's Phases 4 and 5
> and after 13B. The lead finalises it from that day's backend `main`. Do not start it from this
> draft.

## Scope (from the lead's decision)

1. **Shipment and delivery words for manual shipping**: RTO (returning to us, returned), LOST and
   cancellations, on the account's order page (D62) and the public shipment page (D80).
   * The shipment page says "Expected" only while a parcel is on its way (D80); the account's
     order page still says it for any parcel not yet delivered. Align them.
   * Whatever Phases 4 and 5 add to the shipment answers, read at the boundary (D13).
2. **Shoppers' returns** (A-047): `/me/orders/*/returns*` is frozen until the backend opens it
   (RULES §3.5); eligibility from the API only (`returnable`), never from dates in code; A-017's
   `COMPLETING` status (vendored in `RETURN_STATUSES` since D69), in the shopper's words (the
   backend gives admin words only).

## Inputs (not yet decisions)

* D62 (shipments and the invoice), D80 (the public page, its "Expected" rule and its ask for a
  shared `PublicShipmentTrackingDto`), the old 13's item 3 (returns).
* The delivered order's cancel sentence (D75) points to "contact us about a return": it becomes a
  link to the return once returns exist.

## Open questions for the lead

* Pickup, refund to source or store credit (the backend decides; the storefront says it)?
* Does a return start from the order page only, or also from the shipment page?

## Moved here from 13B (2026-12-09)

* **GST credit notes** (lead decision L6 (13B/14C), D97): the shopper's documents list can name a
  CREDIT_NOTE at the 13B pin, but the only shopper download is the tax invoice. Offer it beside
  the invoice the way D62 does, once the backend has the download ("the credit-note ask").
* **A guest's shared list gone** (`ed85169`, D98): its link answers 404 after 31 idle days; say
  "This list is no longer available." on that 404 (the global not-found needs to know the
  address: a proxy header, proved by a build).
* **The rest of backend Phases 4 – 5**: what its rows add that is bigger than a form or a refusal
  (shipments, returns, the cart's changes, BC-46 renditions, BC-44 free delivery, BC-47 the
  shared shipment DTO), and every row pushed after the 13B pin `07d3c2e` (listed by
  `contracts:check -- --against-backend` at 13B's push: see `docs/PROGRESS.md`).
