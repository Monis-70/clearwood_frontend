# PROMPT 10 — Sign-in and the account (DRAFT)

> **Status: DRAFT — do not run.** Written at the end of Prompt 09 (2026-12-03) from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 10 and what Prompt 09 established. The lead
> finalises it: verify every backend fact below in the backend's `main` (file:line), take the open
> decisions, then mark it READY in [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 09 complete and pushed (`docs/PROGRESS.md`); the local stack up (RULES
> §9) including the admin UI; backend gaps BC-23, BC-24 and BC-25 still open unless the backend
> says otherwise (D48, D51, D53).

## 1. Scope (plan row 10)

Login and register; OTP and forgot-password, each offered only when `/version` reports its driver;
the account: profile, addresses (at most 20, pincode autofill), security (password, sessions),
orders (`/account/orders/[...orderNumber]`, order numbers that contain `/` arrive as `%2F`);
`TOKEN_REUSE`; the guest → customer cart merge. Not in scope: checkout and payment (Prompt 11).

## 2. What Prompt 09 hands over

* **The personal client** (D50, `src/lib/api/personal.ts`): forwards only `cw_cart`, `cw_cus_at`
  and `cw_cus_csrf`, never `cw_cus_rt`; `opt` cart and wishlist endpoints only; `no-store`; echoes
  the CSRF cookie on writes for customers. Prompt 10 extends it to `cus` endpoints and decides what
  the server does with an expired access cookie: **the server never refreshes a session** (D6), so
  an expired `cw_cus_at` must not silently render the shopper as a guest (the silent-guest trap).
* **Gate G-D**: only `personal.ts` reads request cookies or sends a Cookie header; no module that
  uses it is cached. Account pages follow the same rule (read per request, `noindex`,
  `private, no-store`, links `prefetch={false}`).
* **The no-JavaScript forms** (`/_cw/cart/*`, `/_cw/wishlist/*`): same-origin only, PRG with closed
  `done`/`problem` codes. Sign-in and account forms should follow the same pattern.
* **Hints** (`cw:cart`, `cw:wishlist`, `cw:recently-viewed` in localStorage) drive the header
  badges and hearts without calls for a fresh visitor (D52). Sign-in, merge and sign-out must
  update or clear them.
* **Wishlist for guests** is kept on `cw_cart` (Prompt 09 fact 16); hearts work for guests.

## 3. Backend facts to verify (from Prompt 09's table; re-check, do not copy)

| # | Fact to verify | Where Prompt 09 saw it |
| --- | --- | --- |
| 1 | Register, login and OTP verify merge the guest cart automatically | `customer-auth.service.ts:95` |
| 2 | `POST /cart/merge` (customer + CSRF) is idempotent, `SUM_QUANTITIES` by default (clamped to stock and maximum), reports the coupon outcome, moves guest wishlist items into the default list, reassigns recently viewed, clears `cw_cart` | `cart.controller.ts:188-203`; `cartMerge.service.ts:50-305` |
| 3 | CSRF applies only when a customer access or refresh cookie is present | `csrf.service.ts:43-66` |
| 4 | Which drivers `/version` reports (OTP, email) and what each auth route answers when its driver is off | to find |
| 5 | Refresh-token rotation and `TOKEN_REUSE` (what a reused refresh token answers, what it revokes) | to find |
| 6 | Address limits (20), pincode lookup (`PincodeLookupDto`), order number format | to find |

## 4. Open decisions for the lead

1. Where sign-in lives: a page (`/account/login`) only, or also a dialog from the header; how the
   return path is carried (closed set of internal paths only).
2. The silent-guest trap: when the server sees an expired `cw_cus_at` (and a `cw_cus_rt` it may
   not use), does the page render a "signing you in" shell that refreshes in the browser, or
   redirect through a browser-side refresh endpoint?
3. What the merge says to the shopper (pieces added, quantities clamped, a coupon dropped).
4. Sign-out: clear the hints and badges; keep or drop recently viewed.

## 5. Tests the plan asks for

* e2e that deletes `cw_cus_at` to hit the silent-guest trap; two tabs refreshing at once
  (`TOKEN_REUSE`); the merge with a guest cart and a guest wishlist; every form without JavaScript.
* e2e:real with an account the test creates and removes through the API (D49: never the
  database); e2e:dev for every new page.
