# PROMPT 12 — Hardening and launch (DRAFT)

> **Status: DRAFT (2026-12-05), not READY.** Written at the end of Prompt 11 from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 12 and what Prompts 09–11 learned. The lead
> finalises it (decisions, facts verified against the backend `main` of the day) before anyone runs
> it. Do not start it from this draft.

## Scope (from the plan)

The 12-width matrix; Lighthouse and bundle budgets; accessibility and SEO audits; the error matrix
(API down, 429, 5xx, and 413/502/504 without the envelope); production-default rate limits (10 and
120 a minute) with the BC-5 token; a security review; the infrastructure pack (PM2, nginx Option A
stripping `X-CW-Internal`, the standalone server on 7190, notes for options B and C); the launch
checklist; a final visual review.

## Carried in from Prompt 11 (inputs, not yet decisions)

1. **BC-5 before launch.** The API trusts no `X-Forwarded-For`, so every server-side call to a
   limited route shares the storefront's IP: checkout's init and place, and tracking without
   JavaScript (D61). With production limits (10/min on auth-class routes) one busy minute would
   lock out every shopper. Prove the token and the per-shopper limits on the local stack.
2. **Page-level `redirect()` and `notFound()` under Cache Components.** A page that resumes a
   prerendered shell can only send Next's error document for a `redirect()`, which needs
   JavaScript (D58, probed). Checkout uses a 0-second refresh instead; other pages still call
   `redirect()` (the account's `accountState` when cookies exist but the session is a guest, the
   cart for a blocked account). Audit every `redirect()` and `notFound()` in `src/app/[device]`,
   move cookie-decidable ones to the proxy, the rest to a refresh state, and add a no-JavaScript
   e2e for each.
3. **Server actions without JavaScript must answer with a 303** (D61): Next 16 resumes without the
   action's form state, so `useActionState` cannot render a no-JavaScript answer.
4. **One process** (DEPLOY.md): the page cache, the place lock (D60) and tracking's two-minute
   answers (D61) live in memory. Keep `instances: 1`, or move all three to Redis before scaling.
5. **The fake API's fidelity**: it now numbers breakdown lines like the real engine (`L1`, `L2`…,
   found only on the real stack, `2b185d6`). Add a contract test that the fake's checkout,
   shipments and documents answers match what the real API sends (BC-34), and make the fake's call
   counters per test (the search debounce test only passes on a fresh fake stack).
6. **The full e2e under load**: several long walks needed `test.slow()`; decide the worker count and
   per-test budgets for the launch run, and keep `npm run e2e` stable in one pass.
7. **The floating WhatsApp button** covers the right edge of form fields on phones while scrolling
   (checkout's details at 390): decide whether checkout keeps it.
8. **Backend and admin gaps to settle or accept for launch**: BC-30–BC-37 and AG-2 (D63), BC-9
   (shoppers' cancel), AUDIT A-003 (a double place across processes), A-028 (no expiry jobs:
   checkout sessions stay ACTIVE), A-039 (cancel returns no stock), A-080 (a place replay says
   RAZORPAY).

## Open questions for the lead

* Online payment: its own prompt before or after launch?
* Shoppers' cancel (after BC-9) and returns: in or out of the launch scope?
* The bulk-order enquiry on the assisted-order panel (BC-35).
* Which real-stack test data may stay after launch rehearsals (orders, invoices, customers,
  BC-29), and who clears it.
