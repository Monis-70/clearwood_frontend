# PROMPT 08 — Search

> **Status: READY. Run it after Prompt 07** (finalised by the lead on 2026-12-03 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §5 and the lead's 8 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified by the lead on 2026-12-03)**: Prompt 07 is complete and re-checked
> (`42c6db1`), and its fix-ups (D46) are committed on top; `npm run verify` green (332 tests, 7/7
> gates, `/` 146.8 KB). Backend `main` is `d75b0f7` (BC-19 and BC-20 fixed; no shared contract
> changed, `npm run contracts:check` passes against the `7a87ffb` pin). The local stack must be up
> (RULES §9), **including the admin UI** at `http://localhost:3000` for B9.
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10).
>
> **Two parts, one hard checkpoint.** Part A (data, URL state, the suggestion model) must be
> complete, green and committed before Part B (the UI) starts. If the session runs short, stop at a
> green commit, write the exact next step in `docs/PROGRESS.md`, and mark the REPORT **PARTIAL**.
> The owner resumes with: `Resume: read docs/PROGRESS.md, then continue docs/prompts/08-search.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. A
shopper who types is telling ClearWood exactly what they want. Search must answer fast, honestly
(only what the API really found, only the filters it really honours) and calmly when nothing
matches, and it must never count a search the shopper did not make.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Search without JavaScript** | the header's search link opens `/search`; its GET form and the drawer's return `/search?q=…` rendered on the server: results, facets, sort and "Show more" all work as links and GET forms | e2e, JS disabled, from the first commit of Part B |
| **Type in the header** (desktop) | the search panel opens under the header; from 2 characters, suggestions after a ~200 ms pause, stale requests aborted, grouped in the API's order; arrows, Enter and Esc work; the screen reader hears the options (`aria-activedescendant`) and a count | e2e (keyboard, timing, abort) + axe with the list open |
| **Type on a phone** (390×844) | the search icon opens a full-screen sheet with the field focused; focus is trapped; Esc or the back button closes it and focus returns to the icon | e2e (Pixel 7) + axe with the sheet open |
| **Pick a suggestion** | a product, category, collection, page or help article opens its page; a brand opens the catalog filtered by it; a popular query opens its results | e2e |
| **See results** | `/search?q=` shows "Results for “q”", the count, the API's extra terms ("Also showing results for …") and the matched categories, collections and brands as chips, then the Prompt 05 listing (cards, toolbar, sort, facets, "Show more", back restores the place) | e2e on both stacks |
| **Refine** | only the filters and sorts the API returns for this search; the URL is the state (`q` first, then the listing's canonical keys); "Clear all" keeps the query | unit + e2e |
| **Nothing found** | "No results for “q”" said plainly, a spelling hint, the root categories as chips, an enquiry and WhatsApp/phone path from the settings; never an empty grid | e2e (fake + real, a query the API finds nothing for) |
| **Too short or empty** | an empty `q` is a starting page (the field, the root categories); a 1-character query says how many characters the API needs, never an error page | e2e |
| **Recent searches** | the last 5 searches (this browser only) appear when the field is empty; one button clears them; they are never sent anywhere | e2e |
| **Analytics** | one search = one `GET /search` (the backend logs it); "Show more", prefetch and suggestions never call `/search`; nothing else is sent | e2e counting fake-API calls |
| **Crawlers** | every `/search` URL is `noindex, follow` with canonical `/search`; no link to it is prefetched | e2e |
| **Keyboard or screen reader** | the combobox follows the APG pattern; one `h1`; axe clean (results, zero results, the open list, the phone sheet) | axe + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Search rules:

1. **The server renders every state that has a URL** (D28): `/search` is a document page with
   `instant = false` and no `loading.tsx`; JavaScript only makes it instant.
2. **Never invent results.** No redirect, did-you-mean, synonym or popular search in code; only
   what the API returns (RULES §3.1). UI copy ("No results for", "Recent searches") is allowed.
3. **Budgets**: `/search` JS ≤ `/` + 8 KB gzip; HTML ≤ 60 KB gzip; LCP ≤ 2.5 s and CLS 0 at 390
   (4× CPU, 150 ms RTT). The header's search code is lazy: the PDP guard (150 KB) stays green and
   no page grows past `/` + 8 KB.
4. **Explicit non-goals** (don't build them): the click beacon (`POST /search/click`, lead
   decision 7), suggestion thumbnails (BC-21), voice or image search, search inside the help
   centre or the FAQ page (they keep their own), track order (Prompt 11).

### The lead's decisions (binding)

1. **`/search?q=`** is a server-rendered document page: works without JavaScript via the header's
   GET form, no `loading.tsx` (D28/D39), a no-JS e2e from the start. Always `noindex`; canonical
   `/search`. Empty `q` shows a helpful starting page (popular categories / searches if the API has
   them), never an error.
2. **Results reuse the Prompt 05 listing** (cards, toolbar, sort, facets, Show more,
   back-navigation restore, unique ids per state D29); offer ONLY filters/sorts the search API
   really honours. The URL is the state.
3. **Keyword redirect / exact match**: follow a backend-provided redirect with a 302; never invent
   redirects.
4. **Zero results**: say so plainly, did-you-mean only if the API returns it, then popular
   categories and a contact/enquiry path. Never an empty grid.
5. **Suggest in the header**: ARIA combobox (APG), min 2 chars, ~200 ms debounce, abort stale
   requests, keyboard (arrows, Enter, Esc), grouped as the API returns. The island loads on first
   focus only — the PDP guard (150 KB) must stay green and no page may exceed `/` + 8 KB.
   Suggestion images only if CSP/media rules allow.
6. **Phones**: header search opens a full-screen sheet (focus trapped, Esc/back closes). Recent
   searches: max 5 in localStorage, clearable, never sent anywhere.
7. **No double analytics**: if the backend records queries on `/search`, send nothing extra; never
   log suggest keystrokes as searches.
8. **Admin-driven stays admin-driven** (synonyms, redirects, boosts, popular searches if the API
   has them).

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §4, §8, §11–§14) and "The three standards" in
   `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §6 (search) and §2 (header); `docs/design/DESIGN_LANGUAGE.md`
   §5.3–§5.5 (header, drawer), §8 (empty states: zero results), §10 (accessibility: combobox);
   `docs/DECISIONS.md` D13, D25, D27–D32, D37, D39–D46.
