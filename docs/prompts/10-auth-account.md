# PROMPT 10 — Sign-in and the account

> **Status: READY. Run it after Prompt 09** (finalised on 2026-12-04 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 10 and the lead's 12 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified on 2026-12-04)**: Prompt 09 is complete (`dab6138`) and its fix-ups are
> committed on top (`04664bb` contracts re-pinned to backend `bf82c0b`, `5151b32` BC-24 `If-Match`,
> `3270034` BC-25 `droppedCoupon`, `235d7dd` BC-23 re-proved). `npm run verify` green. Backend
> `main` is `bf82c0b`. The local stack must be up (RULES §9), **including the admin UI** at
> `http://localhost:3000` for B9; `/version` reports `mail: log` and `otp: log`.
>
> **Two parts, one hard checkpoint.** Part A (the session model, the personal client's customer
> calls, the form handlers, the browser session, the fake API) must be complete, green and
> committed before Part B (the pages) starts. If the session runs short, stop at a green commit,
> write the exact next step in `docs/PROGRESS.md`, and mark the REPORT **PARTIAL**. The owner
> resumes with:
> `Resume: read docs/PROGRESS.md, then continue docs/prompts/10-auth-account.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one.
Signing in is where a shopper hands ClearWood their identity. It must be calm, never leak whether
an account exists, never lose the cart they built as a guest, never quietly show them as a guest
when they are signed in, and work without JavaScript.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Sign in** (`/account/login`) | email (or phone) and password; "That email and password don't match" for any failure the API reports as `INVALID_CREDENTIALS`; a locked account, a blocked account and too many tries each said calmly; success goes to `next` (internal only) or `/account` | e2e (fake, both stacks for success) |
| **Register** (`/account/register`) | name, email, optional phone, password (policy said before submit), marketing and WhatsApp choices; an existing email is said in our words without confirming more than the API does; success signs in and goes on like sign-in | e2e |
| **Forgot / reset password** | offered only when `/version` reports a mail driver other than `log`; the same answer whatever the email; reset with the emailed token; otherwise the pages say how to reach us | e2e on the fake API (mail reported); real stack: the "contact us" state |
| **OTP sign-in** | offered only when `/version` reports an OTP driver other than `log` | e2e on the fake API |
| **Without JavaScript** | every auth and account form is a plain `<form method="post">` to `/_cw/auth/*` or `/_cw/account/*`, which answers 303 with a closed result code shown on the page; passwords never travel in a URL | e2e, JavaScript disabled |
| **The merge** | signing in with a guest cart: the destination says once what happened (pieces added, quantities lowered, the coupon kept or dropped, saved pieces moved) — never a stock number; badges follow | e2e |
| **Signed out, `/account`** | 307 to `/account/login?next=%2Faccount` | e2e + `verify-production.sh` |
| **The silent-guest trap** | a personal page (`/account/*`, `/cart`, `/wishlist`) that sees a refresh cookie but no usable access cookie renders "Signing you in…" (noindex, no-store), refreshes once in the browser and reloads; without JavaScript it offers "Sign in again" | e2e that deletes `cw_cus_at` |
| **Two tabs** | two tabs refreshing at once never sign the shopper out (one refresh at a time, across tabs) | e2e |
| **Token reuse** | `TOKEN_REUSE` → "For your safety we signed you out on this device", hints cleared, the login page | e2e (fake) |
| **Account home** | the shopper's name, links to orders, addresses, profile, security and the wishlist; sign out | e2e + axe |
| **Profile** | name, email, phone, marketing and WhatsApp choices, saved in place | e2e |
| **Addresses** | list with default shipping and billing, add (pincode fills city and state), edit, delete, make default; the API's limit said with its own number | e2e |
| **Security** | change password (says it signs other devices out); no sessions list (the API has none, BC-27) | e2e |
| **Orders** | the list (number, date, status in words, total from the API, first item); the detail at `/account/orders/{number}` with a `/` in the number arriving as `%2F` | e2e (fake order `CW/2026-27/000123`) |
| **Sign out** | a POST form: the API logout, hints and badges cleared, back to `/`; recently viewed stays | e2e (with and without JavaScript) |
| **Keyboard or screen reader** | one `h1`; labels; errors linked to their fields and focused; password show/hide is a real toggle; axe clean on every page | axe + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Account rules:

1. **Personal data is never cached on the server.** Account pages render per request, `noindex`,
   `Cache-Control: private, no-cache, no-store`; every link to them is `prefetch={false}`.
2. **The server never refreshes a session** (D6): it never forwards `cw_cus_rt` and never calls
   `/auth/refresh`. Only the browser refreshes.
3. **Never invent API, fields or identity** (RULES §3.2); a capability the API gates (`otp`,
   `mail`) is offered only when `/version` reports it live (RULES §3.5).
4. **Secrets**: passwords never in a URL, a log, localStorage, sessionStorage or a redirect; the
   demo seed password is never copied into the storefront.
5. **Budgets**: the product page cap stays 150 KB and the shell gets no new code; `/account/*` JS
   ≤ `/` + 10 KB gzip, HTML ≤ 40 KB gzip; LCP ≤ 2.5 s and CLS 0 at 390 (4× CPU, 150 ms RTT) for
   `/account/login` and `/account`.
6. **Explicit non-goals**: checkout and payment (Prompt 11), order cancellation, returns and
   invoices (Prompt 11/12), email verification, avatars, social sign-in.

### The lead's decisions (binding)

1. Sign-in lives on pages only: `/account/login`, `/account/register`, `/account/forgot-password`,
   `/account/reset-password`, plus the OTP steps only when `/version` reports the OTP driver. No
   header dialog. The header's account link goes to `/account`; signed out, `/account` answers a
   redirect to `/account/login?next=/account`.
2. Return path (`next`): internal paths only. It must start with a single `/`. Reject `//`, `\`,
   any scheme, `/_cw/*` and `/api/*`, and anything over 512 characters. Otherwise fall back to
   `/account`. Unit-test the rejection cases.
3. Every auth and account form works without JavaScript: POST to `/_cw/auth/{action}` or
   `/_cw/account/{action}` route handlers (same-origin only, like `/_cw/cart`). They call the API
   through the personal client, relay `Set-Cookie` unchanged and answer 303 with closed
   `done`/`problem` codes. Passwords are never put in a URL, log, localStorage or a redirect.
4. The silent-guest trap: the server never refreshes a session (D6) and never forwards
   `cw_cus_rt`. When a personal page (`/account/*`, `/cart`, `/wishlist`) sees a customer refresh
   cookie but no usable access cookie, or the API answers 401 for a customer call, it must NOT
   render the shopper as a guest. It renders a small noindex, no-store "Signing you in…" page
   whose script refreshes once in the browser (same-origin `/api/v1`) and reloads. Without
   JavaScript the page offers "Sign in again" (login with `next`). Prove it with an e2e that
   deletes `cw_cus_at`.
5. Refresh is single-flight: one refresh per tab, and across tabs. If the API answers
   `TOKEN_REUSE`, show "For your safety we signed you out on this device", clear the hints and go
   to login. Prove two tabs refreshing at once never sign the shopper out.
6. No account enumeration: login failures say "That email and password don't match"; forgot
   password always gives the same answer; registering an existing email gives the API's code in
   our own words. Rate limits get a calm message.
7. Merge on sign-in: show a one-time notice on the destination page from the merge report, as
   closed codes: pieces added, quantities lowered, coupon kept or dropped. Never show stock
   numbers. Hints and badges update after sign-in.
8. Sign-out is a POST form (works without JavaScript). It calls the API logout, clears the
   `cw:cart` and `cw:wishlist` hints and the badges, and goes to `/`. Recently viewed stays.
   "Sign out everywhere else" lives on the security page.
9. Account pages render per request, noindex, private no-store, and every link to them is
   `prefetch={false}`. Pages: profile, addresses (the API's limit, pincode autofill, default
   shipping and billing), security (change password, sessions, sign out others), orders (list,
   then `/account/orders/[...orderNumber]`, a `/` inside the number arriving as `%2F`) and a link to
   `/wishlist`. No checkout or payment.
10. Mail and OTP locally are `log`. Without a dev-only outbox the tests can read without the
    database, reset and OTP are proved on the fake API only, and the gap is recorded as a BC. Do
    not read backend logs or the database to get tokens (D49).
11. e2e:real creates its own customer through the API with a unique email. Without a self-delete,
    record the leftover accounts and the gap. Never clean up with SQL.
12. Budgets as in §2.5.

**What the verified facts (§4) decide inside these decisions:**

* **Decision 7, the merge report**: login, register and OTP verify merge a guest cart themselves,
  but **discard the report** (fact 5). So the storefront's sign-in handler sends **no `cw_cart`**
  to `/auth/login` or `/auth/register`; once the API has set the customer's cookies it calls
  `POST /cart/merge` itself with the guest cookie and the new customer cookies, and reads the
  report from that (fact 6). Backend gap **BC-26** asks for the report in the sign-in answer.
* **Decision 4, what "usable" means**: `optionalAuth` turns any bad token into a guest without an
  error (fact 16), so a cart or wishlist call can never reveal the trap. A personal page that holds
  `cw_cus_at` asks `GET /auth/me` beside its own data; a 401 `TOKEN_EXPIRED`/`TOKEN_INVALID`/
  `NOT_AUTHENTICATED` with a refresh cookie is the trap; `ACCOUNT_DISABLED` or `ACCOUNT_LOCKED`
  goes to the login page with its message (the login page itself never redirects, so there is no
  loop).
* **Decision 5, reuse**: the API rotates the refresh token on every refresh with **no grace
  window**: two refreshes with the same token are reuse, which revokes the whole family and clears
  the cookies (fact 11). The cross-tab lock is therefore what keeps two tabs signed in: inside the
  lock a tab first checks whether another tab refreshed after it started, and only then refreshes
  (the browser already holds the rotated cookie).
* **Decision 8 and 9, sessions**: the API has **no customer sessions list and no "sign out
  others"** (fact 13). Changing the password revokes every other session (fact 14): the security
  page says so, and builds no list or button it cannot back (RULES §3.3). Gap **BC-27**.
* **Sign-out without JavaScript**: the server never forwards `cw_cus_rt`, so the API revokes the
  session through the access cookie's session id while it is valid (fact 12). With JavaScript the
  form signs out from the browser (the refresh cookie travels, so the family is always revoked).
* **Decision 10**: mail and OTP are `log` locally and the API has **no outbox** a test can read
  (fact 22): forgot/reset and OTP are proved on the fake API (which reports `smtp` and `sms`);
  locally the pages show the "contact us" state. Gap **BC-28**.
* **Decision 11**: the API has **no customer self-delete** (fact 21): e2e:real's customers stay;
  the REPORT lists them. Gap **BC-29**.
* **The admin proofs**: the admin has **no customer screen and no block action** (fact 24): the
  block proof is a gap (AG-1); the blocked seed customer proves the storefront side through the API.
  Order statuses move forward only except `RETURN_REQUESTED → DELIVERED` (fact 20): the status
  proof uses a delivered order and restores it.

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §4, §8, §11–§14; D49) and "The three standards" in
   `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §9 (account), §1 (header); `docs/design/DESIGN_LANGUAGE.md`
   §5.12 (forms), §5.15 (live region), §8 (empty states); `docs/DECISIONS.md` D6, D35, D49–D53.
3. Contracts: `CustomerDto`, `CustomerLoginResponse`, `AuthTokensDto`, `OtpRequestResponse`
   (`types/auth.ts`); the customer schemas (`schemas/auth.ts:183-243`); `AddressDto`,
   `PincodeLookupDto`, `CartMergeReportDto` (`types/cart.ts`), `addressCreateSchema`
   (`schemas/cart.ts:154-185`); `OrderSummaryDto`, `OrderDto`, `OrderItemDto`, `OrderAddressDto`,
   `OrderTimelineEntryDto` (`types/order.ts`), `myOrderListQuerySchema`, `orderNumberParamSchema`
   (`schemas/order.ts`); `src/lib/api/endpoints.ts` (`authRoutes`, `accountRoutes`).
4. The code you extend: `src/lib/api/{personal,browser}.ts`, `src/lib/cart/{forms,runtime}.ts`,
   `src/lib/shopper-hints.ts`, `src/components/shell/shopper.tsx`, `src/components/ui/field.tsx`,
   `src/proxy.ts`, `e2e/fake-api/*`, `scripts/gates/g-d-server-purity.mjs`,
   `scripts/verify-production.sh`.

## 4. Decided facts (verified in backend `bf82c0b` and against the running local API)

| # | Fact | Source |
| --- | --- | --- |
| 1 | **Routes**: register, login, OTP request/verify, refresh, forgot and reset password and email verify are public with a named limiter each (`customer-register`, `-login`, `-otp`, `-otp-verify`, `-refresh`, `-forgot`); logout is `optionalAuth` + CSRF; `GET`/`PATCH /auth/me`, change password and send-verification need a customer (+ CSRF on writes) | `customerAuth.routes.ts:162-245` |
| 2 | **Register** `{name 2–120, email?, phone?, password ≥ 10?, marketingOptIn = false, acceptsWhatsapp = true}` (email or phone required; a password needs an email) → 201 `{customer, tokens}` and the three cookies; an email or phone already used → 409 `CONFLICT` "An account with those details already exists"; with a password the account is ACTIVE | `schemas/auth.ts:183-201`; `customer-auth.service.ts:139-160` |
| 3 | **Login** `{identifier 3–200 (email or phone), password, deviceLabel?}` → 200 `{customer, tokens}`; unknown account, wrong password and an account without a password → 401 `INVALID_CREDENTIALS` with one text; a BLOCKED account → 403 `ACCOUNT_DISABLED` **before** the password is checked; 5 failures lock it for 15 minutes → 401 `ACCOUNT_LOCKED` | `schemas/auth.ts:203-207`; `customer-auth.service.ts:104-109, 183-213`; `env.ts:154-155` |
| 4 | **Password policy** (the API is the authority): at least 10 characters, not a common password, not the published development placeholder, not one repeated character, not the email, its local part or the phone → 422 `VALIDATION_ERROR` `details {field: 'password', issues[]}` | `password.service.ts:117-152` |
| 5 | **Automatic merge**: register, login and OTP verify call `adoptGuestCart`: when the request carries `cw_cart` the guest cart is merged and the cookie cleared, best effort, and the **report is discarded**; the response is `{customer, tokens}` only | `customer-auth.service.ts:79-102`; `customerAuth.controller.ts:18-42` |
| 6 | **Explicit merge** `POST /cart/merge {strategy?}` (customer + CSRF): reads the guest from `cw_cart`, answers `CartMergeReportDto {merged, added, incremented, clamped[], skipped[], couponOutcome KEPT_CUSTOMER\|TOOK_GUEST\|DROPPED\|NONE, wishlistItemsMoved, recentlyViewedMerged}` and clears `cw_cart` when it merged; idempotent | `cart.routes.ts:473`; `cart.controller.ts:214-229`; `types/cart.ts:168-180` |
| 7 | **Cookies** (customer realm): `cw_cus_at` (JWT, httpOnly, `Max-Age` 15 min), `cw_cus_rt` (httpOnly, 30 days), `cw_cus_csrf` (readable, 30 days); all `Path=/`, `SameSite=Lax`, `Secure` in production, no `Domain` locally | `realm.config.ts:64-84`; `cookie.service.ts:18-75`; `env.ts:146-150` |
| 8 | **CSRF**: only when the request relies on customer cookies; `X-CSRF-Token` must equal `cw_cus_csrf`, else 403 `CSRF_TOKEN_INVALID` | `csrf.service.ts:36-61`; `env.ts:151` |
| 9 | **Access token**: a JWT with `exp`; expired → 401 `TOKEN_EXPIRED`, otherwise bad → `TOKEN_INVALID` | `token.service.ts:121-140` |
| 10 | **Customer routes** re-check the account on every request: BLOCKED → 401 `ACCOUNT_DISABLED`, locked → 401 `ACCOUNT_LOCKED`, no token → 401 `NOT_AUTHENTICATED` | `authenticate.ts:59-90` |
| 11 | **Refresh** `POST /auth/refresh` (cookie first; a body token is refused in production): rotates the refresh token; presenting a rotated one again is **reuse** → 401 `TOKEN_REUSE`, the whole family revoked and the cookies cleared, with **no grace window**; revoked → `TOKEN_INVALID`; expired → `TOKEN_EXPIRED`; a blocked account → family revoked, cookies cleared, 401 `ACCOUNT_DISABLED`; success → `{customer, tokens {expiresIn}}`, new cookies, the CSRF cookie kept | `customer-auth.service.ts:332-397`; `token.service.ts:179-248` |
| 12 | **Logout** revokes the family of the presented refresh cookie, else of the access token's session; always clears the cookies; `{loggedOut: true}` | `customer-auth.service.ts:399-410` |
| 13 | **No customer sessions route**: listing and revoking sessions exist for admins only | `admin.routes.ts:363-386`; route inventory |
| 14 | **Change password** `{currentPassword, newPassword}`: wrong current → 401 `INVALID_CREDENTIALS`; revokes every other session. **Reset** `{token, newPassword}` revokes all sessions. **Forgot** `{email}` always answers `{sent: true}`. All three mail routes are gated `mail` | `customer-auth.service.ts:480-509, 516-575`; `schemas/auth.ts:88-100, 243` |
| 15 | **OTP**: request `{email?\|phone?, purpose, channel?}` → `OtpRequestResponse {destination, channel, expiresInSeconds, resendAfterSeconds, devCode?}` (`devCode` outside production only); verify `{destination, code 4–8 digits, purpose, name?}` signs in (and merges, fact 5); gated `otp` | `schemas/auth.ts:210-230`; `types/auth.ts:121-128` |
| 16 | **`optionalAuth`** swallows every auth error and treats the request as a guest (cart, wishlist, logout) | `optionalAuth.ts:17-18` |
| 17 | **Profile** `GET /auth/me` → `{customer}`; `PATCH /auth/me {name?, email?, phone?, marketingOptIn?, acceptsWhatsapp?}` (at least one) | `customerAuth.routes.ts:225-236`; `schemas/auth.ts:232-241` |
| 18 | **Addresses** `/me/addresses` list, create (`Idempotency-Key`), read, update (`version` required), delete, `POST …/{id}/default?usage=SHIPPING\|BILLING\|BOTH`; at most `ADDRESS_MAX_PER_CUSTOMER` = 20 → 422 `ADDRESS_LIMIT_REACHED` `details.max`; fields `label, type HOME\|OFFICE\|OTHER, usage, fullName, phone (Indian mobile), altPhone, line1, line2, landmark, city, state, stateCode, pincode, country IN, isDefaultShipping, isDefaultBilling, deliveryInstructions` | `cart.routes.ts:553-590`; `address.service.ts:67-75`; `schemas/cart.ts:154-185`; `env.ts:251` |
| 19 | **Pincode lookup** `GET /addresses/pincode/{pincode}` (public, limiter `pincode-lookup`) → `PincodeLookupDto {pincode, city, state, stateCode, isServiceable, codAvailable, etaMinDays, etaMaxDays, zoneCode, zoneName, matchedBy}` | `cart.routes.ts:591`; `types/cart.ts:257-270` |
| 20 | **Orders** `GET /me/orders?page&limit&status` → `OrderSummaryDto[]` (number, status, payment status, item count, `grandTotalPaise`, dates, first item); `GET /me/orders/{orderNumber}` (one path segment: a `/` is sent as `%2F`; `[A-Z0-9/-]` 4–40, upper-cased) → `OrderDto`; `…/timeline` → customer-visible entries. Numbers are `{prefix}/{financial year}/{6 digits}`, e.g. `CW/2026-27/000001`. Status moves forward only, except `RETURN_REQUESTED → DELIVERED` | `order.routes.ts:607-628`; `schemas/order.ts:125-161`; `orderNumber.service.ts:18-43`; `orderStateMachine.ts:20-38` |
| 21 | **No customer self-delete** | route inventory (no `DELETE /auth/me`) |
| 22 | **Drivers** `/version` → `drivers {db, cache, storage, mail log\|smtp, payment, shipping, otp log\|sms\|whatsapp, search}`; local: `mail: log`, `otp: log`; there is no outbox route a test can read | `version.routes.ts:28-35`; `env.ts:159, 254` |
| 23 | **Rate limits**: every auth limiter is `AUTH_RATE_LIMIT_MAX` = 10 per 60 s per IP in production (100 on the local stack), draft-7 headers, 429 `RATE_LIMITED` | `authRateLimit.ts:27-42`; `env.ts:156-157` |
| 24 | **Admin**: no customer screen (only carts and wishlists) and no block route for customers; orders have a "Change status" dialog ("Change the status of {n}", "New status", "Order {n} is now …") | admin `navigation.ts:363-375`, `order-dialogs.tsx:85-126`; `order.routes.ts:674-680` |
| 25 | **Seed**: `aarav.mehta@example.com` (ACTIVE, demo orders) and `blocked.user@example.com` (BLOCKED); the demo password lives only in the backend seed (never copied) | `seed/11-demo-customers.ts:11-37`; `seed/31-demo-orders.ts:79-81` |

## 5. Routes

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/account/login` | `src/app/[device]/account/login/page.tsx` | static shell + per-request message codes; never redirects; `noindex` |
| `/account/register` | `…/account/register/page.tsx` | the same |
| `/account/forgot-password`, `/account/reset-password` | `…/account/{forgot,reset}-password/page.tsx` | the form when `mail` ≠ `log`, else the "contact us" state |
| `/account/otp` | `…/account/otp/page.tsx` | request then verify when `otp` ≠ `log`; else 404 |
| `/account` | `…/account/page.tsx` | per request; guest → 307 to login; trap → "Signing you in…" |
| `/account/profile`, `/addresses`, `/addresses/new`, `/addresses/{id}`, `/security`, `/orders` | `…/account/*/page.tsx` | per request, like `/account` |
| `/account/orders/{number…}` | `…/account/orders/[...orderNumber]/page.tsx` | the order; unknown → 404 |
| `POST /_cw/auth/{action}` | `src/app/%5Fcw/auth/[action]/route.ts` | login, register, logout, forgot, reset, otp-request, otp-verify: same-origin only; 303 with closed codes, or JSON for the island |
| `POST /_cw/account/{action}` | `src/app/%5Fcw/account/[action]/route.ts` | profile, password, address-create/-update/-delete/-default |

---

## Part A — The session, the handlers and the fake API

Commit after each task once its gates pass; every commit typechecks.

### A1. The personal client grows customer calls

`src/lib/api/personal.ts` also reaches `cus` endpoints (`/auth/*`, `/me/*`, `/cart/merge`), sends
an `Idempotency-Key` where the route takes one, and can act with cookies the API just set (the
sign-in handler's merge). It reports the customer state of the request (`access`, `refresh`)
without ever forwarding `cw_cus_rt`. Capability gates are enforced: a gated endpoint is refused
unless `/version` reports its driver live.

### A2. `next`, words and the session resolver (pure, unit-tested)

* `safeNext(value)` (decision 2), unit-tested on every rejection.
* `src/lib/account/words.ts`: every result and problem in our words, closed codes only.
* `resolveCustomer()`: guest | customer | refresh (the trap) | disabled | locked, from the cookies
  and `GET /auth/me`.

### A3. The form handlers (PRG and JSON)

`/_cw/auth/*` and `/_cw/account/*`: same-origin only; fields validated against the shared
schemas' rules; the API through A1; `Set-Cookie` relayed; 303 with `?done=`/`?problem=` (and `next`
where it applies), or JSON `{ok, location | problem}` when the island asks. Sign-in sends no guest
cookie, then merges explicitly (§2) and carries the report's codes to a personal destination.

### A4. The browser session

`src/lib/session/browser-session.ts`, loaded only when the CSRF cookie says a customer is signed in:
`ensureSession()` (one refresh at a time per tab and across tabs with `navigator.locks`, skipping
when another tab refreshed since this page began), `TOKEN_REUSE` handling, hint updates on sign-in
and sign-out. The cart runtime, the mini cart, hearts and badges call it before a personal call.

### A5. Fake API (contract-faithful)

Customers with register, login (good, wrong, locked, blocked, rate-limited), logout, refresh with
rotation and reuse detection without a grace window, OTP request/verify, forgot and reset
(reported as `smtp`/`sms`), profile, addresses (limit, default, versions, pincode lookup), orders
(including `CW/2026-27/000123`), the explicit merge report, and every 401/403/409/422/429 the
pages handle.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 10
Part A complete".

---

## Part B — The pages

### B1. Sign-in, register, forgot, reset, OTP

Narrow, centred forms (PAGE_BLUEPRINTS §9): labels above fields, help under them, errors linked
with `aria-describedby` and focused; a password show/hide toggle (`aria-pressed`); the API's rules
said before submit; `autocomplete` set (`username`, `current-password`, `new-password`). Links
between them keep `next`.

### B2. "Signing you in…"

A tiny page: one sentence, a spinner-free status, "Sign in again" (works without JavaScript); its
script refreshes once and reloads, guarded against a reload loop.

### B3. The account

Home, profile, addresses, security, orders and the order detail (B1's form rules; money from the
API only). The header's account link goes to `/account` (`prefetch={false}`).

### B4. The merge notice, hints and sign-out

The destination's one-time notice; hints set after sign-in and cleared at sign-out; recently viewed
kept.

### B5. Admin → Backend → Storefront proof (real local stack, D49)

| Change (admin UI) | What the storefront must show |
| --- | --- |
| Block a customer | not possible in the admin (AG-1); the blocked seed customer's sign-in says the account can't be used |
| A delivered order → "Return requested", then back to "Delivered" | `/account/orders` and the detail show each status; restored |

### B6. Visual review (image budget: at most 8 views)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/10/` (login, register, forgot, signing in, account home, addresses, security,
orders, order detail), contact sheets, notes in `NOTES.md`.

### B7. Performance

`/account/*` JS vs `/` (+ 10 KB), HTML gzip ≤ 40 KB, `/account/login` and `/account` LCP and CLS at
390×844 (4× CPU, 150 ms RTT) on the real stack; the product page guard unchanged.

### B8. Tests

* Unit: A1–A4.
* e2e on the fake API: every §1 row, JavaScript disabled, axe on every page, keyboard walkthroughs
  of every form (show/hide, error focus), the trap, two tabs, reuse, the merge notice.
* e2e on the real stack: a customer created through the API, sign-in through the UI, profile,
  an address added and removed, the trap, sign-out; leftovers listed.
* `npm run e2e:dev`: the account pages, no console errors.
* Visual baselines at 1440 and 390: login, register, account home, order detail. Existing
  baselines unchanged.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| No enumeration, no secrets in URLs | unit tests of the words and handlers; e2e reading the address bar after failures |
| The trap and the two tabs | the e2e that deletes `cw_cus_at`; the two-tab e2e |
| Admin → storefront | the B5 table with times, restored, `probe:local` identical |
| Budgets | product page ≤ 150 KB (guard), `/account/*` JS ≤ `/` + 10 KB, HTML ≤ 40 KB gzip, LCP ≤ 2.5 s and CLS 0 |
| Accessibility | axe clean on every page; keyboard walkthroughs |
| Production | `verify-production.sh`: `/account/login` 200 with `noindex`; `/account` without cookies redirects to the login; neither public in `Cache-Control` |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 10 (sign-in and the account)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → rendering → API calls per render
D. Sessions: cookies read and forwarded, the trap, refresh single-flight, reuse, sign-out
E. The merge: how the report is obtained (BC-26) and what the shopper is told
F. Admin → Backend → Storefront proof: each B5 row → UI → result → time → restored (Y/N)
G. Performance: JS per route (vs / + 10 KB), the product page guard, HTML gzip, LCP / CLS
H. Accessibility: axe per page; keyboard walkthroughs
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend and admin gaps (BC-26 to BC-29, AG-1); leftover test accounts
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
