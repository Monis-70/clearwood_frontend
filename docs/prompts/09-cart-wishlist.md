# PROMPT 09 — Cart and wishlist

> **Status: READY. Run it after Prompt 08** (finalised by the lead on 2026-12-03 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 row 09 and the lead's 10 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified on 2026-12-03)**: Prompt 08 is complete (`7041d4f`) and its fix-ups
> are committed on top (`91478ce` BC-21 thumbnails, `58524b5` BC-22 re-proved through the admin
> UI, `8f8d9a3` D49 + gate G-H). `npm run verify` green. Backend `main` is `fc67b3e` (BC-21 and
> BC-22 fixed; no shared contract changed, `npm run contracts:check` passes against the
> `7a87ffb` pin). The local stack must be up (RULES §9), **including the admin UI** at
> `http://localhost:3000` for B9.
>
> **Two parts, one hard checkpoint.** Part A (data, the personal server client, actions, the fake
> API) must be complete, green and committed before Part B (the UI) starts. If the session runs
> short, stop at a green commit, write the exact next step in `docs/PROGRESS.md`, and mark the
> REPORT **PARTIAL**. The owner resumes with:
> `Resume: read docs/PROGRESS.md, then continue docs/prompts/09-cart-wishlist.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. The
cart is where a shopper decides to trust ClearWood with a large purchase. Every number on it is the
backend's, every problem is said plainly with a way to fix it, nothing is lost when two tabs
disagree, and it all still works when JavaScript does not.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Add to cart** (product page) | one Idempotency-Key per click; a double click adds once; the mini cart opens with the lines and the API's subtotal | e2e (double click → one line, quantity 1; the fake API's call log) |
| **Header badges** | after hydration, the cart badge shows `quantityTotal` from `GET /cart/summary` (and the wishlist badge its item count) — only when this browser has a cart or wishlist hint; a fresh visitor makes no call; without JavaScript the links show without counts; nothing shifts | e2e (counts, the call counter, no-JS, CLS) |
| **Mini cart from the header** | the header's cart link opens the mini cart (lines, quantities, remove, the API's subtotal, price changes, "View cart"); a modified click and no JavaScript open `/cart` | e2e + axe with the drawer open |
| **`/cart`** | server-rendered per request: the lines (image, name, options, made-to-order note, unit price, quantity, line total from the API), the API's issues in our words with "Fix my cart" (`autoFix`), price changes, the coupon form, the pincode check, saved for later, and a summary taken only from `breakdown`; `noindex`; `Cache-Control` not public | e2e on both stacks |
| **Without JavaScript** | `/cart` reads fully; quantity, remove, save for later, move to wishlist, coupon apply/remove, pincode and "Fix my cart" are plain `<form method="post">` to `/_cw/cart/*`, which answers 303 back to `/cart` with a visible result message | e2e, JS disabled, from the first commit of Part B |
| **Two tabs** | a 409 `CART_CONFLICT` refetches the cart and says what changed in the polite live region; the page then shows the cart as it is | e2e (fake API conflict) |
| **Issues** | out of stock, not enough stock, minimum/maximum quantity, unavailable, not deliverable, minimum order value and an invalid coupon each have plain words and, where the API can fix them, "Fix my cart"; the API's own messages (they carry stock numbers) are never shown | unit + e2e |
| **Coupon** | applied → the discount is the breakdown's; rejected → our words for the rejection code; removed → gone | e2e (valid, unknown, expired) |
| **Pincode** | serviceable → city, ETA days and COD as returned; not serviceable → said plainly, and the lines' `NOT_SERVICEABLE` issues show | e2e |
| **Saved for later / move to wishlist** | a line moves to "Saved for later" (no price shown: the API prices only cart lines) and back; "Move to wishlist" moves it to the wishlist | e2e |
| **Hearts** | on cards and on the product page, for guests (the API supports guest wishlists): save and unsave, `aria-pressed`, announced; hidden without JavaScript; no layout shift | e2e + axe |
| **`/wishlist`** | server-rendered per request: the saved pieces as cards with "Move to cart" and "Remove", a price-drop note when the API reports one, "Share" (a link, copied) and "Stop sharing"; empty state; `noindex` | e2e (with and without JavaScript) |
| **Shared wishlist** | `/wishlist/shared/{token}`: the list's name and pieces, read-only, `noindex`; a revoked token is the 404 | e2e |
| **Recently viewed** | the last 12 product pages viewed in this browser (localStorage), a rail below the product page's other rails, drawn only when it has data, never reserving space before | e2e (CLS 0) |
| **Promotions** | the admin's `CART_PROMO` banners under the cart (BC-3 has landed) | e2e (fake) + real stack |
| **Keyboard or screen reader** | one `h1`; every action reachable and labelled; steppers announce the quantity; axe clean (cart, cart with issues, empty cart, wishlist, shared wishlist, the mini cart) | axe + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Cart rules:

1. **Personal data is never cached on the server.** `/cart`, `/wishlist` and the shared view render
   per request (no `'use cache'`, no ISR, no shared tags), always `noindex`; every link to them is
   `prefetch={false}`.
2. **The money is the API's.** The summary shows `breakdown` fields only (paise → rupees at the UI
   edge with the shared formatter); the storefront never adds, multiplies or subtracts money.
3. **Never invent API, fields or identity** (RULES §3.2). The guest cart is the API's `cw_cart`
   cookie and nothing else; no field the API does not declare is sent.
4. **Budgets**: the product page stays ≤ 150 KB (the guard, not raised); `/cart` JS ≤ `/` + 12 KB
   gzip; `/cart` HTML ≤ 60 KB gzip; LCP ≤ 2.5 s and CLS 0 at 390 (4× CPU, 150 ms RTT) for `/cart`
   with 3 lines. No other page grows (the shell's new code is lazy).
5. **Explicit non-goals**: checkout (Prompt 11: the summary offers the shop's phone and WhatsApp
   instead of a dead "Checkout" button), sign-in and the guest → customer merge (Prompt 10),
   multiple named wishlists (the API allows them; the UI shows the lists the API returns, it does
   not create new ones), cart notes, reordering lines.

### The lead's decisions (binding)

1. Personal data is never cached on the server: `/cart` and `/wishlist` render per request (no
   `'use cache'`, no ISR, no shared tags), always noindex; every link to them is
   `prefetch={false}`.
2. Cart identity is exactly what the backend does (verify). Never invent a header, a localStorage
   cart id or a second cookie. Cookies stay first-party through the storefront's `/api/v1` rewrite.
3. Money: the summary comes ONLY from the API's breakdown (paise → rupees at the UI edge with the
   shared money utils). Never add up line totals on the client or the server.
4. Concurrency: every cart mutation sends `version`; a 409 refetches the cart and says what
   changed in a polite live region. Add to cart sends one Idempotency-Key per click (as Prompt
   06). Double clicks never add twice (prove it).
5. Budget: the PDP cap stays 150 KB and is NOT raised (now ~0.5 KB of room). Hearts, add-to-cart
   wiring, the mini cart's data and header badges are server HTML plus wiring loaded after
   hydration (the search-trigger pattern). Badge counts come from `/cart/summary` after hydration
   and never block render; without JavaScript the header shows the links without counts. If it
   cannot fit, STOP and report the numbers with options. Do not raise the cap yourself.
6. Without JavaScript: `/cart` reads fully. Change quantity, remove, apply/remove coupon work as
   plain `<form method="post">` to storefront route handlers that call the API and answer 303
   back to `/cart` (PRG, with a visible result message). Anything else that truly needs
   JavaScript says so in place.
7. Wishlist: if the backend supports guest wishlists, hearts work for guests; if it needs a
   customer, hearts and `/wishlist` show a clear "Sign in to save" (auth arrives in Prompt 10;
   link to the planned sign-in route, no fake login). The shared wishlist view (public token,
   read-only, noindex) is built either way if the backend has it; share and revoke only where the
   backend allows.
8. Recently viewed: this browser only (localStorage, max 12, its own module, never in the shell's
   modules), shown below the fold where PAGE_BLUEPRINTS places it, reserving no space before it
   has data.
9. `CART_PROMO` banners only if BC-3 has landed; otherwise record the gap, build nothing.
10. Guest-to-customer cart merge is Prompt 10. Do not build it now; note what the backend does for
    it.

**What the verified facts (§4) decide inside these decisions:**

* **Decision 4, `version`**: the API exposes `CartDto.version` but **never changes it** and **no
  cart write accepts it** (facts 4–5): a `version` in a body is silently stripped. Sending it
  would be an invented field (RULES §3.2 wins over a prompt). So: no write sends `version`; the
  409 `CART_CONFLICT` the API does produce (two writes racing on one line) is handled exactly as
  decided (refetch, say what changed). Backend gap **BC-24** asks for a real compare-and-set on
  `version`. *(BC-24 was fixed in backend `bf82c0b`; since Prompt 10 fix-up 0.2 every cart write
  except "Fix my cart" names the rendered version as `If-Match`, D51.)*
* **Decision 7**: the API supports **guest** wishlists (fact 16): hearts work for guests, no
  "Sign in to save".
* **Decision 9**: **BC-3 has landed** for banners (fact 19): `CART_PROMO` banners are built.
* **Decision 1 reopens D2/D3** for these pages: they render on the server with the shopper's own
  API cookies, through one personal client that is never cached (A1, a new DECISIONS entry).

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §4, §8, §11–§14; D49: no direct database writes) and "The
   three standards" in `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §7 (cart), §1 (header), §5 (PDP: the heart, recently viewed);
   `docs/design/DESIGN_LANGUAGE.md` §4 (add to cart, heart motion), §5.3 (badges), §5.10
   (made-to-order), §5.12 (stepper), §5.14 (drawer), §5.15 (live region), §8 (empty cart and
   wishlist); `docs/DECISIONS.md` D3, D11, D25–D37, D45–D49.
3. Contracts: `CartDto`, `CartLineDto`, `CartIssueDto`, `PriceChangeDto`, `CartCouponDto`,
   `CartDeliveryDto`, `CartSummaryDto`, `CartValidationDto`, `WishlistDto`, `WishlistItemDto`,
   `SharedWishlistDto` (`types/cart.ts`), `PriceBreakdown` (`types/pricing.ts`), the cart schemas
   (`schemas/cart.ts`), `CART_ITEM_STATES`, `CART_ISSUE_SEVERITIES`, `COUPON_REJECTION_CODES`
   (`enums.ts`); `src/lib/api/endpoints.ts` (`cartRoutes`, `wishlistRoutes`).
4. The code you extend: `src/components/product/detail/{mini-cart,buy-box}.tsx`,
   `src/components/shell/{header,header-behaviour,search-trigger}.tsx`,
   `src/components/product/product-card.tsx`, `src/lib/api/{browser,server}.ts`,
   `src/lib/preferences.ts`, `src/proxy.ts`, `e2e/fake-api/*`, `scripts/gates/g-d-server-purity.mjs`.

## 4. Decided facts (verified in backend `fc67b3e` and against the running local API)

| # | Fact | Source |
| --- | --- | --- |
| 1 | Routes and guards: `GET /cart` and `GET /cart/summary` are `optionalAuth`; every cart and wishlist write is `guestGuard` = `optionalAuth('CUSTOMER')` + `csrfProtection('CUSTOMER')`; `POST /cart/items` adds `authRateLimit('cart-write')` + `idempotency('cart-add-item')`; `POST /cart/coupon` adds `authRateLimit('cart-coupon')`; `POST /cart/merge` needs a customer | `cart.routes.ts:66-67, 372-457` |
| 2 | **Guest identity**: one cookie, `cw_cart` (`CART_COOKIE_NAME`), value `<128-bit random id>.<expiresAtMs>.<HMAC-SHA256>`, httpOnly, `SameSite=Lax`, `Secure` in production, `Path=/`, 30 days (`CART_GUEST_TTL_DAYS`), refreshed on every write; a tampered or expired cookie is "no cart". A signed-in customer always wins over the cookie. Through the storefront's `/api/v1` rewrite it arrives host-only (no `Domain`): `Set-Cookie: cw_cart=…; Path=/; Expires=…; HttpOnly; SameSite=Lax` (checked on `:3001`) | `cartIdentity.ts:41-49, 58-80, 86-120`; `env.ts:242-245` |
| 3 | **Reads never mint**: `GET /cart` without a cookie answers an empty cart (`id: "anonymous"`) and sets no cookie; writes mint and persist the cookie | `cart.controller.ts:51-64` |
| 4 | **`version`**: `CartDto.version` is read from the row, but nothing increments it (`updateVersioned` has no caller): it stays 0 through every write (checked) | `cart.service.ts:472`; `cart.repository.ts:52-63` |
| 5 | **No cart write accepts `version`**: the schemas have none, and `validate` parses with zod's default strip, so a stray `version` is dropped (checked: `PATCH` with `version: 999` → 200) | `schemas/cart.ts:36-93`; `validate.ts:19-35` |
| 6 | **409 `CART_CONFLICT`**: a quantity change is a compare-and-set on the quantity read; two writes racing on one line → the loser gets 409 "This item changed in another tab — reload", `details.lineId` (checked: 4 parallel PATCHes); also a cart-creation race | `cart.service.ts:86, 186-195`; `cart.repository.ts:147-153` |
| 7 | **Idempotency-Key** (8–200 chars), scoped per route and principal: the same key and payload replays the stored answer with `Idempotent-Replay: true` and never runs again (checked: quantity stays 1); another payload → 409 `IDEMPOTENCY_KEY_REUSED`; in flight → waits 2 s, then 409 `IDEMPOTENCY_IN_PROGRESS`; failures release the key; 24 h | `idempotency.ts:33-130`; `env.ts:219` |
| 8 | **Add**: lines are keyed by `lineKey` (re-adding increments); quantity clamped to `min(maxOrderQty, CART_MAX_QTY_PER_LINE = 20)`; at most 50 lines (422 `CART_TOO_MANY_LINES`); 422 `VARIANT_NOT_RESOLVABLE`; 404 when the product is not available. **PATCH** `qty: 0` removes; quantities clamp to `[minOrderQty, ceiling]` | `cart.service.ts:102-206`; `env.ts:247-248` |
| 9 | **Issues + `autoFix`**: UNAVAILABLE (BLOCKING, autoFix removes), MADE_TO_ORDER (INFO), OUT_OF_STOCK (BLOCKING, removes), INSUFFICIENT_STOCK (BLOCKING, clamps to what is available), BELOW_MIN_QTY / ABOVE_MAX_QTY (BLOCKING, clamps), NOT_SERVICEABLE (BLOCKING, no fix), BELOW_MIN_ORDER_VALUE (BLOCKING, `meta.minOrderValuePaise`), TOO_MANY_LINES, COUPON_INVALID (WARNING, autoFix drops the coupon). `POST /cart/validate?autoFix=true` answers `CartValidationDto {issues, isCheckoutReady, blockingCount, fixes[{lineId, action: CLAMPED\|REMOVED, fromQty, toQty}]}`, not a cart. Issue `message`s carry stock numbers ("Only 3 of … left"): never shown (D35) | `cartValidation.service.ts:95-287`; `cart.controller.ts:174-185` |
| 10 | **Price changes** (`priceChanges[]`: product name, previous and current unit price, direction) are computed on every cart response against the line's last seen price, then the new price is stored: a change is reported **once**, by the first cart response after it (a read or any write). `/cart/summary` does not consume it | `cartPricing.service.ts:66-140`; `cart.service.ts:621-633` |
| 11 | **Coupon**: `POST /cart/coupon {code}` (2–40) answers 200 with the cart and `coupon {code, applied, discountPaise, rejectionCode, message}`; a rejected code is never stored (checked: unknown → `COUPON_NOT_FOUND`); 422 `CART_EMPTY` on an empty cart; `DELETE /cart/coupon` removes; rejection codes `COUPON_NOT_FOUND`, `EXPIRED`, `NOT_STARTED`, `INACTIVE`, `USAGE_LIMIT_REACHED`, `CUSTOMER_LIMIT_REACHED`, `MIN_SUBTOTAL_NOT_MET`, `NOT_APPLICABLE_TO_ITEMS`, `CUSTOMER_GROUP_NOT_ELIGIBLE`, `FIRST_ORDER_ONLY`, `NOT_STACKABLE` | `cart.service.ts:264-306`; `cart.controller.ts:155-172`; `enums.ts:920-932` |
| 12 | **Pincode**: `PUT /cart/pincode {pincode}` (`^[1-9][0-9]{5}$`, else 422) answers the cart with `delivery {pincode, isServiceable, codAvailable, zoneName, city, state, stateCode, etaMinDays, etaMaxDays, lines[]}` (checked: 560001 → Bengaluru, COD, 3–6 days) | `cart.service.ts:258-262, 592-617`; `schemas/cart.ts:17-20, 74` |
| 13 | **Badge counts**: `GET /cart/summary` → `{itemCount, quantityTotal, grandTotalPaise, currency}`, never mints a cookie, no named limiter | `cart.controller.ts:66-69`; `cart.service.ts:621-633` |
| 14 | **Saved for later**: `POST …/save-for-later` and `…/move-to-cart`; `savedForLater[]` lines are **not priced** (only cart lines are quoted; their money fields are 0) and `itemCount` counts cart lines only | `cartPricing.service.ts:31-36`; `cart.service.ts:569-575` |
| 15 | **Move to wishlist**: `POST …/move-to-wishlist {wishlistId?}` adds the line's product and variant to the default list and removes the line | `cart.controller.ts:108-133` |
| 16 | **Wishlists work for guests** (owner = the `cw_cart` session). `GET /wishlists` uses the write path: **it mints the guest cookie and creates "My Wishlist" on first call**, so it must never run for a fresh visitor. Items keyed by `lineKey`; at most 200 per list; 10 lists (customers); `hasPriceDrop`/`priceDropPaise` from a live price; `version` and 409 `STALE_RESOURCE` only on `PATCH /wishlists/{id}` | `cart.controller.ts:207-209`; `wishlist.service.ts:34-192, 294-330`; `env.ts:249-250` |
| 17 | **Share**: `POST /wishlists/{id}/share` → `{shareToken}` (16 random bytes, reused if one exists; sets `isPublic`); `DELETE …/share` → `{revoked: true}`; `GET /wishlists/shared/{token}` (public, no auth) → `{name, itemCount, items[{productId, priority, note, product}]}`, no ids or owner; 404 once revoked; token 16–64 `[A-Za-z0-9_-]` | `wishlist.service.ts:228-262`; `cart.repository.ts:384-389`; `schemas/cart.ts:144-150` |
| 18 | **`PriceBreakdown`**: `subtotalPaise`, `discountPaise`, `shippingPaise`, `taxPaise`, `taxSplit`, `roundingPaise`, `grandTotalPaise`, `totalSavingsPaise`, `appliedCouponCode`, `components[{code, label, kind, amountPaise}]` (kinds BASE … ROUNDING), `pricesIncludeTax`; an empty cart gets an all-zero breakdown (checked components: `SHIP_STANDARD` "Standard delivery (heavy)", `ROUNDING` "Rounded to the nearest rupee") | `types/pricing.ts:19-84`; `cartPricing.service.ts:155-180`; `enums.ts:882-890` |
| 19 | **BC-3 has landed** for banners: `/content/banners?placement=CART_PROMO` carries `media` and `mobileMedia` image objects (the footer already uses them, D23); the local stack has one text-only CART_PROMO banner | `banner.service.ts:124-193` |
| 20 | **Merge (Prompt 10)**: register, login and OTP verify merge the guest cart automatically; `POST /cart/merge` (customer + CSRF) is idempotent, `SUM_QUANTITIES` by default (clamped to stock and maximum), reports the coupon outcome, moves guest wishlist items into the customer's default list, reassigns recently viewed, and clears `cw_cart` | `customer-auth.service.ts:95`; `cart.controller.ts:188-203`; `cartMerge.service.ts:50-305` |
| 21 | **CSRF** applies only when a customer access or refresh cookie is present; guests send no header | `csrf.service.ts:43-66` |
| 22 | **Rate limits**: `cart-write` and `cart-coupon` are 10/min/IP in production (`AUTH_RATE_LIMIT_MAX`), keyed by `req.ip`; the API believes `X-Forwarded-For` only from `TRUST_PROXY` | `authRateLimit.ts:14-46`; `env.ts:94-104, 156-157` |
| 23 | **Cards for a list of slugs**: `POST /catalog/products/batch {slugs ≤ 50}` → product cards ("recently viewed, compare"); no CSRF | `storefront.routes.ts:249-259, 613-619`; `schemas/storefront.ts:128-146` |
| 24 | Cart lines carry `image` (the variant's first gallery image, with renditions), `options[]`, `isMadeToOrder`, `leadTimeDays`, `minOrderQty`, `maxOrderQty`, and `availableQty` (a stock number: never shown) | `types/cart.ts:39-76`; `cart.service.ts:476-589` |
| 25 | The backend's `robots.txt` disallows `/cart` but not `/wishlist`: `noindex` is the storefront's guard | `modules/cms/seo.service.ts:214-226` |

## 5. Routes

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/cart` | `src/app/[device]/cart/page.tsx` (`instant = false`) | per request; `GET /cart` with the shopper's cookies (none → the empty cart without a call); `noindex` |
| `/wishlist` | `src/app/[device]/wishlist/page.tsx` | per request; `GET /wishlists` only when the shopper has an API session cookie (else the empty state, no call: fact 16); `noindex` |
| `/wishlist/shared/{token}` | `src/app/[device]/wishlist/shared/[token]/page.tsx` | per request, public (no cookies); 404 when unknown or revoked; `noindex` |
| `POST /_cw/cart/{action}` | `src/app/%5Fcw/cart/[action]/route.ts` | the no-JavaScript forms: same-origin only; calls the API with the shopper's cookies; relays `Set-Cookie`; 303 to `/cart?done=…` or `?problem=…` |
| `POST /_cw/wishlist/{action}` | `src/app/%5Fcw/wishlist/[action]/route.ts` | the same for remove, move to cart, share, stop sharing |

`/_cw/cart/*` and `/_cw/wishlist/*` answer in production (the proxy lets them through like
`/_cw/revalidate`). Nothing links them except the forms.

---

## Part A — Data, the personal client and the actions

Commit after each task once its gates pass; every commit typechecks.

### A1. The personal server client (reopens D2/D3 for these pages; DECISIONS entry)

`src/lib/api/personal.ts` (server only) is the only module that reads request cookies or sends a
`Cookie` header. It forwards **only the API's own session cookies** (`cw_cart`, `cw_cus_at`,
`cw_cus_csrf`; never `cw_cus_rt`: no refresh on the server) to `opt` cart and wishlist endpoints,
`cache: 'no-store'`, never inside `'use cache'`; echoes `cw_cus_csrf` as `X-CSRF-Token` on writes
when a customer cookie is there (fact 21); forwards the incoming `X-Forwarded-For` (so the API's
per-IP limits key on the shopper behind a trusted proxy, fact 22); returns the API's `Set-Cookie`
headers for the route handlers to relay. `sendFromServer` stays anonymous. Gate G-D grows: only
`personal.ts` may read cookies or send one, and no module that imports it uses `'use cache'`.

### A2. The cart model, actions and words (pure, unit-tested)

* `src/lib/cart/model.ts`: what the UI shows from a `CartDto` (lines, saved, issues by line and
  cart, price changes, delivery, coupon), parsed at the boundary on the server; the summary rows
  from `breakdown` only; the diff between two carts (added, removed, quantity changed, price
  changed) for the 409 message.
* `src/lib/cart/actions.ts`: one table of actions (`quantity`, `remove`, `save`, `restore`,
  `wishlist`, `coupon`, `coupon-remove`, `pincode`, `fix`; wishlist `remove`, `to-cart`, `share`,
  `unshare`) → endpoint, path parameters and body from form fields, validated (ids, `qty` 0–999,
  coupon 2–40, pincode pattern). The route handlers and the browser use the same table.
* `src/lib/cart/words.ts`: every result, issue code, coupon rejection code and error in our words;
  never the API's message.

### A3. The no-JavaScript route handlers (PRG)

`POST /_cw/cart/{action}` and `POST /_cw/wishlist/{action}`: refuse anything not same-origin
(`Sec-Fetch-Site` / `Origin` vs `Host`, 403); read the form; call the API through A1; relay
`Set-Cookie`; 303 to `/cart` (or `/wishlist`) with `?done=<result>` or `?problem=<code>`; the page
shows the message in a `role="status"` region. A 409 answers `?problem=conflict` (the page then
shows the cart as it is). Unit-tested with a stubbed API.

### A4. Browser actions, concurrency and hints

* The cart island calls the same actions through `browserRequest` (same-origin `/api/v1`, fact 2)
  and keeps the `CartDto` it shows; every response replaces it. On 409 `CART_CONFLICT`: `GET
  /cart`, diff (A2), announce what changed (polite), show the fresh cart. No `version` is sent
  (§2, fact 5). A control is busy while its request is in flight (a second press does nothing).
* `src/lib/shopper-hints.ts` (its own module, allowed localStorage like `preferences.ts`):
  `cw:cart` and `cw:wishlist` "exists" hints (RULES §8). Set on add / save, cleared when the API
  says empty. No ids, no contents.
* `src/lib/recently-viewed.ts` (its own module, never imported by the shell): the last 12 product
  slugs viewed in this browser, most recent first, once each.

### A5. Fake API (contract-faithful)

The cart per `cw_cart` cookie: lines (with images, options, made-to-order), saved for later,
issues with `autoFix` (fixture products that are out of stock, short of stock, unavailable),
priced breakdown with shipping and rounding components, price changes reported once, coupons
(valid `FIXTURE10`, expired `FIXTUREOLD`, unknown), pincodes (serviceable, not serviceable,
invalid), idempotent add, summary, a 409 scenario (a control flag makes the next quantity change
lose the race after another "tab" changed the cart), slow and failing writes; wishlists per
cookie (`GET /wishlists` mints like the API), items, share / revoke / shared view; the product
batch; `CART_PROMO` banners; a call log.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 09
Part A complete".

---

## Part B — The UI

### B1. `/cart`

Server-rendered with A1 (decision 1); the cart UI is one client island fed the server's cart, with
every action a real form (decision 6). Desktop: lines left, the summary sticky right (§7); phones:
lines, then the summary. Per line: 1:1 image, name (link, `prefetch={false}`), options, the
made-to-order note (§5.10), unit price and line total (API), a stepper (§5.12, bounds from the
line), Remove, Save for later, Move to wishlist, the line's issue in our words. Above the lines:
cart-level issues and "Fix my cart" when any issue can be fixed (`autoFix`), price changes. The
summary: subtotal, discount, delivery, tax (or "included"), rounding, total, savings — each only
when the breakdown has it; the coupon form; the pincode check; no Checkout button until Prompt 11
(the shop's phone and WhatsApp from settings instead). Saved for later below (no prices, fact 14):
Move to cart, Remove. `CART_PROMO` banners last. The empty cart: one line, "Shop all furniture",
the new-arrivals rail (§8). One `h1` ("Your cart"). The page sets or clears the cart hint.

### B2. The mini cart

Moves to `src/components/cart/` (shared by the product page and the header): the API's lines,
quantities, remove, subtotal, price changes; "View cart" now live; no Checkout until Prompt 11.
The header's cart link opens it (lazy, loads `GET /cart` on open); a modified click opens `/cart`.

### B3. Badges and the shopper wiring (decision 5)

The header's cart and wishlist links get fixed-size badge slots (server HTML, empty, no layout
shift). `HeaderBehaviour` imports the header wiring after hydration (the search trigger's chunk):
with a cart hint it calls `GET /cart/summary` and shows `quantityTotal`; with a wishlist hint it
calls `GET /wishlists` and shows the item count; the links' names say the count. Without hints:
no call (fresh visitor). Cart and wishlist changes update the badges (an in-page event).

### B4. Hearts (decision 7: guests supported)

Server HTML on every card and next to "Add to cart": a `button` (`aria-pressed`, "Save {name}" /
"Remove {name} from your wishlist"), hidden without JavaScript (`html.js`), absolutely placed on
cards (no layout shift); the wiring above makes them work: state from `GET /wishlists` when the
wishlist hint exists; a first save calls `GET /wishlists` (mints the guest session) then adds;
unsave removes the product's items; announced; §4 heart motion (fill only under reduced motion).
No change to any page's initial JavaScript.

### B5. `/wishlist`

Server-rendered (A1); each list the API returns as cards with Move to cart, Remove, the price-drop
note; Share (`POST …/share` → the link `/wishlist/shared/{token}`, a Copy button with
JavaScript, the link itself without) and Stop sharing; the empty state (§8). Forms work without
JavaScript (A3). One `h1`.

### B6. The shared view

`/wishlist/shared/{token}`: the list's name and cards, read-only, `noindex`, "Shared with you";
404 for an unknown or revoked token.

### B7. Recently viewed (decision 8)

The product page records its slug (the wiring, after hydration). Below the product page's other
rails (PAGE_BLUEPRINTS §5.1) an empty, zero-height slot; when it nears the viewport and this
browser has viewed other pieces, `POST /catalog/products/batch` draws them as a rail. Nothing is
reserved before; no layout shift.

### B8. `CART_PROMO` banners (decision 9)

The admin's banners for `CART_PROMO` under the cart (cached like the footer's, `cms` tag): image
when it has one, headline, subheadline, button; nothing when there is none.

### B9. Admin → Backend → Storefront proof (real local stack, no mocked JSON, D49)

Through the **admin UI** (Playwright, real clicks; login without printing credentials), timed,
restored, `npm run probe:local` and an admin snapshot before and after. The cart is a guest cart
the proof creates through the storefront and empties at the end.

| Change (admin UI) | What the cart must show |
| --- | --- |
| A variant's price | its price change, and the new breakdown |
| A variant's stock → 0 | the OUT_OF_STOCK issue; "Fix my cart" removes the line |
| A new coupon, applied in the cart | the coupon's discount in the breakdown; deleted afterwards (then the cart says the coupon no longer applies) |
| Unpublish, then publish, a product in the cart | UNAVAILABLE, then fine again (BC-23: publishing stamps a new date; fixed in backend `b358026`, the date is kept: Prompt 10 fix-up 0.4) |

### B10. Visual review (image budget: at most 10 views, 2 per message)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/09/` (cart, cart with issues, empty cart, wishlist, shared wishlist, mini cart
open), contact sheets, notes in `NOTES.md`, the design checklist.

### B11. Performance

The product page guard (≤ 150 KB, unchanged cap); `/cart` JS vs `/` (+ 12 KB) measured like
`bundle:report`; `/cart` HTML gzip; `/cart` with 3 lines LCP and CLS at 390×844 (4× CPU,
150 ms RTT) on the real stack; browser calls on a catalog page for a fresh visitor (0 new) and a
returning one.

### B12. Tests

* Unit: A1–A4 (the client's cookie filter and CSRF echo, the action table, words, diff, hints,
  recently viewed), the route handlers.
* e2e on the fake API: every §1 row, JavaScript disabled from the start, axe (cart, issues, empty,
  wishlist, shared, mini cart), keyboard walkthroughs, double click, 409, the call counter, the
  budgets.
* e2e on the real stack: a guest cart created and emptied by the test (add through the product
  page, quantity, coupon rejection, pincode, save for later, wishlist share / shared view /
  revoke), products picked by precondition (D32).
* `npm run e2e:dev`: `/cart` and `/wishlist`, no console errors.
* Visual baselines at 1440 and 390: cart, cart with issues, empty cart, wishlist, shared wishlist,
  mini cart open. Existing baselines unchanged (except fix-up 0.1's).

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| Money only from `breakdown` | unit test of the summary rows; no arithmetic on money in `src/lib/cart` |
| Admin → storefront | the B9 table with times, restored, `probe:local` identical |
| Budgets | product page ≤ 150 KB (guard), `/cart` JS ≤ `/` + 12 KB, HTML ≤ 60 KB gzip, LCP ≤ 2.5 s and CLS 0 |
| Accessibility | axe clean incl. the mini cart, steppers and the coupon form; keyboard walkthroughs |
| Production | `verify-production.sh`: `/cart` 200 with `noindex` and a `Cache-Control` that is not public (read-only, no secrets; documented in `DEPLOY.md`) |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 09 (cart and wishlist)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → decision → rendering → API calls per render
D. Data: endpoints used, cookies forwarded, cache policy, browser calls per interaction
E. Concurrency: idempotency, double click, 409 handling, what `version` does (BC-24)
F. Admin → Backend → Storefront proof: each B9 row → UI → result → time to appear → restored (Y/N)
G. Performance: JS per route (vs / + 12 KB), the product page guard, HTML gzip, LCP / CLS
H. Accessibility: axe per state; keyboard walkthroughs
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend gaps (BC-xx) and what Prompt 10 needs (the merge, fact 20)
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
