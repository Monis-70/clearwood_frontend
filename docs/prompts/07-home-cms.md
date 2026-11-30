# PROMPT 07 — Home and CMS Content (DRAFT)

> **Status: DRAFT — do not run.** Drafted at the end of Prompt 06 from
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §4.6 and §5, plus what Prompts 05 and 06 learned.
> The lead finalises it (scope, proofs, budgets) before it is run in a new chat session with the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites**: Prompt 06 complete (`docs/PROGRESS.md`); the local stack up (RULES §9),
> including the admin UI for the proofs; backend contracts pinned (`npm run contracts:check`).
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10).

## 1. What the shopper must experience (every row is tested)

| # | Experience |
| --- | --- |
| 1 | The home page renders the CMS home when it has blocks, otherwise the fallback composition (blueprint §H), on the server, with exactly one priority image (the hero's) |
| 2 | Every block type the API can send renders (one renderer, 22 types); an unknown type is skipped silently; NEWSLETTER_SIGNUP renders nothing until the newsletter exists |
| 3 | HERO_SLIDER and COUNTDOWN_DEAL can be paused (WCAG 2.2.2) and respect `prefers-reduced-motion` |
| 4 | RICH_TEXT, CUSTOM_HTML, help articles and FAQ answers render only after the server-side re-sanitise (D38) |
| 5 | CMS pages at the root (`/{slug}`) render instead of 404 (the resolver's `page` decision, D27), with their SEO fields; retired pages 301 or 404 like categories |
| 6 | FAQ page, help centre, lead-form pages, the stores page (only if the owner confirms it) and track order (if in scope) work without JavaScript where they are documents |
| 7 | Admin → storefront: a block edit, reorder, schedule window and deactivate each show within seconds (instant refresh, the `cms` tag) |

## 2. Read first (binding)

* `docs/prompts/00-RULES.md` (§8 the HTML rule), `DESIGN_LANGUAGE.md` (home, sections, banners),
  `PAGE_BLUEPRINTS.md` (home and content pages), `docs/design/HOME_CMS_RECIPE.md`,
  `docs/DECISIONS.md` D10, D27–D38.
* Contracts: the CMS page and block DTOs, banners, announcement, stores, FAQs and help articles in
  `src/contracts/shared/`; `src/lib/api/endpoints.ts` (`contentRoutes`).

## 3. Decided facts (from the plan; verify the open ones first)

* `sanitizeCmsHtml` (`src/lib/security/sanitize.ts`) mirrors the backend allowlist; use it for
  every HTML field, server only (D38).
* The root resolver already returns a `page` decision for CMS slugs; only the renderer is missing.
* `STORES_PATH` (`src/lib/urls.ts`) is null until a stores route exists; the footer then links it.
* The made-to-order notice (§5.10) links "Cancellation terms" once the policy page renders here.
* Banner placements such as `PDP_SIDEBAR` and `CART_PROMO` need BC-3 (image fields) first.

## 4. Lessons from Prompts 05 and 06 that apply here

* Decide 404/301 before rendering (D27); no `loading.tsx` on document pages (D28); unique ids per
  rendered state (D29).
* Budgets are measured the same way: HTML gzip at the default level with a desktop UA (D30), JS
  per route against `/` (D37). Below-the-fold islands can hydrate lazily (`src/lib/lazy-hydrate.ts`)
  and client islands must not import `@/lib/cn` (tailwind-merge) (D37).
* Admin proofs: use the admin UI, measure time to appear, restore, diff with `probe:local` and an
  admin snapshot; mind fields the UI renumbers or cannot express (D36, BC-18).

## 5. Parts (to be detailed by the lead)

* **A. Rendering**: the block registry and renderer, the HTML pass, the home with its fallback,
  root CMS pages with SEO, pause controls.
* **B. Pages**: FAQ, help centre, lead forms, stores (if confirmed), track order (if in scope).
* **C. Admin → storefront proofs** through the admin UI (restore afterwards, `probe:local` diff):
  apply the home recipe, edit, reorder, schedule and deactivate a block, publish and retire a page.
* **D. Measure**: LCP and CLS for the home at 390 (4× CPU, 150 ms RTT); JS ≤ `/` + 8 KB on content
  pages; HTML ≤ 60 KB gzip; visual baselines for the home (CMS and fallback) at 1440 and 390.

## 6. Definition of done (to be finalised)

`npm run verify`, `npm run e2e`, `npm run e2e:dev` and `npm run e2e:real` green; the budgets
above met; screenshots under `.artifacts/screens/07/`; `docs/PROGRESS.md` and
`docs/DECISIONS.md` updated; the REPORT block from 00-RULES.
