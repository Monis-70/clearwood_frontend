# PROMPT 16 — Courier tracking detail (Shiprocket) (DRAFT)

> **Status: DRAFT (2026-12-07), not READY.** From the lead's decision of 2026-12-07
> ([PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1j): integrations come last. 16 runs after the
> backend's Phase 10 (its courier integration; the Shiprocket driver is UNVERIFIED today). The
> lead finalises it from that day's backend `main`. Do not start it from this draft.

## Scope

1. **The courier's own detail** behind the public shipment page (D80) and the account's
   shipments (D62): the courier's events as the backend relays them, delivery attempts (NDR) and
   what the shopper can do about one, and the courier's link if the backend gives one.
2. **The public answer's shape**: whatever Phase 10 adds to `GET /track/shipments/{awb}`, read at
   the boundary; D80's ask for a shared `PublicShipmentTrackingDto` (with its OpenAPI schema).
3. **Load**: courier lookups behind the API's own cache and limits (BC-32's `shipment-track`
   counts per shopper, D81); the storefront adds no polling.

## Inputs (not yet decisions)

* D62, D80, D81; BC-32; the backend's shipping driver (`shiprocket.shipping.driver.UNVERIFIED.ts`).
