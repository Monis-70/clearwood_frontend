# PROMPT 06 — Product Detail Page (DRAFT)

> **Status: DRAFT — do not run.** Drafted at the end of Prompt 05 from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §4.5 and §5, plus what Prompt 05 learned. The lead
> finalises it (scope, proofs, budgets) before it is run in a new chat session with the launcher
> from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 05 complete (`docs/PROGRESS.md`); the local stack up (RULES §9),
> including the admin UI for the proofs; backend contracts pinned (`npm run contracts:check`).
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10).

## 1. What the shopper must experience (every row is tested)

| # | Experience |
| --- | --- |
| 1 | `/products/{slug}` renders on the server; a renamed slug 301s; an unknown slug is the branded 404 (decided in the proxy, as categories are: D27) |
| 2 | The first screen shows the gallery, name, price (with savings when the setting allows), availability, the variant options and the primary action, at 390 and 1440 |
| 3 | Choosing options updates price, gallery and availability without a page load; `?variant=` follows with `replaceState`; the canonical never carries it |
| 4 | Out of stock, made to order, pre-order and customisable products each say so once, in plain words; `stockQty` is never shown |
| 5 | The gallery opens a lightbox (XLARGE), zooms 2× with pointer pan and pinch, supports arrow keys and Esc, and returns focus |
| 6 | Specifications, dimensions (cm and inches), care and the manufacturing note read as plain text (F2) |
| 7 | Delivery: a pincode check that remembers the pincode on the device |
| 8 | Add to cart: one Idempotency-Key per click, then the mini cart (or, if 09 has not landed, the agreed interim) |
| 9 | Phones: a sticky add-to-cart bar that never covers content or the WhatsApp button |
| 10 | Back from the PDP restores the listing (filters, pages, scroll), as Prompt 05 proved (D29) |

## 2. Read first (binding)

* `docs/prompts/00-RULES.md`, `DESIGN_LANGUAGE.md` (PDP sections), `PAGE_BLUEPRINTS.md` (§L PDP),
  `docs/DECISIONS.md` D10, D21, D27–D32.
* Contracts: `src/contracts/shared/types/storefront.ts` (product detail, `OptionAvailabilityDto`,
  `StorefrontVariantDto`, `DeliveryEstimateDto`), `src/lib/api/endpoints.ts`
  (`product`, `gallery`, `options`, `price`, `related`, `view`, `serviceability`, `faqs`,
  `cart.addItem`).

## 3. Decided facts (from the plan; don't rediscover them)

* Description, care instructions and manufacturing note are plain text: split into paragraphs on
  blank lines, never rendered as HTML (F2).
* Gallery images come from `/gallery` (roles); DIMENSION_SHEET belongs in the Dimensions section;
  VIDEO renders as `<video>`; THREE_SIXTY as a still.
* Variants resolve locally from `options.combinations`; `/price` and `/gallery` are fetched in
  parallel when the selection changes.
* The view beacon uses `sendBeacon`, once per view, and ignores 429.
* FAQs: `/content/faqs?productSlug=`; relation rails from `relationGroups` and `related`, lazy
  below the fold.
* JSON-LD (Product, Offer, BreadcrumbList) is made absolute.

## 4. Lessons from Prompt 05 that apply here

* Decide 404/301 in `src/proxy.ts` before rendering (D27); no `loading.tsx` on pages that must
  work without JavaScript (D28).
* Next keeps visited pages in the DOM, hidden: element ids must be unique per rendered state and
  islands must only act on their own subtree (D29).
* Flip `PRODUCT_PAGES_LIVE` (`src/lib/urls.ts`) when the route exists, so card links get hover
  prefetch (D31).
* Measure the HTML budget the same way (`zlib.gzipSync`, default level, desktop UA); every
  server-rendered byte ships twice (HTML and RSC) (D30).

## 5. Parts (to be detailed by the lead)

* **A. Route and data**: proxy resolution for `/products/{slug}`, data readers with cache tags
  from the umbrella set (`catalog`), variant URL state, SEO.
* **B. UI**: gallery and lightbox, buy box, variant picker, availability, delivery check,
  information sections, relation rails, sticky bar, states (out of stock, made to order,
  unavailable variant, API failure).
* **C. Admin → storefront proofs** through the admin UI (restore afterwards, `probe:local` diff):
  change a price, reorder images, edit a specification, add a product FAQ, set a variant out of
  stock, rename the product slug (old URL 301s).
* **D. Measure**: LCP ≤ 2.5 s and CLS 0 at 390 (4× CPU, 150 ms RTT) on a production build; JS ≤
  `/` + 8 KB; HTML ≤ 60 KB gzip; visual baselines for the PDP at 1440 and 390 (in stock, out of
  stock, made to order) without changing existing ones.

## 6. Definition of done (to be finalised)

`npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; the budgets
above met; screenshots under `.artifacts/screens/06/`; `docs/PROGRESS.md` and
`docs/DECISIONS.md` updated; the REPORT block from 00-RULES.