3. Contracts: `SearchResponseDto`, `SearchGroupDto`, `SuggestionDto` (`types/storefront.ts`),
   `searchQuerySchema`, `suggestQuerySchema` (`schemas/storefront.ts`), `SUGGESTION_TYPES`,
   `SEARCH_ENTITY_TYPES`, `PRODUCT_SORTS` (`enums.ts`); `src/lib/api/endpoints.ts`
   (`searchRoutes`).
4. The code you extend: `src/lib/catalog/{listing-params,facets}.ts`,
   `src/components/catalog/{listing,listing-enhancer}.tsx`, `src/app/[device]/products/page.tsx`
   (the template), `src/lib/data/catalog.ts`, `src/components/shell/{header,header-behaviour,
   mobile-nav-drawer}.tsx`, `src/components/ui/overlay.tsx`, `src/lib/preferences.ts`,
   `src/components/shell/not-found-content.tsx` (the recovery blocks), `e2e/fake-api/*`.

## 4. Decided facts (verified by the lead in backend `d75b0f7`; don't rediscover them)

| # | Fact | Source |
| --- | --- | --- |
| 1 | `GET /search` (optional customer auth, no rate limiter, no `Cache-Control`), `GET /search/suggest` (public), `POST /search/click` (202 `{recorded}`). There is **no** public popular-searches, trending, redirect or did-you-mean endpoint | `storefront.routes.ts:650-667` |
| 2 | `/search` takes the listing's whole query (`searchQuerySchema` extends `storefrontListQuerySchema`): `q` (1–120), `attributeValueIds`, `brandIds`, `priceMin`/`priceMax`, `inStockOnly`, `madeToOrder`, `customizable`, `onSale`, `ratingMin`, `sort`, `page`, `limit` (≤ 100), `includeFacets`, plus `sessionId` and `types` | `shared/src/schemas/storefront.ts:156-169` |
| 3 | Below `SEARCH_MIN_QUERY_LENGTH` (env, default 2) `/search` answers **422 `SEARCH_QUERY_TOO_SHORT`** with `details.min` | `storefront.facade.ts:201-208` |
| 4 | `products` is `listProducts(query)`, **the same function as `GET /catalog/products`**, which also takes `q` (relevance, typo tolerance, synonyms): same items, facets, `availableSorts` (all 9 with `q`, `RELEVANCE` first), `totalCount`. The other hits (CATEGORY, COLLECTION, BRAND; at most 10; live categories only) come from the search index. The envelope's `meta` is null | `storefront.facade.ts:210-253` |
| 5 | **Every `/search` call writes one `SearchQueryLog` row** (raw query, result count, filters `{categorySlug, brandIds, attributeValueIds}`, customer, session, `req.ip`), with no de-duplication; `/catalog/products?q=` and `/search/suggest` write none. The rows feed admin Search insights ("Top searches", "Searches that found nothing") and the QUERY suggestions | `storefront.facade.ts:231-243`; `searchAnalytics.service.ts:16-40` |
| 6 | `expandedTerms` = the query's own tokens (after stop words and transliteration) + admin synonyms + number joins ("3 seater" → "3seater") | `drivers/search/sql.search.driver.ts:204-206` |
| 7 | Suggest: `[]` under the minimum; at most 8 (`SEARCH_SUGGEST_LIMIT`); cached 60 s and cleared on catalog writes; QUERY items (popular queries of the last 30 days) first, then entity hits; `{type, label, slug, entityId, imageUrl, highlight{start, length}}`; the home page appears as PAGE `home` | `suggestion.service.ts` |
| 8 | `SuggestionDto.imageUrl` is the **original upload's** URL (`storage.url(primary.media.path)`), not a rendition; the CSP would allow it (`img-src` has the media origins), the media rules (renditions only, D5) do not → suggestions stay text-only; BC-21 asks for a rendition | `suggestion.service.ts`; `src/lib/security/headers.ts:26` |
| 9 | Admin: synonyms at `/search/synonyms` ("New synonym set": "When customers search for", "Also search for", "Works both ways", "Active"; "Create synonyms"); insights at `/search/insights`; index at `/search/index`. **No** redirects, boosts or popular-search screens. Product rename: "Product name" → "Save changes"; trash: "Move to trash…"; restore: "Include deleted" → "Restore" | admin `features/search/*`, `features/catalog/*` |
| 10 | `robots.txt` is the backend's: it disallows `/cart`, `/checkout`, `/account`, `/api/`, `/admin`, `/*?sort=` and `/*?page=`, not `/search`; the storefront's `noindex` is the guard (a crawler must be able to read it) | `modules/cms/seo.service.ts:214-226` |

