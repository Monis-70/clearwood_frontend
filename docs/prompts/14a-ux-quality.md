# PROMPT 14A — The owed real-API runs, then a full UI/UX quality pass of the shop that runs today

> **Status: DONE (2026-12-07).** Its Step 0 did not run: asked once at the STACK GATE, the lead
> was not available, so the stack was never confirmed free; the runs stay 13B's Step 0 (D84). The
> lead's brief of 2026-12-07, run on the fake API beside the admin's pass 4 and the backend's
> Phase 3. Decisions D84 – D91; the audit in [`docs/UX_AUDIT_14.md`](../UX_AUDIT_14.md); the words
> in [`docs/COPY_GLOSSARY.md`](../COPY_GLOSSARY.md); the record in
> [`docs/PROGRESS.md`](../PROGRESS.md).

## Why

The owner's goal (lead decision, 2026-12-07): the shop that runs today — cash on delivery and
manual shipping — is bug-free and complete in UI and UX before Razorpay (15) and Shiprocket (16).
Prompt 14 was split: 14A is its UI and UX quality half, which needs no new backend; 14B keeps the
production limits on the real stack, the infrastructure pack, the security review and the launch
checklist, after the backend's Phases 6 and 7 (D91).

## Scope (from the brief)

0. **Step 0** (after the lead's STACK GATE only): `e2e:real`, `e2e:dev`, D81's per-shopper proof on
   a second API on :7187 (D84).
1. **Q1, the width matrix and the audit**: every route at the 12 widths, signed out and in, with and
   without JavaScript, in its states; a gallery; `docs/UX_AUDIT_14.md` (D85).
2. **Q2, the copy pass**: one glossary, every customer-facing string by it, a test that keeps the
   synonyms out (D87).
3. **Q3, accessibility** (WCAG 2.2 AA): axe on every route at 390 and 1440, keyboard-only journeys,
   focus, reduced motion, touch targets (row 17), field checks on blur (row 22) (D89).
4. **Q4, performance** against RULES on seven pages at 390 and 1440 (Lighthouse a dev dependency,
   D86).
5. **Q5, SEO**: titles, descriptions, canonicals, Open Graph, structured data, private pages
   noindex, robots and sitemaps (D90).
6. **Q6, the error matrix** on the fake API: the API down, 429, 5xx, and 413, 502 and 504 without
   the envelope, on each page type, with and without JavaScript (D88).
7. **Q7**: every P1 and the cheap P2s fixed, each in its own commit with a test that fails without
   it; the rest recorded with its reason; baselines moved only after comparing old and new.

## Limits it ran under

The backend and the admin read-only. No real-API run without the lead's STACK GATE (asked once,
unanswered); never backend Phase 3's :7188; no process stopped that it did not start (the API on
:7181, the admin's :3000, the user's :3001). JavaScript per route grows only with a recorded
reason; no new runtime dependency (Lighthouse is a dev dependency, D86). No deploy.

## Gates

`npm run verify`; `npm run e2e` (fake API) three times in a row; `npm run fake:fidelity`;
`npm run contracts:check -- --against-backend` (backend `a143814`). Step 0's runs, and `e2e:real`
on the final code, only after the STACK GATE: owed to 13B's Step 0.
