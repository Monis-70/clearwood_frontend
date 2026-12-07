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
