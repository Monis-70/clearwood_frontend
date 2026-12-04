# PROMPT 11 — Checkout and orders (DRAFT)

> **Status: DRAFT — do not run.** Written at the end of Prompt 10 (2026-12-04) from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 11 and what Prompt 10 established. The lead
> finalises it: verify every backend fact below in the backend's `main` (file:line), take the open
> decisions, then mark it READY in [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 10 complete and pushed (`bf386dd`, `docs/PROGRESS.md`); the local stack
> up (RULES §9) including the admin UI; backend gaps BC-26 to BC-29 and AG-1 still open unless the
> backend says otherwise (D54–D57).

## 1. Scope (plan row 11)

Checkout in steps; payment methods only from the session's `methods[]`; an idempotent place with
a strict body; a 409 `PRICE_CHANGED` goes to a review that says what changed; over the COD cap an
assisted-order panel (WhatsApp, phone, bulk-order enquiry) instead of a dead end; the confirmation;
order tracking (`/orders/track`, `/track/shipments/{awb}`). Razorpay only if a session ever
advertises it. The Checkout button on `/cart` goes live (`CHECKOUT_PAGE_LIVE`, D53).

## 2. What Prompt 10 hands over

* **The customer session** (D54): `resolveCustomer` / `accountState` for pages rendered on the
  server; `browserRequest` calls `ensureSession()` before every non-public call (one refresh at a
  time across tabs; only a 401 ends a session), so checkout's browser calls need nothing more.
* **Forms** (D55): PRG handlers under `/_cw/*` (same-origin only, closed codes) with a JSON answer
  for the island (`ActionForm`, `postForm`); the personal client forwards `cw_cart`, `cw_cus_at`
  and `cw_cus_csrf`, echoes the CSRF token and sends an `Idempotency-Key` where a route takes one.
* **Addresses** (D57): the address book (`/me/addresses`); `addressBody()` builds an
  `addressCreateSchema` payload (checkout's inline guest address is the same schema); the pincode
  lookup island (`PincodeLookup`).
* **Orders** (D57): `/account/orders` (paged) and `/account/orders/{number}` (`orderPath`, the GST
  rule, `ORDER_STATUS_WORDS`): the confirmation can link a customer there.
* **The cart** (D51, D53): `If-Match` on every cart write; "Ready to order? Talk to us" (WhatsApp
  and phone from settings) is the starting point for the assisted-order panel.

## 3. Backend facts to verify (from the pinned `contracts/route-inventory.json`; re-check)

| Route | Auth, limits | To verify |
| --- | --- | --- |
| `POST /checkout/init` | optional customer, CSRF, `checkout` limiter (`order.routes.ts:561`) | `checkoutInitSchema` is `.strict()`: contact, a saved address id or an inline address, billing or `sameAsShipping`, notes |
| `GET` / `PATCH /checkout/{sessionId}` | optional customer; PATCH with CSRF (`:569`, `:576`) | `CheckoutSessionDto`: `step`, the live `breakdown`, `quotedTotalPaise`, `quoteHash`, `priceChanged`, `methods[]` (`provider`, `label`, `isAvailable`, `unavailableReason`), `issues`, `isCheckoutReady`, `codAvailable`, ETA, `expiresAt`, `version` |
| `POST /checkout/{sessionId}/place` | optional customer, CSRF, `Idempotency-Key`, `checkout-place` limiter (`:583`) | `placeOrderSchema` is `.strict()` (an amount is a 422); 409 `PRICE_CHANGED` with the new quote (`checkout.service.ts:340`); 422 `CART_NOT_CHECKOUT_READY`, `COD_LIMIT_EXCEEDED` (`order.routes.ts:173`); `PlaceOrderResultDto.requiresPayment` (COD confirms at once) |
| `POST /checkout/verify` | optional customer, CSRF, `checkout-verify` limiter (`:592`) | the Razorpay ids and signature (`verifyPaymentSchema`) |
| `POST /checkout/{sessionId}/abandon` | optional customer, CSRF (`:600`) | when the storefront should call it |
| `POST /orders/track` | public, `order-track` limiter (`:636`) | `orderTrackSchema` is `.strict()` (number plus the email or phone on the order); `OrderTrackingDto` shows the city only |
| `GET /track/shipments/{awb}` | public (`fulfilment.routes.ts:814`) | the answer's shape |
| `/me/orders/{n}/cancel`, `/shipments`, `/documents`, `/invoice`, `/returnable`, `/returns` | customer | which of these belong to 11 (decision 8) |

Also verify:
* **The COD cap.** Checkout enforces `env.COD_MAX_ORDER_PAISE` (₹50,000 by default,
  `env.ts:291`; `checkout.service.ts:845`). The admin also has a setting
  `payment.cod.max_order_paise` (`paymentAdmin.service.ts:47, 289`): which one wins? If the
  setting is ignored, that is a backend gap.
* How `methods[]` reports COD over the cap.
* `/version`'s `payment` and `shipping` drivers locally, and the mock driver's `scenario` values.
* The guest rules (is a contact required?), session expiry, and whether place uses `quoteHash`
  or `version`.
* What placing does to the cart, and the rate-limit numbers.

## 4. Open decisions for the lead

1. Steps: one page with sections, or a URL per step (contact and address → delivery → payment →
   review)? Does every step work without JavaScript (PRG as in Prompt 10)?
2. Guests: checkout without an account, with sign-in offered but not required? What a sign-in
   mid-checkout does to the session (the merge, D55).
3. Payment: render only `methods[]` with `isAvailable`. What does e2e:real place locally (COD,
   the mock driver)?
4. `PRICE_CHANGED`: a review that says what changed (lines, delivery, total), from the API's new
   quote, and asks again.
5. Over the COD cap: the assisted-order panel's words and actions (WhatsApp, phone, the bulk-order
   enquiry form), and what triggers it (`COD_LIMIT_EXCEEDED`, `unavailableReason`).
6. The confirmation: its URL, what a guest sees (no account), `noindex` and `no-store`, and a link
   to `/account/orders/{n}` for a customer.
7. Tracking: `/track-order` (a 404 today; `verify-production` warns) with the form for
   `/orders/track`, and a shipment page by AWB.
8. The account's next steps now possible (cancel, invoice, returns): in 11 or in 12?
9. Idempotency: one key per place attempt (D35), double clicks, retries after a timeout.
10. Budgets: checkout JS (`/` + 12 KB, as `/cart`?), HTML ≤ 60 KB, LCP and CLS as in Prompt 10.
11. Test data: e2e:real places real local orders through the API only (D49); orders cannot be
    deleted, so decide what a test does with them (cancel them?) and list them.

## 5. Tests the plan asks for

* e2e against the local stack: a guest and a customer place an order; a price changed in the admin
  during checkout (admin UI only, D49) reaches the review; the COD-cap panel; the confirmation;
  tracking.
* The fake API: sessions, an idempotent place (a strict body: 422), verify, `PRICE_CHANGED`,
  unavailable methods, expiry, and every 4xx the pages handle.
* Unit: the step logic, the strict body builders, money only from the API's breakdown.
* JavaScript off as decided in §4.1; axe on every page; keyboard walks; budgets as in §4.10.
