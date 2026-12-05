# PROMPT 12A — Robustness and UX (backend-independent)

> **Status: READY** (2026-12-05, written from the lead's 12A brief and the re-plan,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §1i). Open a **new** chat session in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the launcher from
> [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified on 2026-12-05)**: Prompt 11 is complete (`20ede3a`); Part 0 of the
> brief is committed on top (`f593132` the lead's rulings in D64; the re-plan with this file).
> Do **not** re-check or redo Prompts 07 to 11, and do not start 12B.
>
> **Why 12A exists**: the backend agent is running its Phases 1 and 2 **right now**. It owns the
> local API (:7181) and runs this repo's `e2e:real` from its own temporary worktree on :3101. This
> prompt is the storefront work that needs no backend, done on the fake stack only (§2's hard
> limits). 12B (backend alignment) follows the backend's Phase 2.
>
> **Three parts, one checkpoint.** Part A (robustness) is green and committed before Part B (the
> WhatsApp button) and Part C (the UX review) start. If the session runs short, stop at a green
> commit, write the exact next step in `docs/PROGRESS.md` and mark the REPORT **PARTIAL**. Resume
> with: `Resume: read docs/PROGRESS.md, then continue docs/prompts/12a-robustness-ux.md from the
> first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. Eleven
prompts built every page; this one makes the build trustworthy (every way a page sends a shopper
elsewhere works without JavaScript, the tests count what they claim and pass under load, the fake
API can be checked against the real one) and reviews the whole storefront as a designer would.

## 1. What must be true (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **A page must send the shopper elsewhere** | a real `Location` (the proxy: 307 for state, 308 for permanent) or a 0-second refresh with a visible link; never Next's error document | a no-JavaScript fake e2e per row of D65 |
| **A public address that does not exist** | a real 404 from the proxy (D21, D27) | e2e status codes, no JavaScript |
| **A personal record that is gone** (an order, an address) | the branded not-found, `noindex`, private, readable without JavaScript (D57 (a)) | a no-JavaScript e2e |
| **Counting the fake API's calls** | per test: a reused fake stack gives the same counts as a fresh one | the search "typing waits for a pause" test, `--repeat-each=5`, on a reused stack |
| **The fake stays faithful** | `npm run fake:fidelity` compares the shapes two APIs answer (keys, types, enum members, pagination meta, error codes, envelope) | its unit tests catch a renamed key, a missing key, a type change, a new error code, an extra enum member; one fake-against-fake run |
| **The full fake e2e** | 2 workers under today's load, twice in a row, no retries; no `test.slow()` without a cause found | the two runs' times |
| **Prompt 11's pure helpers** | each has a direct unit test; every touched module ≥ 85 % lines | the coverage table for `src/lib/checkout/**` and `src/lib/cart/**` |
| **The floating WhatsApp button** | never on `/checkout*`, `/account/*`, `/track-order` (nor the future cancel and delete pages); elsewhere above the safe area and the product page's sticky bar, hidden while a text field has focus; never covers a control | an overlap e2e against every interactive element of the home, a category, a product, the cart and a CMS page at 320, 390 and 768 |
| **Every page and state** | reviewed at 320, 390, 768, 1024, 1440 and 1920; every P1 that needs no backend fixed | `docs/UX_AUDIT_12.md`, captures and contact sheets |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim.** Budgets are unchanged: no page's JavaScript may
grow by more than 1 KB from a UX fix without a written reason; the product page stays ≤ 150 KB.

### Hard limits while the backend agent runs (breaking one invalidates its gates)

* Never run `npm run e2e:real` or `npm run e2e:dev`. Never start anything on :3101 or :3301. Never
  call `http://localhost:7181` (nor :3001, whose `/api` is a rewrite to it). Never start, stop or
  restart the local stack, and never touch `admin_clearwood` or `clearwood-backend-repo`.
* Never run `contracts:sync`: the backend checkout changes under you. `contracts:check` without
  `--against-backend` is fine.
* The fake stack only: :3201 and :7998. Before starting it, check both ports are free; if one is
  held by a process you did not start, **stop and report**. Never kill a process you did not
  start.
* The machine is shared with the backend's test suite: Playwright runs with **at most 2 workers**;
  a test that fails only under this load is not fixed by `test.slow()` alone: find out why it is
  slow.
* No SQL, no data writes outside the fake API (D49).
* **This prompt overrides RULES §11's closing `npm run e2e:dev`** (it needs :3301 and the local
  API): 12B runs it.

### The lead's decisions (binding)

1. **Rulings on Prompt 11** (D64): the 0-second refresh is accepted; tracking's 303 with a
   two-minute in-process answer is accepted while the storefront is one process (until Prompt
   14); the re-recorded cart, cart-with-issues and mini-cart baselines are accepted; the three
   fake-stack capture states are accepted; the line pairing of `2b185d6` is the model for every
   breakdown read (by position with an id guard, never by `lineId`).
2. **Redirects** (A1): a decision the proxy can make from cookies or the path moves there (307
   for state, 308 for permanent); the rest become refresh states like checkout's, or a real 404
   where the page is public.
3. **Fake API counters are per test** (A2); **fidelity compares shapes, not values** (A3), and
   runs fake-against-fake until 12B points it at the real API.
4. **e2e** (A4): the worker count and per-test budgets for an unloaded machine are chosen and
   recorded; under today's load two clean 2-worker runs; 12B repeats the three-pass rule when the
   machine is free.
5. **The WhatsApp button** (B): one route list in one module; no new code in the product page's
   shell.
6. **The review** (C): P1 = fix now, P2 = Prompt 14; anything that needs the API goes to 12B (as
   BC-38 onwards when it is a backend gap); a visual baseline is re-recorded only for a listed P1
   fix.

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §8, §10, §11–§14; D49) and "The three standards" in
   `docs/prompts/03-foundation.md`.
2. `docs/design/DESIGN_LANGUAGE.md` (tokens, §5 components, §8 states) and
   `docs/design/PAGE_BLUEPRINTS.md`; `docs/DECISIONS.md` D21, D27, D53–D64.
3. The code you extend: `src/proxy.ts`, `src/lib/account/page.ts`,
   `src/components/checkout/states.tsx`, `src/components/shell/{device-shell,whatsapp-button}.tsx`,
   `src/components/product/detail/sticky-bar.tsx`, `e2e/fake-api/*`, `e2e/support/*`,
   `playwright.config.ts`, `scripts/e2e/stack.mjs`.

## 4. Decided facts (verified in this repository at `20ede3a`)

| # | Fact | Source |
| --- | --- | --- |
| F1 | Under Cache Components a page resumes a prerendered shell: a `redirect()` thrown there sends Next's error document with a `NEXT_REDIRECT` digest (200, no `Location`), which only JavaScript follows | D58 (probed in Prompt 11) |
| F2 | A `notFound()` thrown while a page streams answers 200 with the `[device]/not-found.tsx` boundary; the proxy is where public 404s are real | D21, D27, D57 (a) |
| F3 | `redirect()` remains in `accountState` (guest with cookies, blocked; eight account pages), the cart and the wishlist (blocked); `notFound()` in eleven pages and the device layout | `src/lib/account/page.ts:74-75`, `src/app/[device]/cart/page.tsx:65`, `src/app/[device]/wishlist/page.tsx:169` |
| F4 | A server action's `redirect()` is a real 303 (tracking without JavaScript) | `src/lib/checkout/track.ts:22-25`, D61 |
| F5 | The fake API logs every call in one array for the life of the process (`GET /__calls`); the search debounce test counts absolutely, so it passes only on a fresh stack | `e2e/fake-api/server.ts`, `e2e/search.spec.ts:284-316` |
| F6 | `playwright.config.ts` runs 5 workers, no retries; eight tests carry `test.slow()` | `playwright.config.ts`, `e2e/{account,checkout}.spec.ts` |
| F7 | The WhatsApp button is a server-rendered link in the shared shell (no JavaScript), lifted by the product page's sticky bar through `--cw-fab-lift` | `src/components/shell/{device-shell,whatsapp-button}.tsx`, `src/components/product/detail/sticky-bar.tsx:30-35` |
| F8 | The product page loads 149.6 KB of JavaScript (cap 150); `/` 146.6 KB | D63 |

## 5. Scope

Storefront code, tests and docs only. No new routes; no new API calls (A1 removes nothing the
pages read).

---

## Part A — Robustness (fake stack only)

Commit after each task once its gates pass; every commit typechecks.

### A1. The `redirect()` / `notFound()` audit

List every `redirect()`, `permanentRedirect()` and `notFound()` in `src/app/[device]` and in server
components, with file:line, what decides it, and how it behaves without JavaScript. Cookie- or
path-decidable ones move to the proxy (307 for state, 308 for permanent); the rest become refresh
states like checkout's (a 0-second refresh with a visible link), or a real 404 where the page is
public. A no-JavaScript fake e2e for every one: a real `Location`, or a refresh with a visible
link. The table goes into DECISIONS (D65).

### A2. Per-test call counters

The fake API's call counters reset per test. The search "typing waits for a pause" test passes on
a **reused** fake stack five times in a row (`--repeat-each=5`).

### A3. `npm run fake:fidelity` (built; not yet run against the real API)

It sends the same requests to two base URLs (the fake, and a real API given by env) and compares
**shapes**, not values: keys, types, enum members, pagination meta, error codes and the envelope.
It covers cart, checkout (init, get, patch, place), orders, shipments, documents, account and
auth. Unit-test the comparator: it must catch a renamed key, a missing key, a type change, a new
error code and an extra enum member. Run it fake-against-fake only; 12B runs it against the real
API and wires it into `e2e:real`.

### A4. Full e2e stability

Measure where the time goes in the slow walks (trace one); remove avoidable waits and duplicated
setup. Choose the worker count and per-test budgets for an unloaded machine and record them. Under
today's load `npm run e2e` with 2 workers passes twice in a row with no retries; record the times.

### A5. Unit tests for Prompt 11's pure helpers

A direct unit test for every pure helper Prompt 11 added that has none (check the coverage of
`src/lib/checkout/**` and `src/lib/cart/**`); every touched module ≥ 85 % lines.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed.

---

## Part B — The floating WhatsApp button

* Never on `/checkout*`, `/account/*`, `/track-order`, or the future cancel and delete pages: one
  route list in one module.
* Elsewhere on phones: above the bottom safe area (`env(safe-area-inset-bottom)`) and above any
  sticky bar (the product page's add-to-cart bar); hidden while a text field has focus.
* It never covers a control at 320–1920: an e2e checks for overlap against every interactive
  element on the home, a category, a product, the cart and a CMS page at 320, 390 and 768.
* No new code in the product page's shell: the product page stays ≤ 150 KB.

---

## Part C — A full UX and design review (fake stack, captures only)

Review every page and state from Prompts 01–11 at 320, 390, 768, 1024, 1440 and 1920 as a senior
product designer would:

* the type scale and spacing rhythm follow the tokens (no one-off values); one primary action per
  view; a consistent button hierarchy;
* images sharp, never stretched, with stable aspect ratios (CLS 0);
* every state designed: empty, loading (skeletons that match the final layout), error with retry,
  success;
* copy short, warm and specific, the same words for the same thing everywhere (one glossary);
* forms: `autocomplete`, `inputmode`, Indian formats (₹ with lakh grouping, 10-digit mobiles,
  6-digit pincodes), inline validation after blur, never while typing;
* touch targets ≥ 44 px; focus visible; reduced motion respected; colour never the only signal;
* price, delivery estimate and stock readable at a glance on the product page and in the cart;
* header, footer and mini cart behave the same on every page.

Captures in `.artifacts/screens/12a/` with contact sheets (RULES §10's image budget: DOM
measurements first, at most 10 image views). `docs/UX_AUDIT_12.md`: page, width, issue, severity
(P1 = fix now, P2 = Prompt 14), fix, commit. Fix every P1 that needs no backend change; anything
that needs the API goes to 12B (BC-38 onwards for backend gaps). Re-record a baseline only for a
listed P1 fix, and say which. axe stays clean everywhere you touch; keyboard walks for every
changed component.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the tests in its Proof column |
| Gates | `npm run verify` green; `npm run e2e` (2 workers) passes twice in a row; A2's `--repeat-each=5`; `fake:fidelity` (fake against fake) and its unit tests |
| Docs | PROGRESS (12A COMPLETE), DECISIONS (D64, D65 onwards), `docs/UX_AUDIT_12.md`, 00-INDEX, the 12B and 14 inputs |
| Hygiene | small conventional commits that each typecheck; pushed; `origin/main` = `HEAD`; every server you started stopped |

## 7. Final message: the REPORT

End with this block, then the RULES §14 handoff.

```
REPORT — Prompt 12A (robustness and UX)   [COMPLETE | PARTIAL: stopped after <task>]
A. §1 table: each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. The redirect() / notFound() audit table (D65)
D. The fake API: per-test counters; fidelity coverage and its unit tests
E. e2e: where the time went, what changed, the unloaded worker count and budgets, the 2-worker times
F. Unit coverage: touched modules → lines
G. The WhatsApp button: the route list, the lift, focus, the overlap e2e; the product page's JS
H. UX audit counts: P1 fixed, P2 deferred, items for 12B; baselines re-recorded
I. Tests and gates: command → counts
J. Decisions recorded (DECISIONS ids)
K. Backend gaps (BC-38 onwards)
L. Deviations from this prompt (and why)
M. An explicit line: :3101, :3301 and :7181 were never touched
N. Handoff block (RULES §14)
```