## 5. Routes (under `src/app/[device]/`)

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/search` | `search/page.tsx` (`instant = false`) | the starting page: the field and the root categories |
| `/search?q=…` (page 1) | the same | `GET /search` once, uncached → results, zero results or "too short" |
| `/search?q=…&page=N` (N ≥ 2, "Show more") | the same | `GET /catalog/products?q=…` (the listing's reader and cache): the same items, no second log row |

All of them: `noindex, follow`, canonical `/search`, never prefetched.

---

## Part A — Data, URL state and the suggestion model

Commit after each task once its gates pass; every commit typechecks.

### A1. Data readers (D13 boundary schemas)

`src/lib/data/search.ts` (server only): `searchResults(params)` calls `GET /search` uncached
(`searchRoutes.search` has no cache policy) and parses at the boundary what the page uses
(`expandedTerms`, the groups, `products`). It returns `too-short` (with `details.min`) for the
422. Pages ≥ 2 use `getListing` with `q` (fact 4). Never a `sessionId` from the server (the
backend logs the request's IP; no new identifier).

### A2. URL state

`q` joins `ListingParams` (trimmed, whitespace collapsed, at most 120 characters, `null` when
empty); `serializeListingParams` writes it first; `listingQuery` passes it; every reset ("Clear
all", chips) keeps it; `FilterForm` carries it as a hidden input; the enhancer's `queryFromForm`
writes the same canonical string. Unit tests: round trips, resets, the enhancer's string = the
server's.

### A3. The suggestion model (pure, unit-tested)

`src/lib/search/suggestions.ts`: the href of each type (PRODUCT `/products/{slug}`, CATEGORY
`/{slug}`, COLLECTION `/collections/{slug}`, BRAND `/products?brandIds={entityId}`, PAGE `/{slug}`
with `home` → `/`, HELP_ARTICLE `/help/articles/{slug}`, QUERY `/search?q={label}`); a suggestion
without a usable target is dropped; groups in the order the API first uses each type; the
`highlight` split into marked and plain text (clamped to the label).

### A4. Recent searches

In `src/lib/preferences.ts` (the only module that touches `localStorage`): read, remember (most
recent first, case-insensitive de-duplication, at most 5) and clear. Unit tests.

### A5. SEO and prefetch

Metadata: `noindex, follow`, canonical `/search`, title "Search" or "Results for “q”". Every link
to `/search` is `prefetch={false}` (a prefetch would render the page and log a search).

### A6. Tests for Part A

Unit tests for A1–A5; the fake API's `/search`, `/search/suggest` and `q` on `/catalog/products`
(B6), with a call counter.

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 08
Part A complete".

---

## Part B — The UI

### B1. `/search` results

`CatalogHeader`-style head ("Results for “q”", the count), "Also showing results for …" (the
expanded terms that are not the query's own words or their joins), chips for the matched
categories, collections and brands, then `ListingView` with `basePath="/search"`. The chips and
the line stay on screen while "Show more" pages load (pages ≥ 2 do not call `/search`), so
nothing above the grid moves.

### B2. Zero results, the starting page, too short

Zero results without filters: DESIGN_LANGUAGE §8 (plain statement, a spelling hint, root
categories as chips, the MAIN menu's lead form and WhatsApp/phone from the settings). With
filters, the listing's own empty state (its "Clear all" keeps `q`). The starting page and
"too short" show the field and the root categories.

### B3. The header's search (lazy)

The server's search link stays (no JavaScript: `/search`). `HeaderBehaviour` (already on every
page) loads the search chunk on the link's first hover, focus or tap, and a tap opens it: a panel
under the header on desktop, a full-screen sheet on phones (Radix dialog from `ui/overlay`: focus
trapped, Esc closes, focus returns; the back button closes it through a history entry). The
drawer's GET form stays as it is.

### B4. The combobox

APG editable combobox with list autocomplete: `role="combobox"`, `aria-expanded`,
`aria-controls`, `aria-activedescendant`; `listbox` with one `group` per type (labelled) and
`option`s; a polite status ("5 suggestions"). Min 2 characters, 200 ms debounce,
`AbortController` per request, a slow answer never replaces a newer one, a failed one shows
nothing (the field still submits). Arrows move (wrapping), Enter opens the active option or
submits the query, Esc closes the list, then the panel. Empty field: recent searches with
"Clear". Submits and chosen QUERY items are remembered (A4).

### B5. Recent searches on the results page

A search reached without the combobox (the GET form, a shared link) is remembered by a tiny
island on `/search` (within the page's budget).

### B6. Fake API

`/search` (results, filters, sort, paging, expanded terms, groups, zero results, the 422),
`q` on `/catalog/products`, `/search/suggest` (groups, a slow query, a failing query), a per-path
call counter. No did-you-mean or redirect (the contract has neither, fact 1).

### B9. Admin → Backend → Storefront proof (real local stack, no mocked JSON)

Use the **admin UI** (Playwright, real clicks and typing; login without printing credentials).
For each row: before and after on the storefront, the time to appear, then **restore** and prove
it with `npm run probe:local` and an admin-API snapshot diff.

| Change | What the storefront must show |
| --- | --- |
| Rename a product | `/search?q=<new word>` finds it; suggest offers it |
| Move a product to the trash | gone from results and suggestions; restored afterwards |
| Add a synonym set (the only search setting the admin has) | the results grow and "Also showing results for" names the synonym; deleted afterwards |

### B10. Visual review (image budget: at most 10 views, 2 per message)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/08/` (results, zero results, the starting page, the open suggestion list, the
phone sheet), contact sheets, notes in `NOTES.md`, and the design checklist.

