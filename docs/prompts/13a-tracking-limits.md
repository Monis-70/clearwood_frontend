# PROMPT 13A — Push 12B, the public shipment-tracking page, per-shopper limits, small open items

> **Status: DONE (2026-12-07).** Its real-API runs did not run: asked once at the STACK GATE, the
> lead was not available, so the stack was never confirmed free; they are 13B's Step 0 (see
> `docs/PROGRESS.md`). The lead's binding brief of 2026-12-07, run beside the admin's pass 3 and
> the backend's Phase 3 on the same machine, against the fake API. Decisions D78 – D83; the
> record in [`docs/PROGRESS.md`](../PROGRESS.md).

## Why

12B's work had to be reviewed and safe on `origin/main`. Shoppers needed to track a parcel by its
AWB, with and without JavaScript. No shopper may spend another's rate limit through the
storefront's server. And the small items 12B and the 12A audit left open had to close, so 13B
starts on a clean, pushed base the day backend Phase 3 lands.

## Scope (from the brief)

1. **Review and push 12B**: an independent review of `d07b78e..f4791bd`; each real finding fixed
   in its own commit with a test that fails without it; `verify` and `e2e` green; a fast-forward
   push (D79).
2. **Register hygiene** (docs only): the register's ids for 12B's asks (D78).
3. **The public shipment-tracking page**: `GET /track/shipments/{awb}`, a GET form and a
   server-rendered answer, its states in words, one budget per shopper, D61's answer store (D80).
4. **Per-shopper limits** on every server-side call to a named-limiter route; DEPLOY.md's nginx
   headers and `TRUST_PROXY=loopback`; a proof on a second API after the STACK GATE (D81).
5. **Small open items**: `OTP_RESEND_TOO_SOON`'s own words; UX_AUDIT_12 rows 19, 20, 23, 24, 27
   (D82).
6. **The plan** after the lead's decision that integrations come last: 13A, 13B, 13C, 14, 15, 16
   (D83, PLAN-NEXT-PROMPTS §1j).

## Limits it ran under

The backend and the admin read-only (never edited, fetched, merged or checked out). No real-API
run (`e2e:real`, `e2e:dev`, a second API, outbox reads) before the lead's STACK GATE; never a
process it did not start (the API on :7181 included). No secret printed; no deploy. Two
fast-forward pushes: the 12B range after item 1, this prompt's work after the gates.

## Gates

`npm run verify`; `npm run e2e` (fake API) three times in a row; `npm run contracts:check --
--against-backend` (backend `a143814`). After the STACK GATE: `npm run e2e:real` (the shipment page
included), `npm run e2e:dev`, and item 4's proof (`scripts/e2e/per-shopper-proof.mjs`). Runs the
gate does not allow become Prompt 13B's Step 0.
