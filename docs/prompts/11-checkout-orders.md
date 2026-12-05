# PROMPT 11 — Checkout and orders

> **Status: READY. Run it after Prompt 10** (finalised on 2026-12-05 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 11 and the lead's 12 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified on 2026-12-05)**: Prompt 10 is complete (`14aebe0`); the fix-ups are
> committed on top (`a068c58` contracts re-pinned to backend `41c3394`, formatting only;
> `b51c874` the lead's rulings in D57). Backend `main` is `41c3394` (not on origin yet). The local
> stack must be up (RULES §9), **including the admin UI** at `http://localhost:3000` for the proofs;
> `/version` reports `payment: mock`, `mail: log`, `otp: log`.
>
> **Two parts, one hard checkpoint.** Part A (the checkout calls, words and handlers, the place
> lock, the fake API) must be complete, green and committed before Part B (the pages) starts. If
> the session runs short, stop at a green commit, write the exact next step in `docs/PROGRESS.md`,
> and mark the REPORT **PARTIAL**. The owner resumes with:
> `Resume: read docs/PROGRESS.md, then continue docs/prompts/11-checkout-orders.md from the first unfinished task.`
>
> **If backend `main` moves while you work**: finish the current task, re-pin at the next
> checkpoint, re-run e2e:real and record the new pin. Never run e2e:real while the API restarts.

You are the storefront's lead engineer, its senior product designer and its UX lead in one.
Checkout is where a shopper hands over an address and a promise to pay. It must be short, honest
about money, impossible to submit twice, kind when it cannot take the order, and work without
JavaScript. Online payment is not part of it: cash on delivery is the only method in this prompt.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Checkout from the cart** | `/cart` and the mini cart link to `/checkout` (`prefetch={false}`); "Ready to order? Talk to us" stays as the secondary way | e2e |
| **Details as a guest** (`/checkout`) | email and mobile (both required; the mobile prefills the address phone), "Sign in" offered (`/account/login?next=/checkout`), the delivery address with the lazy pincode lookup, billing the same unless changed, an optional order note; submit → `/checkout/{sessionId}` | e2e (fake, JS on and off) |
| **Details as a customer** | the address book, default first, or a new address added to the book; no contact fields | e2e (fake and local stack) |
| **Nothing to check out** | no cookies → 307 to `/cart` (proxy); an empty cart → `/cart`; blocking issues → `/cart` with D53's words | e2e |
| **A pincode we don't serve** | said at the pincode field with the assisted-order help; nothing else lost with JavaScript | e2e |
| **Review** (`/checkout/{id}`) | the pieces, money only from the session's breakdown (D53's rows), the ETA, the address with "Change", cash on delivery, Place order | e2e + axe |
| **Place order** | one order, however often it is pressed or submitted; then the confirmation | e2e: double click (JS on), double submit (JS off), fake and local stack |
| **The price changed** | "The total changed from ₹X to ₹Y"; with JavaScript the lines that differ are marked; "Place order at ₹Y" accepts and places; never placed silently | e2e (fake steer; local stack through the admin) |
| **We can't take it by cash** | over the COD limit, not offered at the pincode, or switched off: an assisted-order panel (WhatsApp with the pieces prefilled, phone) instead of Place order; words from facts | e2e (fake; local stack: above the cap, 751001) |
| **Gone while checking out** | stock or a coupon gone at place → `/cart` with D53's words and Fix my cart | e2e (fake) |
| **Confirmation** (`/checkout/{id}/placed?order=…`) | the number, the status in words, the total, "Pay ₹X in cash on delivery", what happens next; a customer gets a link to the order; the cart badge clears | e2e (guest and customer) |
| **Back to a placed checkout** | never Place order again: "Your order was placed" with the way to it | e2e |
| **Track an order** (`/track-order`) | number plus email or phone → status, timeline, ETA, pieces, total, city; a wrong number or contact gets one sentence; a 429 a calm one; nothing typed reaches a URL | e2e (JS on and off) |
| **The account's order** | its shipments (courier, AWB, status, events) and "Download invoice" once one is issued | e2e (fake; local stack through the admin) |
| **Signed in, access expired** | the checkout pages and handlers go through "Signing you in…", never call the API as a guest | e2e that deletes `cw_cus_at` |
| **Without JavaScript** | every step is a plain form (PRG through `/_cw/checkout/*`; tracking through a server action); nothing personal in a URL | e2e, JavaScript disabled |
| **Keyboard or screen reader** | one `h1`; labels; problems linked and focused; axe clean on every page and state | axe + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Checkout rules:

1. **Personal pages are never cached** (D50): `/checkout`, `/checkout/{id}`, the confirmation and
   `/track-order` render per request, `noindex`, `private, no-cache, no-store`; every link to them
   is `prefetch={false}`.
2. **The server never refreshes a session** (D6, D54).
3. **Only facts decide money and payment** (RULES §3.2, §4): money from the session's
   `breakdown`; methods from `session.methods[]`; the COD limit only from an error's
   `details.maxPaise`. Never read `payment.cod.*` settings (F7).
4. **Nothing personal in a URL, a log or storage**: the session id and the order number are the
   only identifiers in an address; email, phone and addresses travel in POST bodies only.
5. **Budgets** (decision 11).
6. **Explicit non-goals**: online payment (no Razorpay script, never `/checkout/verify` or
   `/abandon`), returns, cancel for shoppers, a public AWB page, a phone verification step.

### The lead's decisions (binding)

1. **Steps**: two pages and a confirmation, each with its own URL, every one usable without
   JavaScript (PRG through `/_cw/checkout/{action}` with a JSON answer for the island, the D55
   way: same-origin only, closed codes, `Set-Cookie` relayed, `X-Forwarded-For` forwarded).
   * `/checkout` (Details): the guest's contact; the delivery address (a customer picks from the
     book, default first, or adds one to it; a guest fills `addressCreateSchema` with the lazy
     pincode lookup); billing the same as delivery unless changed; an optional order note. Submit:
     init, then 303 to `/checkout/{sessionId}`.
   * `/checkout/{sessionId}` (Review and place): the pieces, money only from the session's
     breakdown (D53's rows), the ETA, the address with "Change", the payment method and Place
     order. A COMPLETED session never offers Place order again: it says the order was placed and
     links to the account's orders (customer) or the track form (guest).
   * An empty cart goes to `/cart`; blocking issues go to `/cart` with D53's words. Guests are
     welcome at `/checkout` (unlike `/account`).
   * Leave room for a "verify your phone" step between the two pages (A-026). Do not build it.
2. **Guests** check out without an account. "Sign in" is offered on Details, never required.
   After sign-in the shopper starts Details again with the merged cart (F2). A guest gives an
   email and a mobile number (both sent as contact; the mobile prefills the address phone). The
   backend accepts a guest order with neither (F11): **BC-31**.
3. **Payment**: render only methods that are `isAvailable` AND that this storefront supports: COD
   only. RAZORPAY is never rendered, even when advertised (F6). The place body is exactly
   `{ paymentProvider: 'COD' }` (F4: always name COD; never `scenario` or an amount; the order's
   note is the session's, F8). Online payment gets its own prompt.
4. **Price changes** (409 `PRICE_CHANGED` at place, or `priceChanged` on any render): "The total
   changed from ₹X to ₹Y" from `quotedTotalPaise` (or `previousTotalPaise`) and the live
   breakdown; with JavaScript the lines that differ from what the page showed are marked. "Place
   order at ₹Y" PATCHes `{}` (F9) and then places with a fresh key. `INSUFFICIENT_STOCK` or
   `COUPON_EXHAUSTED` at place goes back to `/cart` with D53's words.
5. **No supported method**: an assisted-order panel replaces Place order. Words from facts, never
   the API's text: `codAvailable` false → "not offered for this address" (with Change address);
   COD unavailable while `codAvailable` is true → "above the cash-on-delivery limit"; at place,
   `COD_LIMIT_EXCEEDED` and `COD_UNAVAILABLE` are authoritative, and the limit is shown only from
   `details.maxPaise`. `NOT_SERVICEABLE` at init is said at the pincode field with the same help.
   Actions: WhatsApp (`site.whatsapp_number`, a prefilled message with names and quantities) and
   phone (`site.contact_phone`). The bulk-order enquiry link is AFTER **BC-35**.
6. **Confirmation** at `/checkout/{sessionId}/placed?order={orderNumber}` (**BC-30**: the session
   has no `orderNumber`). Per request, noindex, private no-store, `prefetch={false}`,
   Referrer-Policy `strict-origin-when-cross-origin` or stricter.
   * Customer: `/me/orders/{n}` (owner-checked), with a link to `/account/orders/{n}`.
   * Guest: `GET /checkout/{sessionId}` must be COMPLETED with an `orderId` (owner-checked by
     `cw_cart`); then `POST /orders/track` with the session's own contact. Show the number, the
     status in words, the total, the item count, the ETA, the city and "Pay ₹X in cash on
     delivery". Anything else: a calm "we can't show this order here" with the track form.
   * Both: clear the `cw:cart` hint and the badge (the API converted the cart, F8) and say what
     happens next. Never promise a guest that registering later will link the order.
7. **Tracking** at `/track-order` (the seeded navigation links it, F13): number plus email or
   phone, sent to `POST /orders/track`; status, customer-visible timeline, ETA, item count, total,
   city. One sentence for a wrong number or contact; a calm one for a 429. Email and phone never
   reach a URL, a cookie, storage or a log. With JavaScript the browser calls
   `/api/v1/orders/track`; without it a server action renders the result (D61). No public AWB
   page: **BC-32**.
8. **The account's order page** (D57) gains its shipments (F12) and "Download invoice" when the
   documents list a `TAX_INVOICE`; the PDF streams through `GET /_cw/account/invoice`, private
   no-store, and meets the trap on a 401. Never link `/media/documents/*` (A-009). Cancel is AFTER
   BC-9; returns never.
9. **Idempotency** (D35 extended): one key per place attempt, reused verbatim with the same body
   for every retry of that attempt; a new key only after a definite failure. One place in flight
   per session: the button is disabled while one is in flight, and the place handler serialises
   places for the same session within the process (A-003). 409 `IDEMPOTENCY_IN_PROGRESS` shows
   "Still placing your order…" and retries the same key; a timeout retries the same key. Never a
   new key while the session may already have an order (F8, A-080), and never a payment step
   because of `requiresPayment`. Prove one order for a double click (JS on) and a double submit
   (JS off), on the fake API and on the local stack.
10. **The Checkout buttons go live** (`CHECKOUT_PAGE_LIVE`); "Talk to us" stays. The trap (D54)
    covers the checkout pages and the `/_cw/checkout` handlers.
11. **Budgets**: `/checkout` and `/checkout/{id}` JS ≤ `/` + 12 KB, HTML ≤ 60 KB gzip, LCP ≤ 2.5 s
    and CLS 0 at 390 (4× CPU, 150 ms RTT). The confirmation and `/track-order` JS ≤ `/` + 8 KB,
    HTML ≤ 40 KB. The product page stays ≤ 150 KB, no new code in the shell; the mini cart gains a
    link, not code.
12. **Test data** (D49): e2e:real registers its own customer, picks an in-stock product at run time
    (qty 1, under the cap), delivers to 560001, places COD, finds the order in `/account/orders`,
    then cancels it with `POST /me/orders/{n}/cancel`; it reaches the assisted panel twice without
    placing (a cart above the cap; delivery to 751001). Each run leaves that customer (BC-29) and
    one CANCELLED order and uses stock that cancel does not return (A-039): print the numbers and
    units. Guests are tested fully on the fake API; one real guest order is placed in the proofs
    only. Server calls to limited routes share the storefront's IP until BC-5 (Prompt 12).

**What the verified facts (§4) decide inside these decisions:**

* **Details always calls init**, never PATCH: init reuses the cart's ACTIVE session (same id), and
  only init checks serviceability (PATCH resolves a new address without it, F9). PATCH is used
  once: `{}` to accept a new price. **BC-33** asks PATCH to check serviceability.
* **The note** is sent with init: the order copies the session's note and place ignores its own
  `customerNote` (F8). **BC-36**.
* **Keys never cross sessions**: the stored request hash covers the body and the query, not the
  path (F10), so a key reused on another session would replay the first session's answer.
* **Guests are owned by `cw_cart`** (F2): the confirmation reads the guest's session with that
  cookie; the cart is converted but the cookie stays (F8).
* **Shipments and documents** are read as the API sends them (F12), not as the shared types
  declare them: **BC-34**.
* **Phone numbers** are sent as ten digits (F11: tracking compares strings exactly).

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §4, §8, §11–§14; D49) and "The three standards" in
   `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §8 (cart, checkout), §9 (account); `docs/design/DESIGN_LANGUAGE.md`
   §5.12 (forms), §5.15 (live region), §8 (empty states); `docs/DECISIONS.md` D35, D49–D57.
3. Contracts: `CheckoutSessionDto`, `CheckoutPaymentMethodDto`, `PlaceOrderResultDto`,
   `OrderTrackingDto`, `OrderDto` (`types/order.ts`); `checkoutInitSchema`, `checkoutPatchSchema`,
   `placeOrderSchema`, `orderTrackSchema` (`schemas/order.ts`); `addressCreateSchema`,
   `indianPhoneSchema` (`schemas/cart.ts`); `PriceBreakdown` (`types/pricing.ts`); the backend's
   `docs/AUDIT.md` A-003, A-009, A-026, A-028, A-030, A-037, A-039, A-080.
4. The code you extend: `src/lib/api/personal.ts`, `src/lib/account/{forms,session,page}.ts`,
   `src/components/account/{action-form,address-form,states}.tsx`, `src/lib/cart/{model,words}.ts`,
   `src/components/cart/{cart-view,mini-cart}.tsx`, `src/proxy.ts`, `e2e/fake-api/*`,
   `deploy/scripts/verify-production.sh`.

## 4. Decided facts (verified in backend `41c3394`)

| # | Fact | Source |
| --- | --- | --- |
| F1 | **Routes**: `POST /checkout/init` (`checkout` limiter), `GET` and `PATCH /checkout/{id}`, `POST /checkout/{id}/place` (`checkout-place` limiter, idempotency scope `checkout-place`), `POST /checkout/verify`, `POST /checkout/{id}/abandon`, all behind `guestGuard` = optional customer + CSRF when a customer cookie is sent; `POST /orders/track` public (`order-track` limiter). init and place answer 201 (`created`) | `order.routes.ts:64, 561-641`; `order.controller.ts:70-106`; `response.ts:16` |
| F2 | **Ownership**: a customer owns sessions by `customerId`, a guest by the `cw_cart` session id; a miss and a mismatch answer the same 404 "Checkout session not found". A guest who signs in mid-checkout gets 404 for the old session | `checkout.service.ts:743-754` |
| F3 | **init**: 422 `CART_EMPTY`; 422 `CART_NOT_CHECKOUT_READY` (`details.issues`, never autoFix); then the addresses (401 `AUTH_REQUIRED` for a saved id as a guest, 404 for an id not in the book, 422 `ADDRESS_REQUIRED`); then 422 `NOT_SERVICEABLE` (`details.pincode`). It sets the cart's pincode from the delivery address, reuses the cart's ACTIVE session (`findActiveForCart`, updated in place) and sets `expiresAt` = now + `CHECKOUT_HOLD_MINUTES` (20). Nothing enforces `expiresAt` (A-028); a session holds no stock | `checkout.service.ts:142-211, 778-822`; `env.ts:281` |
| F4 | **Bodies**: init and patch are `.strict()`; `contact {email?, phone?}` is optional; addresses are `addressCreateSchema` (fullName, an Indian mobile, line1, city, state, stateCode, pincode required). `placeOrderSchema` is `.strict()`: `paymentProvider` defaults to `RAZORPAY`; it also takes `paymentMethodHint`, `customerNote`, `scenario` (test-only); an amount is a 422 | `schemas/order.ts:34-96` |
| F5 | **`CheckoutSessionDto`**: `id, step, cartId, orderId, contactEmail, contactPhone, shippingAddress, billingAddress, sameAsShipping, breakdown` (re-quoted on every GET), `quotedTotalPaise, quoteHash, priceChanged, methods, issues, isCheckoutReady, etaMinDays, etaMaxDays, codAvailable, expiresAt, status, version`; no `orderNumber`, no note. A GET after place still answers (the converted cart is still read), with `status` COMPLETED, `step` COMPLETE and the `orderId` | `types/order.ts:187-213`; `checkout.service.ts:214-229, 950-956`; `cart.service.ts:310-314` |
| F6 | **Methods**: always RAZORPAY ("Online payment is not available yet" when off) and COD, whose reason is one of "Cash on delivery is switched off", "Not offered at this pincode", "This order is too large for cash on delivery". RAZORPAY's `isAvailable` is `onlinePaymentsEnabled`: true with the mock driver outside production (the local stack), false in production until Razorpay is enabled. `codAvailable` = the pincode's COD flag AND the COD switch (not the cap) | `checkout.service.ts:869-895, 928`; `env.ts:700-713` |
| F7 | **The COD cap and switch are env only**: `COD_MAX_ORDER_PAISE` (5,000,000) and `COD_ENABLED`; the admin's `payment.cod.enabled` and `payment.cod.max_order_paise` are saved and never read by checkout (A-037); `payment.cod.enabled` is a public setting: never use it | `env.ts:290-291`; `checkout.service.ts:825-867`; `paymentAdmin.service.ts:46-47, 317` |
| F8 | **place**: a session with an order returns `toPlaceResult` (provider RAZORPAY, `providerOrderId` null, `requiresPayment` = not CAPTURED: true for COD, A-080). Otherwise 422 `CART_NOT_CHECKOUT_READY`; 409 `PRICE_CHANGED` (`details previousTotalPaise, currentTotalPaise, breakdown`); 422 `ONLINE_PAYMENT_UNAVAILABLE`; 422 `COD_UNAVAILABLE`; 422 `COD_LIMIT_EXCEEDED` (`details maxPaise, amountPaise`); 422 `ADDRESS_REQUIRED`; 409 `INSUFFICIENT_STOCK`; 409 `COUPON_EXHAUSTED`. COD confirms at once (CONFIRMED, payment PENDING, `requiresPayment` false), completes the session and converts the cart (status CONVERTED; the `cw_cart` cookie is untouched). The order's note is the session's (place's `customerNote` is ignored) | `checkout.service.ts:309-421, 539-574, 624, 669-680, 935-956, 1071`; `inventory.service.ts:276`; `coupon.redemption.service.ts:64` |
| F9 | **PATCH** with any valid body, `{}` included, re-quotes and stores a new `quoteHash` (so `priceChanged` turns false); after the order exists it answers 409 `CHECKOUT_ALREADY_PLACED`. A new address in a PATCH is not checked for serviceability | `checkout.service.ts:231-296, 915-920` |
| F10 | **Idempotency**: the key is optional (no key, no protection); 8–200 characters (else 422); the ledger row is per scope and key and compares the principal; the same key with the same body and query replays the stored status and body with `Idempotent-Replay: true`; a different body or principal is 409 `IDEMPOTENCY_KEY_REUSED`; a twin still running after about 2 s is 409 `IDEMPOTENCY_IN_PROGRESS`; any 4xx or 5xx deletes the key; TTL 24 h. The hash covers body and query, not the path. Two truly simultaneous requests can both run (A-003) | `middleware/idempotency.ts:14-168` |
| F11 | **Guest contact**: a guest order copies the session's contact into `guestEmail` and `guestPhone`; `/orders/track` matches those (email case-insensitive, phone exactly) or a customer's account email or phone; a wrong contact and an unknown number answer the same 404 "We could not find an order with those details". Phones pass `phoneSchema` (spaces, brackets, dashes and a leading `+` removed) and must then be ten digits | `checkout.service.ts:1041-1046`; `order.service.ts:248-296`; `schemas/auth.ts:44-48`; `schemas/cart.ts:23-26` |
| F12 | **Account routes**: `GET /me/orders/{n}/shipments` answers `{shipmentNumber, status, courierName, awbNumber, estimatedDeliveryAt, shippedAt, deliveredAt, items[{qty, sku, productName, variantName}], timeline[{status, description, location, occurredAt}]}` (not the shared `ShipmentTrackingDto`); `GET /me/orders/{n}/documents` answers `{id, type, documentNumber, totalPaise, taxPaise, sizeBytes, checksum, issuedAt}` (not `OrderDocumentDto`; no URL); `GET /me/orders/{n}/invoice` streams the TAX_INVOICE (`Content-Type` from the document, `Content-Disposition: inline; filename="<number, / as ->.pdf"`) or 404 "No invoice has been issued yet". `POST /me/orders/{n}/cancel {reason = CUSTOMER_REQUEST, note?}` cancels PENDING_PAYMENT, CONFIRMED or PROCESSING (a hard-coded list, A-037); `OrderDto` has no `cancellable` (BC-9) | `shipment.service.ts:159-182`; `fulfilment.controller.ts:400-409`; `document.controller.ts:13-50, 97-134`; `order.service.ts:308-330`; `schemas/order.ts:150-155` |
| F13 | **Tracking**: the seeded navigation links "Track Order" to `/track-order` (a 404 today). `GET /track/shipments/{awb}` is public with no named limiter and returns the courier, ETA, delivery date and the customer-visible timeline with locations (no item names); nothing links to it | `prisma/seed/data/navigation.ts:62`; `fulfilment.routes.ts:819-823`; `shipment.service.ts:185-200` |
| F14 | **Local data**: 560001 offers COD, 751001 does not; `/version` payment `mock`; local limits relaxed (auth 100, global 600 per minute; admin repo `local-stack/stack.ps1:98, 121-122, 134`). Cancelling a confirmed order never returns its stock (A-039) | `prisma/seed/17-shipping.ts:92-96, 219-223`; AUDIT A-039 |

## 5. Routes

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/checkout` | `src/app/[device]/checkout/page.tsx` | per request; no cart or customer cookie → 307 `/cart` (proxy); empty cart → `/cart`; the trap |
| `/checkout/{sessionId}` | `…/checkout/[sessionId]/page.tsx` | review and place; COMPLETED → "Your order was placed"; unknown → "This checkout has ended" |
| `/checkout/{sessionId}/placed?order=` | `…/checkout/[sessionId]/placed/page.tsx` | the confirmation |
| `/track-order` | `src/app/[device]/track-order/page.tsx` | the form and its result (server action without JavaScript) |
| `POST /_cw/checkout/{action}` | `src/app/%5Fcw/checkout/[action]/route.ts` | `details`, `place`, `accept`: same-origin only; 303 with closed codes, or JSON for the island |
| `GET /_cw/account/invoice?order=` | `src/app/%5Fcw/account/[action]/route.ts` | the invoice PDF, private no-store |
| `/account/orders/{n}` | existing | + shipments and "Download invoice" |

---

## Part A — The checkout calls, words, handlers and the fake API

Commit after each task once its gates pass; every commit typechecks.

### A1. The personal client reaches checkout and tracking

`isPersonalEndpoint` admits `/checkout/*` and `/orders/track` (anonymous, `X-Forwarded-For`
forwarded); a raw read streams the invoice. `src/lib/data/checkout.ts` reads the session, the
customer's order and the guest's tracking, each "ok", "missing" or "failed".

### A2. Checkout words and choices (pure, unit-tested)

The payment choice from a session (COD, or the panel with its reason, decision 5); the price
change words; the problem codes and their words; contact normalisation (ten-digit mobiles); the
WhatsApp message; D53's money rows from a breakdown (shared with `/cart`).

### A3. The handlers and the place lock

`/_cw/checkout/{details,place,accept}` (decisions 1, 3, 4, 9): same-origin, the trap, closed codes,
JSON for the island. `place` and `accept` serialise per session within the process, retry the same
key on `IDEMPOTENCY_IN_PROGRESS` and timeouts, and never make a key. `GET /_cw/account/invoice`.

### A4. Fake API (contract-faithful)

Sessions (init, get, patch, place) with F2's ownership; F10's idempotency (replay, in progress,
reused); the two methods and COD's three reasons; the cap with `COD_LIMIT_EXCEEDED` details;
`NOT_SERVICEABLE`, `CART_EMPTY`, `CART_NOT_CHECKOUT_READY`, `PRICE_CHANGED` (a test changes a
price), `INSUFFICIENT_STOCK`, `COUPON_EXHAUSTED`, `CHECKOUT_ALREADY_PLACED`; the cart converted after
place; `/orders/track` (404 for any mismatch); shipments; documents and a PDF invoice; a slow place
for the double-submit tests; every 401/403/404/409/422/429 the pages handle.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 11
Part A complete".

---

## Part B — The pages

### B1. Details (`/checkout`)

Guest and customer forms (decisions 1, 2), §5.12 forms, the pincode lookup, billing the same
unless changed (a pure-CSS disclosure that works without JavaScript), the order note.

### B2. Review and place (`/checkout/{id}`)

The pieces (names and images from the cart, money from the session), D53's rows, the ETA, the
address with Change, COD or the assisted panel, Place order (a key per render), the price change
(decision 4), "Still placing your order…", the placed state.

### B3. The confirmation

Decision 6 for customers and guests; the cart badge cleared.

### B4. Tracking (`/track-order`)

Decision 7: the island calls the API from the browser; the server action renders the result
without JavaScript; one sentence for a miss.

### B5. The account's order

Shipments and "Download invoice" (decision 8); the order-detail baselines may be re-recorded once.

### B6. Checkout live; the trap

`CHECKOUT_PAGE_LIVE`; the proxy's 307 for a visitor without cookies; the trap on every checkout
page and handler.

### B7. Admin → Backend → Storefront proofs (admin UI only, timed, restored, D49)

| Change (admin UI) | What the storefront must show |
| --- | --- |
| A product's price while a customer is on the review | Place order shows old → new; accept and place; the price put back |
| The order CONFIRMED → PROCESSING | `/track-order` and `/account/orders/{n}` show it; then the admin's "Cancel order" dialog (never the status, A-030) |
| Issue the invoice | "Download invoice" appears and the PDF opens (an issued invoice cannot be withdrawn: list it) |
| A guest COD order placed through the storefront | `/track-order` finds it; then cancelled in the admin |

List every order placed. Anything the admin cannot do is an AG-n.

### B8. Visual review (image budget: at most 8 views)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/11/` (Details as guest and as customer, review, price changed, the assisted
panel, the confirmation as guest and as customer, the track form, a track result), contact
sheets, notes in `NOTES.md`.

### B9. Performance

Decision 11's budgets on the production build; LCP and CLS of `/checkout` and `/checkout/{id}` at
390×844 (4× CPU, 150 ms RTT) on the real stack; the product page guard unchanged.

### B10. Tests

* Unit: A1–A3.
* e2e on the fake API: every §1 row, JavaScript disabled, axe on every page and state, keyboard
  walks of every form, the double click and the double submit, the trap, budgets.
* e2e on the real stack: decision 12.
* `npm run e2e:dev`: the checkout pages and `/track-order`, no console errors.
* Visual baselines at 1440 and 390: Details, review, confirmation. Existing baselines unchanged
  (except the order detail, once).

### B11. Production check

`verify-production.sh`: `/checkout` without cookies never answers public (a 307 to `/cart`, or 200
noindex private no-store); `/track-order` answers 200, noindex, never public.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| One order per attempt | double click and double submit e2e, fake and local stack |
| Money from the API only | unit tests of the rows; e2e reading the session's total |
| Admin → storefront | the B7 table with times, restored, every order listed |
| Budgets | decision 11 |
| Accessibility | axe clean on every page and state; keyboard walks |
| Production | `verify-production.sh` (B11) |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 11 (checkout and orders)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → rendering → API calls per render
D. Placing: keys, the lock, retries, what a double click and a double submit produced
E. Payment and the panel: what decides COD, the words, the limit
F. Admin → Backend → Storefront proof: each B7 row → UI → result → time → restored (Y/N)
G. Performance: JS per route, the product page guard, HTML gzip, LCP / CLS
H. Accessibility: axe per page and state; keyboard walkthroughs
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend and admin gaps (BC-30 onwards, AG-n); orders placed; leftover test accounts
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
