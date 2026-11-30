# PROMPT 08 — Search (DRAFT)

> **Status: DRAFT — do not run.** Drafted at the end of Prompt 07 from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 (row 08), plus what Prompts 05 to 07 learned.
> The lead finalises it (scope, proofs, budgets) before it is run in a new chat session with the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 07 complete (`docs/PROGRESS.md`); the local stack up (RULES §9),
> including the admin UI for the proofs (search insights, synonyms); backend contracts pinned
> (`npm run contracts:check`).
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10).

## 1. What the shopper must experience (every row is tested)

| # | Experience |
| --- | --- |
| 1 | The header's search opens a combobox: from 2 characters, suggestions after a 200 ms pause, stale requests aborted, grouped by type (products, categories, collections, brands), fully keyboard and screen-reader operable (`aria-activedescendant`) |
| 2 | Enter, or "See all results", opens `/search?q=` rendered on the server: the product grid with the listing's facets, sort and "Show more", plus category and collection chips, and the API's expanded terms ("Showing results for …") |
| 3 | Zero results say so calmly and offer a way on (categories, popular collections, an enquiry), never an empty grid |
| 4 | A result clicked from `/search` reports `POST /search/click` once (query log id, position), and never blocks the navigation |
| 5 | `/search` is `noindex`, is never prefetched, and works without JavaScript (a GET form) |
| 6 | Search never leaks to bots or crawlers (no search links in the sitemap, `robots` disallow per the backend) |

## 2. Read first (binding)

* `docs/prompts/00-RULES.md`, `DESIGN_LANGUAGE.md` (header search, combobox, listing grid),
  `PAGE_BLUEPRINTS.md` (search results, zero results), `docs/DECISIONS.md` D25 (priority+ nav),
  D27–D32 (routing, listing state, budgets, the card island), D45 (HTML budget).
* Contracts: `SearchResponseDto`, `SearchGroupDto`, `SuggestionDto` and the search enums in
  `src/contracts/shared/`; `src/lib/api/endpoints.ts` (`searchRoutes`: `GET /search`,
  `GET /search/suggest`, `POST /search/click`).

## 3. Decided facts (from the plan; verify the open ones first)

* Search and personal data are never cached (`src/lib/api/endpoints.ts` header comment); the
  suggest endpoint is public, the search endpoint optional-auth (prices for the shopper's group).
* `SearchResponseDto.products` is a `ProductListDto`: the listing's grid, facets and "Show more"
  (Prompt 05, D28–D31) should be reused, not rebuilt.
* `SuggestionDto` carries `imageUrl` (a plain URL, not the media shape): check whether it can be
  rendered within the CSP `img-src` and the card frame, or whether suggestions stay text-only.
* `queryLogId` ties a click to its query; the backend logs `req.ip` for `/search`, so the page must
  never be rendered for prefetch or bots (no `<Link prefetch>` to it, `noindex`).
* Open: does `/search` take the same facet parameters as `/catalog/products` (read the backend
  search controller), and how are synonyms (admin Search → Synonyms) reflected in `expandedTerms`?

## 4. Lessons from Prompts 05 to 07 that apply here

* Decide 404/301 before rendering (D27); no `loading.tsx` on document pages (D28); the listing's
  state survives back navigation (D29); the card island and compact card markup (D31, D45).
* From the Prompt 07 verification pass: the home still had a `loading.tsx` and showed only its
  skeleton without JavaScript (D39), so give `/search` a no-JavaScript e2e from the start. A
  gated island's `Suspense` fallback should repeat its server HTML, or a cold server sends an
  empty box (D40). Keyboard e2e waits for a hydration signal (such as a roving `tabindex`) before
  it presses keys.
* Budgets: JS ≤ `/` + 8 KB (the combobox must be lazy: it loads on the first focus of the search
  field, like the delivery check, D37); HTML ≤ 60 KB gzip for a 24-card result page (D30, D45).
* e2e on the real stack picks queries by precondition from the API (D32): a query with results,
  one with expanded terms, one with zero results.
* Admin proofs through the admin UI, timed, restored and diffed (`probe:local` + admin snapshot).

## 5. Parts (to be detailed by the lead)

* **A. Data**: readers for search and suggest (D13 boundary schemas), the click beacon, URL state
  for `/search` (shared with the listing's parser).
* **B. UI**: the combobox island (lazy), `/search` with chips, expanded terms, facets and zero
  results; the header's mobile search entry.
* **C. Admin → storefront proofs**: add a synonym (results expand), see a zero-result query in
  Search insights, restore.
* **D. Measure**: combobox axe and keyboard e2e, JS and HTML budgets, LCP and CLS for `/search` at
  390 (4× CPU, 150 ms RTT); visual baselines for results, zero results and the open combobox at
  1440 and 390.
