# PROMPT 14B — Production limits, the infrastructure pack, the security review, the launch checklist (DRAFT)

> **Status: DRAFT (2026-12-05; re-planned 2026-12-07; split 2026-12-07, D91), not READY.** Written
> at the end of Prompt 11 as Prompt 12 from [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 and what
> Prompts 09–11 learned; renumbered 14 in the re-plan of 2026-12-05 (§1i there). **Re-planned
> 2026-12-07 (§1j, D83)**: it runs after the backend's Phases 6 and 7, after 13A, 13B and 13C, as
> hardening and a launch rehearsal of the shop that runs then (cash on delivery, manual
> shipping). **Split 2026-12-07 (D91)**: its UI and UX quality half ran as 14A
> ([14a-ux-quality.md](14a-ux-quality.md)); this is 14B. Online payment (15) and courier tracking
> (16) come after it. The lead finalises it (decisions, facts verified against the backend `main`
> of the day) before anyone runs it. Do not start it from this draft.
>
> **Already taken by 12A** (see [12a-robustness-ux.md](12a-robustness-ux.md) and its REPORT): item 2
> (the `redirect()` / `notFound()` audit, D65), the counters half of item 5 and the fidelity tool,
> item 6 under load (12B repeats it on a free machine), item 7 (the WhatsApp button) and a full UX
> review (`docs/UX_AUDIT_12.md`: its P2 rows are inputs here).
>
> **Already taken by 13A** (D79 – D82): item 1, the per-shopper half of BC-5 (D81: every
> server-side call to a named-limiter route carries the shopper's address; DEPLOY.md states nginx's
> headers and `TRUST_PROXY=loopback`); item 9's rows 19, 20, 23, 24 and 27 (D82); and, from the
> review of 12B, the production nginx site, which had answered 404 for every form (D79).
>
> **Already taken by 14A** (D84 – D90, `docs/UX_AUDIT_14.md`): the 12-width matrix and its gallery,
> Lighthouse budgets on the fake stack's production build, the accessibility and SEO audits, the
> error matrix (D88: every page says what it could not load, with and without JavaScript), the
> copy glossary; item 9's rows 17, 21 and 22 (row 18 still waits for the owner's logo).

## Scope

Production-default rate limits (10 and 120 a minute) with the BC-5 token, on the real stack; a
security review; the infrastructure pack (PM2, nginx Option A stripping `X-CW-Internal`, the
standalone server on 7190, notes for options B and C); the launch checklist (D90's
`SITEMAP_BASE_URL` set to the storefront's origin among it); D86's image cost measured on real
photographs (with the renditions ask, or without it); a final visual review on real content.
Step 0: whatever 13B's Step 0 could not run.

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
9. **12A's P2 rows** (`docs/UX_AUDIT_12.md` findings 17–24 and 27): the footer's desktop links
   (36 px, 40 apart), the wordmark's 9 px line (with the owner's logo), the cart badge's 11 px digit
   and a 17 px home label off the type scale, one glossary for the copy pass, blur checks on the
   plain forms with JavaScript, the floating button over the cart summary's amounts while
   scrolling, the 404's 0.004 CLS, the product page's stock line just below the first screen at
   390.

## Carried in from 14A (inputs, not yet decisions)

1. **A reset upstream connection is a bare 500 behind Next's `/api` rewrite.** Twice on the fake
   stack under heavy machine load (13A: `/api/v1/wishlists`; 14A: `/api/v1/search/suggest`), the
   site logged "Failed to proxy … read ECONNRESET" and answered the browser a 21-byte 500; the
   rewrite (`httpxy`, Node's keep-alive agent) does not retry. Not reproduced on purpose (Node 24
   keeps a server's idle socket a second past its advertised timeout). With nginx answering
   `/api` (Option A) the rewrite is a fallback; under Option B it is the shoppers' path: keep
   nginx in front, or measure the API's keep-alive against the proxy's on the real stack.
2. **The e2e on a shared machine** (item 6): the keyboard journeys got 90 s each (`6c7a5bc`) after
   two browsers stalled closing their contexts at once; the launch run should be on a free
   machine, where the default 30 s holds.
3. **Left by 14A** (`docs/UX_AUDIT_14.md`): F9, the wordmark's 9 px line (the owner's logo), and
   F11, a CMS page's skipped heading level (the admin's content guidance: start at `h2`).

## Open questions for the lead

* Online payment: settled in the re-plan (Prompt 13, after the backend's Phases 3 and 4).
* Shoppers' cancel (after BC-9) and returns: cancel is account completeness (12B), returns are 13;
  which of them must be live for launch?
* The bulk-order enquiry on the assisted-order panel (BC-35).
* Which real-stack test data may stay after launch rehearsals (orders, invoices, customers,
  BC-29), and who clears it.
* The P2 rows of `docs/UX_AUDIT_12.md` (12A): which are launch blockers.