### B11. Performance (production build against the local API)

JS per route vs `/` (+ 8 KB) measured like `bundle:report`, the PDP guard, HTML gzip (D30),
`/search` LCP and CLS at 390×844 (4× CPU, 150 ms RTT), server calls per render, browser calls
per keystroke burst.

### B12. Tests

* Unit: A1–A5, the combobox's state machine.
* e2e on the fake API: every §1 row, JS disabled from the start, axe (results, zero results, the
  open list, the phone sheet), keyboard walkthrough of the combobox, the call counter.
* e2e on the real stack: queries picked from the API by precondition (D32): a word from a live
  product's name, a query the API finds nothing for, a 2-letter prefix suggest answers.
* `npm run e2e:dev`: `/search` with results and zero results, no console errors.
* Visual baselines at 1440 and 390: results, zero results, the open suggestion list. Existing
  baselines unchanged.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| One search, one log row | the fake-API call counter (results, "Show more", prefetch, suggest) |
| Admin → storefront | the B9 table with times, restored, `probe:local` identical |
| Budgets | `/search` JS ≤ `/` + 8 KB, HTML ≤ 60 KB gzip, LCP ≤ 2.5 s and CLS 0, the PDP guard green |
| Accessibility | axe clean incl. the open combobox and the phone sheet; keyboard walkthrough |
| Production | `verify-production.sh`: `/search?q=<a word from the API>` 200 with `noindex` (read-only, no secrets; documented in `DEPLOY.md`, noting it writes one query-log row) |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 08 (search)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → decision → rendering → server calls per render
D. Data: endpoints used, cache policy, browser calls per interaction, log rows per search
E. Combobox: keyboard map, timing, abort, failure behaviour, recent searches
F. Admin → Backend → Storefront proof: each B9 row → UI → result → time to appear → restored (Y/N)
G. Performance: JS per route (vs / + 8 KB), the PDP guard, HTML gzip, LCP / CLS
H. Accessibility: axe per state; keyboard walkthrough
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend gaps (BC-xx) and what Prompt 09 needs
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
