# PROMPT 09 — Cart and wishlist (DRAFT)

> **Status: DRAFT — do not run.** Drafted at the end of Prompt 08 from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 (row 09), plus what Prompts 05 to 08 learned.
> The lead finalises it (scope, proofs, budgets) before it is run in a new chat session with the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 08 complete (`docs/PROGRESS.md`); the local stack up (RULES §9),
> including the admin UI for the proofs (coupons, stock, prices); backend contracts pinned
> (`npm run contracts:check`).

## 1. What the shopper must experience (every row is tested)

| # | Experience |
| --- | --- |
| 1 | A heart on cards and on the product page saves a piece for guests and signed-in shoppers alike; `/wishlist` lists them, can be shared (a link) and the share revoked; a shared list is read-only |
| 2 | `/cart` shows the lines, the issues the API reports (price changed, out of stock, quantity capped) with its `autoFix`, a coupon field, a pincode check, and a summary taken only from the API's `breakdown` (never computed here) |
| 3 | Save for later and move to wishlist; quantity changes send the cart `version`, and a 409 `CART_CONFLICT` reloads the cart and says what changed |
| 4 | The mini cart (Prompt 06) and the header badges show real counts, within the request budget of every page |
| 5 | Recently viewed pieces (this browser) appear where the design places them |
| 6 | Without JavaScript the cart still reads (server-rendered), and every action says what it needs |

## 2. Read first (binding)

* `docs/prompts/00-RULES.md` (§3, §4, §8: personal data is never cached), `DESIGN_LANGUAGE.md`
  (cart, mini cart, badges, toasts §5.15), `PAGE_BLUEPRINTS.md` (cart, wishlist), `DECISIONS.md`
  D25–D32, D37, D46–D48.
* Contracts: cart, wishlist and pricing DTOs and schemas in `src/contracts/shared/`;
  `src/lib/api/endpoints.ts` (`cartRoutes`, `wishlistRoutes`, `pricingRoutes`).

## 3. Decided facts (from the plan; verify the open ones in backend source first)

* Personal data is never cached on the server; cart and wishlist calls carry the guest or customer
  session (the session core moved here from Prompt 03).
* Add to cart sends one `Idempotency-Key` per click (Prompt 06); the summary comes only from
  `breakdown` (the `PriceBreakdown` spike moved here).
* `CART_PROMO` banners need BC-3's image fields: build them only if BC-3 has landed.
* Open: the guest identity (cookie, header, lifetime), the wishlist share model (token, expiry,
  revoke), what `autoFix` changes, cart `version` semantics, the badge counts' endpoint.

## 4. Lessons from Prompts 05 to 08 that apply here

* **The product page has about 0.5 KB of room under its 150 KB cap** (D47: 149.5 KB). Badges,
  hearts and anything new in the shell must be server-rendered or lazy (import after hydration,
  as the header search does); measure with the PDP guard after every shell change.
* Turbopack ships a shared module with every export any client code uses: keep helpers that only
  lazy islands need out of modules the shell loads (D47).
* Toasts mount with the first `toast()` (D47): the cart and wishlist can call it freely.
* Document pages: no `loading.tsx` (D28/D39); a gated island's fallback repeats its server HTML
  (D46); a no-JavaScript e2e from the start; links to personal pages are never prefetched.
* e2e on the real stack picks products by precondition from the API (D32); admin proofs through
  the admin UI, timed, restored and diffed. **BC-22 is fixed** (backend `fc67b3e`; re-proved on
  2026-12-03 through the admin UI alone: trash → restore → "Publish now" answers 200 and the
  product is back on the storefront in about 1 s, D48). Seed products publish again. But "Publish
  now" stamps a new `publishedAt`, so a restored or unpublished product comes back as the newest
  arrival (BC-23): prefer proofs whose restore is an exact reverse (a price, a stock level, a
  coupon), and never restore through the database (D49).

## 5. Parts (to be detailed by the lead)

* **A. Data**: session core (guest and customer), cart and wishlist readers and writers with
  boundary schemas, idempotency, `version` and 409 handling, the breakdown model.
* **B. UI**: hearts, `/wishlist` (share, revoke, shared view), `/cart` (issues, autoFix, coupon,
  pincode, summary, save for later), the mini cart's real data, badges, recently viewed.
* **C. Admin → storefront proofs**: change a price, run out of stock, add a coupon (the cart's
  issues and summary follow), restore.
* **D. Measure**: axe and keyboard e2e, JS and HTML budgets (the PDP guard), LCP and CLS for
  `/cart` at 390 (4× CPU, 150 ms RTT); visual baselines for the cart, its issues, the empty cart
  and the wishlist at 1440 and 390.
