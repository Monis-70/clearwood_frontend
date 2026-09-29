# PROMPT 03 — Foundation + Brand Shell: a Real, Fast, Admin-Driven Storefront

> **Status: FINAL. Run this now.** Open a **new** chat session in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the launcher from
> [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified by the lead on 2026-09-29)**
> * Prompt 01 is done: `docs/design/` (6 files) and `docs/DECISIONS.md` (D1–D10).
> * Prompt 02A is done: backend branch `feat/storefront-media-contract` @ `cad49c2` (6 commits,
>   local only, not merged), clean tree.
> * Docker is running, and the local API answers `http://127.0.0.1:7181/ready`.
>
> **Two parts, one hard checkpoint.** Part A (engineering foundation) must be complete, green and
> committed before Part B (design system, brand shell, product card) starts. If the session runs
> short, stop at a green commit, write the exact next step in `docs/PROGRESS.md`, and end with the
> REPORT marked **PARTIAL**. The owner resumes with:
> `Resume: read docs/PROGRESS.md, then continue docs/prompts/03-foundation.md from the first unfinished task.`
>
> This prompt merges the reviewer's "Phase 03" brief with the lead's plan. The old Prompt 04
> (design system and shell) is now **Part B**.

You are the storefront's lead engineer **and** its design-system owner. You have shipped premium
e-commerce on Next.js before, and you care equally about how the site looks, how it renders and
how it behaves when something fails. At the end of this session, the owner should be able to open
`http://localhost:3001`, see a calm, premium, cream-first ClearWood shell whose every word, link,
price and image comes from the admin, and trust that the engineering underneath is sound.

## The three standards (binding; judge every file against them)

### Engineering standard

* **Nothing is hardcoded that the admin can change.** Every word, price, link, image, threshold,
  menu and contact detail comes from the API at runtime (RULES §3.1). Static code may contain only
  routes, components, layout rules, design tokens, rendering logic and UI/system-state copy.
* **Every layer is proven against the real local backend**, not against a mock written to agree
  with itself. Mocks are for tests; claims need a real response.
* **Types come from the backend** through the vendored contracts. No hand-written DTO, no `any`, no
  `as` to silence the compiler.
* **One module per job**: one config module, one server client, one browser client, one error
  registry, one media resolver, one query serializer. If two files can answer the same question,
  they will eventually disagree.
* **Failure is designed, not discovered.** Every client path has a defined, tested behaviour for
  offline, timeout, 429, 5xx, 4xx and a malformed payload.
* **Development never touches production.** Local backend only (§2). A gate fails the build if a
  production host appears in code, config or tests.
* **Every non-obvious decision is recorded** in `docs/DECISIONS.md` with the evidence that settled
  it. "It works" is not evidence; a measurement or a quoted response is.

### Craft standard (what "professional" means here, concretely)

1. **`docs/design/DESIGN_LANGUAGE.md` is law.** Token names and values, type scale, spacing, grid,
   component specs: implement them literally. If something is missing or contradictory, decide
   once, record it in `DECISIONS.md`, and amend `DESIGN_LANGUAGE.md` with a changelog line. Never
   improvise per component.
2. **Cream-first discipline.** Ivory page, cream bands, oat image panels, ink text, one clay
   accent. No borders or shadows on content; hairlines in sand only where specified; shadows only
   on overlays.
3. **Typography carries the brand.** Fraunces only for display; Inter for everything else; body
   measure 60–75ch; tabular numerals for prices; `text-wrap: balance` on headings and `pretty` on
   paragraphs; no faux bold or italics.
4. **Rhythm.** Only scale values for spacing. Sections use the documented rhythm. Everything
   aligns to the container grid; icons are optically aligned with text.
5. **Images.** Every frame reserves its space (`aspect-ratio`, intrinsic `width`/`height`).
   Nothing is stretched or upscaled. `srcset`/`sizes` come from one layout table. One LCP
   `priority` image per page. Hover images exist only for fine pointers.
6. **Motion.** Transform and opacity only, with the RULES §7 tokens. Nothing moves on load except
   one subtle reveal. Everything is reduced or removed under `prefers-reduced-motion`. No
   animation libraries. Scroll handlers are passive and rAF-throttled.
7. **Every interactive element has designed states**: hover, `:focus-visible` (clay ring),
   active, disabled, loading. Never browser defaults.
8. **Responsive by intent, mobile first.** Each breakpoint in the D9 table is a deliberate layout,
   not a shrunken desktop. Tap targets ≥ 44 px. Safe areas respected. All 12 widths from RULES §8
   are checked for overflow.
9. **Empty or missing data** collapses or falls back to the typographic treatment (D10). Never an
   empty frame, never "coming soon", never lorem ipsum.
10. **Accessibility is part of the craft**: landmarks, one `h1`, a skip link, the disclosure
    pattern for menus, focus management, contrast by token, `lang="en-IN"`.

### Rendering and performance standard

1. **Server Components by default.** A file gets `"use client"` only if it handles an event or
   needs a browser API. The REPORT lists every client island with its gzip size.
2. **Fetch once.** Settings, menus and the category tree are fetched by cached server functions
   deduplicated with React `cache()`: one call per resource per request, and cached across
   requests per RULES §8. Independent fetches run in parallel. Below-the-fold sections stream
   behind `<Suspense>` with skeletons that match their final size.
3. **No client-side fetching of anonymous content.** A fresh visit to `/` makes **zero** browser
   API calls.
4. **No prefetch storms.** Mega menu, footer and mobile-nav links use `prefetch={false}`. Only
   top-level navigation items get hover-intent prefetch. `/search` is never prefetched. (A mega
   panel with ~150 links auto-prefetching would hammer the API and its rate limits.)
5. **Lean HTML and RSC payloads.** Never pass whole DTOs to client components; pass the minimal
   props. Never inline LQIP data URIs for grid images (02A measured them inflating payloads by up
   to 80%): grids use the dominant colour, and only the LCP or hero image may use an LQIP.
6. **Fonts cause zero layout shift**: at most 2 preloads, metric-matched fallbacks.
7. **CSS**: Tailwind 4 plus CSS variables only, no runtime CSS-in-JS, container queries for
   components that live in different widths.
8. **Measure, don't guess.** Bundle sizes per route, LCP/CLS, HTML weight, API calls per render:
   numbers go in the REPORT.

## 0. Read first (binding)

1. `docs/prompts/00-RULES.md`, all of it.
2. `docs/STOREFRONT_MASTER_UNDERSTANDING.md` §4, §9, §10, §13, §16–§22.
3. `docs/STOREFRONT_BLUEPRINT.md` §D (API map), §I (header), §J (footer), §K (card), §Q (SEO),
   §T (topology and caching), §Y, Appendix 1–2.
4. **The Prompt 01 outputs (normative):**
   * `docs/design/DESIGN_LANGUAGE.md`: all of it. Part B implements §1–§5.7, §5.10–§5.17,
     §6.1–§6.2, §7, §8, §10–§14.
   * `docs/design/PAGE_BLUEPRINTS.md` §1 (header), §2 (footer), §3b (home fallback), §11 (matrix).
   * `docs/design/MEDIA_BRIEF.md` (which rendition fills which slot) and
     `docs/design/ADMIN_CONTROL_MAP.md` (which admin screen feeds which field).
   * `docs/DECISIONS.md` D1–D10 (binding) and `docs/design/REFERENCE_ANALYSIS.md` (the 10
     principles).
5. The backend change record: `C:\Users\mansuri.268\Desktop\clearwood-backend-repo\docs\PROJECT_CONTEXT.md`
   §51 (the media contract, with measurements). Read other repos with `read_file` and `git grep`.
6. **Admin reference implementations** (study, don't copy blindly):
   `admin_clearwood/scripts/contracts/{sync,check}.mjs`,
   `admin_clearwood/src/lib/api/{client,transport,endpoints,error-messages}.ts`,
   `admin_clearwood/scripts/bundle-report.mjs`, `admin_clearwood/vitest.config.mts`,
   `admin_clearwood/playwright*.config.ts`.

## 1. What is already true (verified; don't rediscover it)

| # | Fact | Consequence for this session |
| --- | --- | --- |
| 1 | The local stack runs the backend from the `clearwood-backend-repo` working tree, now on `feat/storefront-media-contract` @ `cad49c2` | Vendor contracts from that commit, and record branch and "unmerged" in the manifest |
| 2 | `ProductCardDto` has `image` (PRIMARY) and `hoverImage` (first generic HOVER, or `null`). Card renditions are SMALL 320, MEDIUM 640 and **SQUARE**. SQUARE is `min(w,800)` × `min(h,800)`, cropped by saliency, **ignoring the focal point**; for product images (≥ 1024 px) it is 800×800 | The card uses SQUARE for its 1:1 frame; the resolver checks the real width and height |
| 3 | Every CMS media object has an absolute `url` on the original and on every `sources[]` entry (BC-1) | CMS images get responsive `srcset`s |
| 4 | 17 references that used to be ID-only now carry an image object beside the ID (BC-3): category landing and detail banners, landing children and tree icons, collection image and banners, banner placements (and HERO_SLIDER banners), swatch images on cards, facets and options, navigation icons, store images, testimonial avatars. The image shape is `PublicImageDto` = `ProductImageDto` | Take the exact field names from the vendored types, never from this table |
| 5 | Still ID-only: the SEO `ogMediaId` (`seo.og_default_media_id`), FAQ and help category icons, testimonial photos, public brand logos outside CMS pages | Omit those images (no `og:image` yet) |
| 6 | `/content/banners` is **not cached** by the backend | The storefront's server cache must cache it (CMS TTL) |
| 7 | Local seed: every demo product has a HOVER image (synthetic colour blocks); seeded categories and collections have **no** media set, so their image fields are `null`; the seeded hero banners have images | `null` is expected there. To prove category or collection imagery, set it through the local admin API (§B16) |
| 8 | The admin UI has **no field** for category or collection media, or for swatch images, and store photos are a raw ID text box. `site.usp_lines` is now writable through `PUT /admin/content/settings` (BC-10), but the admin form still shows it as read-only | For proofs, use the admin UI where a field exists, otherwise the local admin API, and say which |
| 9 | Product `description`, `careInstructions` and `manufacturingNote` are plain text. CMS rich text, help bodies and FAQ answers are HTML, sanitised by the backend on write | No HTML rendering is needed in this session |
| 10 | A card's fallback `url` is the **original upload** (it can be several MB) | Never a `srcset` candidate |
| 11 | Until backend change BC-5 (Prompt 02B) ships, every server-side fetch in production comes from one IP and shares the global limit of 120/min | Cache hard, and never create request storms |
| 12 | Local stack: API `127.0.0.1:7181`, Redis `127.0.0.1:6381` with key prefix `cwlocal:`, media at `http://localhost:7181/media/...`, `CORS_ORIGINS` doesn't include `:3001` yet, and rate limits are relaxed (100/600) | Never tune UX to local limits |

## 2. Environment and API configuration (decided)

The reviewer asked for one central, environment-driven API configuration with no URLs scattered
through the code, and production values only in deployment env. That is exactly this design:

| Variable | Scope | Local value | Purpose |
| --- | --- | --- | --- |
| `CLEARWOOD_API_ORIGIN` | server | `http://127.0.0.1:7181` | the only API origin; `/api/v1` is appended in one place |
| `CLEARWOOD_MEDIA_ORIGINS` | server (CSP) | `http://localhost:7181` | feeds CSP `img-src` only; never used to build URLs |
| `NEXT_PUBLIC_SITE_URL` | both | `http://localhost:3001` | canonical and Open Graph base |
| `CLEARWOOD_REVALIDATE_SECRET` | server | random, ≥ 32 chars | protects `POST /_cw/revalidate` |
| `CLEARWOOD_INTERNAL_TOKEN` | server | unset until 02B | the SSR rate-limit header (BC-5) |
| `CLEARWOOD_PREVIEW_TOOLS` | server | `1` | enables `/_cw/*` in a local production build; never set in real production |

* **The browser always calls the relative `/api/v1`** (same origin). In development a Next
  rewrite forwards `/api/:path*` to `CLEARWOOD_API_ORIGIN`; in production nginx does it (Option A),
  or a rewrite does (Option B).
* **Do not create `NEXT_PUBLIC_CLEARWOOD_API_URL`.** A browser calling the API origin directly would
  break host-only cookies (`cw_cart`, `cw_cus_*`), make the readable CSRF cookie invisible to the
  page, add CORS preflights, and bake an API host into the JavaScript bundle. Same origin meets the
  reviewer's goal (one config, env-only production values) without those costs. Record this in
  `DECISIONS.md`.
* **Config lives in one server-only module**, `src/lib/config.ts`. It parses and validates env
  with zod at startup and fails fast with a clear message.
* **No production during development**: in development and test, the config refuses a
  non-loopback `CLEARWOOD_API_ORIGIN` unless `CLEARWOOD_ALLOW_REMOTE_API=1` is set explicitly. Gate
  G-G (task A13) fails if a production host (`clearwoodfurnitures.shop`) appears anywhere except as
  a comment in `.env.example`.
* `.env.example` documents every variable with its production meaning; `.env.local` holds the local
  values and is git-ignored.

---

## Part A — Engineering foundation

Commit after each task once its gates pass (conventional commits).

### A0. Local backend check (before any code)

1. From `C:\Users\mansuri.268\Desktop\admin_clearwood`: `.\local-stack\stack.ps1 status`. Confirm
   the backend checkout is `feat/storefront-media-contract` @ `cad49c2`
   (`git -C C:\Users\mansuri.268\Desktop\clearwood-backend-repo log -1 --oneline`).
2. Restart the backend (`.\local-stack\stack.ps1 backend`, in an async terminal) so it serves that
   commit.
3. **Clear the local API cache** so no old-shape response is served: delete only the keys under the
   local prefix `cwlocal:` in the Redis container on `127.0.0.1:6381` (the service is defined in
   `local-stack/compose.yaml`; run `redis-cli --scan --pattern 'cwlocal:*'` piped to `redis-cli
   unlink` **inside** the container). Never touch any other Redis.
4. `GET http://127.0.0.1:7181/ready` must return `ready`. Spot-check four responses by hand: a
   24-card `GET /api/v1/catalog/products`, `GET /api/v1/content/home?device=DESKTOP`,
   `GET /api/v1/navigation/MAIN` and `GET /api/v1/settings/public`.
5. **If the backend is down or unhealthy, report it and stop.** Never switch to production.

### A1. Repository hygiene

* `git init`. `.gitattributes`: `* text=auto eol=lf`. Then run `git add --renormalize .` (the docs
  are CRLF today).
* **Edit** the existing `.gitignore` (it already lists `.research/`; don't recreate it). Add
  anchored patterns: `/node_modules`, `/.next`, `/out`, `/coverage`, `/.artifacts`,
  `/playwright-report`, `/test-results`, `/.env`, `/.env*.local`. Keep `.env.example`.
* `.editorconfig`; Prettier 3.9.9 with `prettier-plugin-tailwindcss`.
* First commit: the existing `docs/` only.

### A2. Scaffold (exact versions, identical to the admin)

* **Install with `$env:NODE_OPTIONS="--use-system-ca"` and `--save-exact`**, and verify the native
  binaries exist afterwards (RULES §10).
* **Runtime**: `next` 16.3.6, `react` and `react-dom` 19.3.0, `zod` 3.25.76, `radix-ui` 1.6.7,
  `lucide-react` 1.48.0, `clsx` 2.1.1, `tailwind-merge` 3.7.0, `react-hook-form` 7.88.0,
  `@hookform/resolvers` 5.9.1, `@fontsource-variable/inter` 5.3.0 and
  `@fontsource-variable/fraunces` (pin the current 5.x and record it). **TanStack Query waits** for
  its first consumer (Prompt 09).
* **Dev**: `typescript` 5.9.3, `tailwindcss` and `@tailwindcss/postcss` 4.3.3, `eslint` 9.39.5,
  `eslint-config-next` 16.3.6, `prettier` 3.9.9, `prettier-plugin-tailwindcss` 0.8.1, `vitest`
  5.0.2, `jsdom` 30.1.1, `@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2,
  `@testing-library/user-event` 14.6.7, `@testing-library/jest-dom` 7.0.1, `msw` 2.15.0,
  `@playwright/test` 1.63.0, `@axe-core/playwright` 4.13.0, `axe-core` 4.13.0, `tsx` 4.23.15,
  `@types/node` 24.13.6, `@types/react` and `@types/react-dom` 19.3.0. Node engine `>=24`.
* **Scripts**: `dev` (`next dev -p 3001`), `build`, `start` (`next start -p 3101`), `typecheck`,
  `lint` (`--max-warnings 0`), `format`, `format:check`, `test`, `e2e`, `e2e:real`,
  `contracts:sync`, `contracts:check`, `coverage:check`, `probe:local`, `bundle:report`, `gates`,
  and `verify` (every gate, in order).
* **`next.config.ts`**: `reactStrictMode`, `poweredByHeader: false`, `images.unoptimized: true`
  (the backend makes renditions), `output: 'standalone'`. Dev rewrites for `/api/:path*`,
  `/robots.txt`, `/sitemap.xml`, `/sitemap-:section.xml`, `/health` and `/ready` to
  `CLEARWOOD_API_ORIGIN`.
* **Security headers**: `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`, HSTS in
  production only. The CSP strategy is decided by spike A10(d).

### A3. Contracts

* Port the admin's sync and check scripts.
* Vendor `clearwood-backend-repo/shared/src/**` into `src/contracts/shared/` (read-only), plus
  **only the non-admin routes** of the route inventory into `contracts/route-inventory.json`.
* `contracts/manifest.json` records the commit (`cad49c2`), the branch, `merged: false`, the dirty
  flag and a sha256 per file. `contracts:check` fails on any drift. Path alias
  `@shared/*` → `src/contracts/shared/*`.
* When 02B lands, re-sync; the check will say so.

### A4. Local contract probe, endpoint registry, coverage gate

* **`scripts/probe-local.ts`** (`npm run probe:local`) refuses any non-loopback origin, calls the
  public endpoints and prints one row per field: **endpoint · field · present / null / MISSING ·
  count**. `MISSING` (absent from the payload) fails the probe; `null` is reported, not failed. It
  covers:
  * a 24-card listing: `image`, `hoverImage`, a SQUARE source on each image, swatch images;
  * facets and PDP options: swatch images;
  * `/catalog/products/{slug}/gallery`: the roles present;
  * `/content/home`: absolute `url` on each original and every `sources[]` entry;
  * category landing (banners, children icons), the tree (icons), collections list and detail
    (image, banners);
  * `/content/banners` for each placement (`media`, `mobileMedia`), `/content/stores` (images),
    `/content/testimonials` (avatar), `/navigation/*` (icons);
  * `/settings/public`, including `site.usp_lines` as a real array.
* **`src/lib/api/endpoints.ts`** declares every endpoint the storefront will ever call: method,
  path template, `auth` (`pub`, `opt` or `cus`), CSRF, idempotency, rate-limit name, cache TTL and
  tags. Take the list from blueprint §D.
* **`scripts/check-coverage.ts`** fails when an entry is missing from the inventory, its flags
  disagree with the inventory, or it references a forbidden route (`/admin`, `/webhooks`,
  `/me/orders/*/returns*`). Unit-test it with a deliberately bad entry.

### A5. Config and the server client

* `src/lib/config.ts` as in §2.
* `src/lib/api/server.ts` (`import 'server-only'`):
  * base URL from config; **never** sends cookies or `Authorization`; sends `x-request-id`, and
    `x-cw-internal` only when the token is set;
  * 8 s timeout with `AbortSignal`; one retry for idempotent GETs on network errors, 502, 503 and
    504 (with jitter); never retries 4xx or 429;
  * unwraps the envelope into `{data, meta}`, or throws a typed `ApiError` (status, code, message,
    details, traceId); `getOrNull()` for expected 404s;
  * a deterministic query serializer: arrays as CSV, booleans as `true`/`false`, `undefined`
    dropped, keys sorted;
  * caching per spike A10(a), with the TTLs and tags from RULES §8, and React `cache()` dedupe
    within a request;
  * CMS calls send an explicit `device`;
  * **a per-request API call counter** (dev and preview only), visible on `/_cw/status`.
* Tests: serializer, envelope parsing, typed errors, timeout, the retry policy, and "no cookie
  header ever".

### A6. The browser client

* `src/lib/api/browser.ts`: relative `/api/v1`, `credentials: 'same-origin'`, `cache: 'no-store'`.
* `X-CSRF-Token` from `cw_cus_csrf` on mutations when that cookie exists; guests need none.
* An `Idempotency-Key` helper: one key per logical attempt, reused on retry.
* Retries: a GET once on network, 502, 503 or 504 errors; never mutations, 4xx or 429. Parse
  `RateLimit-*` and `Retry-After`.
* **The customer session state machine (D6) moves to Prompt 09**, where its first consumer (cart
  and wishlist) lives and can be tested end to end. Record this in `DECISIONS.md`.

### A7. Error registry (never show raw backend text)

`src/lib/api/errors.ts` maps every case to calm customer copy, a recovery action, and the traceId
shown as a reference:

| Case | Customer experience |
| --- | --- |
| 400 / 422 | field-level messages from `details`, mapped through the registry |
| 401 | "Please sign in again" (the session flow comes in 09/10) |
| 403 | "You don't have access to this" |
| 404 | the branded not-found page |
| 409 | "This changed while you were here" plus a refresh action |
| 413 / 415 | "That file is too large" / "That file type isn't supported" (the storefront has no uploads today; mapped for completeness) |
| 429 | "Too many requests, please wait N seconds" (uses `Retry-After`) |
| 500 / 502 / 503 / 504 | "Something went wrong on our side" plus a retry |
| timeout | "This is taking longer than usual" plus a retry |
| offline | an offline banner; actions wait for reconnection |

Raw server text appears **only** for an allow-list of safe fields (the coupon message, a payment
method's `unavailableReason`, a delivery message). Test every row.

### A8. The media resolver (the only code that reads media shapes)

* **Inputs**: `ProductImageDto` / `PublicImageDto`, gallery items (with role), and CMS media
  (BC-1 shape).
* **Output**: one `ResolvedImage`: `alt`, `width`, `height`, `placeholderColor`, optional `lqip`,
  `focal`, sources grouped by format (AVIF, then WebP, then the source format), and a fallback
  `src`.
* **Frame-aware candidates.** The caller passes the frame ratio (1:1 card, 4:5 tile, hero). Keep a
  candidate only if its real aspect ratio is within ±2% of the frame, plus any `cover` rendition
  that matches the frame (SQUARE for 1:1). Order by width and dedupe. A 3:2 MEDIUM must never be
  offered to a square frame, where it would look soft.
* **Never** offer a card or gallery original `url` as a candidate (fact 10). The fallback `src` is
  the largest source-format candidate ≤ 1024 px.
* **Placeholders**: `placeholderColor` always (`dominantColorHex`, else the oat token); `lqip` only
  when the caller asks for it (LCP or hero).
* A `null` or ID-only reference returns `null` and logs one development warning through a single
  logger.
* **Tests**: 100% branch coverage, including a test that fails if any resolver path builds a URL
  by concatenation.

### A9. URL and format helpers

* `src/lib/urls.ts`:
  * `productPath`; `categoryPath(slug)` (never from a navigation item's `url` for CATEGORY items);
  * `collectionPath`, `pagePath`, `helpArticlePath`;
  * `absoluteUrl` from `NEXT_PUBLIC_SITE_URL`;
  * `navItemHref(node)`: CATEGORY → `categoryPath`, COLLECTION → `collectionPath`, LEAD_FORM →
    none (opens the enquiry dialog), URL and PAGE → `url`.
* `src/lib/format/`: `formatINR` from the vendored `money.ts`; mm to cm and inches; dates in IST
  through `Intl` with a fixed `en-IN` locale (no server/client hydration differences); plurals.
* Tests for both.

### A10. Spikes (write each outcome in `DECISIONS.md` and keep the winning code)

Verify every Next.js 16 API against the official docs (`fetch_webpage` on nextjs.org) for the
installed version before relying on it.

* **(a) Caching**: Cache Components (`"use cache"`, `cacheLife`, `cacheTag`) versus
  `fetch(..., {next: {revalidate, tags}})`. Prove on a test route that the TTL is honoured, tag
  revalidation works, and nothing personal is cached. Pick one.
* **(b) `proxy.ts`** (Next 16's name for middleware; confirm in the docs):
  * a cookie-free device class from the user agent, **without** making every page dynamic
    (choose between a rewrite to a device segment and a dynamic hole for the announcement only;
    measure);
  * a 301 from `/c/:slug` to `/:slug`.
* **(c) `POST /_cw/revalidate`**: secret header, a tags array, never under `/api`.
* **(d) CSP strategy**: a nonce-based strict `script-src` (which forces dynamic rendering; measure
  the cost) versus `'self'` plus hashes or `'unsafe-inline'` for scripts, with every other
  directive strict: `default-src 'self'`; `img-src 'self' data: blob:` plus the media origins;
  `connect-src 'self'`; `font-src 'self'`; `frame-src` limited to the backend's iframe allow-list
  (www.youtube.com, youtube.com, www.youtube-nocookie.com, player.vimeo.com);
  `frame-ancestors 'none'`; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`. Apply
  the CSP per mode, since a strict one breaks `next dev`.
* **(e) The ₹ glyph** (U+20B9) renders from the chosen font subset.

**Moved out of this session**: `%2F` order numbers go to Prompt 10, the `PriceBreakdown` sample to
Prompt 09, and the session core to Prompt 09.

### A11. Wire the local stack

* In `admin_clearwood\local-stack\stack.ps1`, add `http://localhost:3001,http://localhost:3101` to
  `CORS_ORIGINS`. It's the only admin file you may touch. **Don't commit it**; show the diff in
  the REPORT.
* Restart the backend, then prove that a GET through the rewrite works, and that a **guest**
  `POST /api/v1/cart/items` (with an Idempotency-Key) issued from a page on `http://localhost:3001`
  succeeds without a 403 `CORS_ORIGIN_NOT_ALLOWED`.

### A12. Test infrastructure and `/_cw/status`

* **Vitest**: node and jsdom projects, Testing Library, MSW with `onUnhandledRequest: 'error'` and
  handlers typed from the vendored DTOs, and an axe helper.
* **Playwright**, two configs, Edge channel, desktop 1440×900 plus Pixel 7:
  * **fake API**: a small, contract-faithful server that returns fixture envelopes;
  * **real**: the local stack at `:7181`, the storefront production build at `:3101`.

  Both share fixtures that **fail the test** on:
  * any console error or warning, and any React hydration warning;
  * any network request to a host other than `localhost` or `127.0.0.1`;
  * horizontal overflow (`scrollWidth - documentElement.clientWidth > 0`) at any of the 12 target
    widths.
* **`/_cw/status`** (development, or `CLEARWOOD_PREVIEW_TOOLS=1`; otherwise 404): API
  reachability, `/version` drivers, the pinned contract commit, which menus exist, the settings
  key count, the cache mode, the device class, and the last requests with their API call counts.
* **Bundle budget script**: initial JS per route (gzip) ≤ 150 KB for catalog and CMS routes, CSS
  ≤ 35 KB.

### A13. Gates (each proved able to fail)

Scripts under `scripts/gates/`, all wired into `verify`. For each one: introduce the violation,
watch it go red, revert, and quote both runs in the REPORT.

| # | Gate | Fails when |
| --- | --- | --- |
| G-A | No hardcoded business content | a source file outside tests and fixtures contains a rupee amount, a phone number, a GSTIN, an email address, or a category or product slug from the demo seed |
| G-B | No invented media URL | any file outside `src/lib/media/` builds an image URL by concatenation, or reads `path` or a media ID to make one |
| G-C | No forbidden route | the registry or any source file references `/admin`, `/webhooks` or `/me/orders/*/returns*` |
| G-D | Server purity | a server module imports the browser client, or passes a `Cookie`, `credentials` or `Authorization` to the server client |
| G-E | Contract drift | `contracts:check` finds a vendored file that differs from the pinned commit |
| G-F | No escape hatches | a non-test source file contains `: any`, `as any`, or `@ts-expect-error` without a one-line reason |
| G-G | No production host | `clearwoodfurnitures.shop` appears in `src/`, `scripts/`, `tests/` or any config (only `.env.example` comments are allowed) |

### Checkpoint A (all must be true before Part B)

`npm run verify` is green, both e2e smokes are green, `probe:local` shows no `MISSING`, every task
is committed, and `docs/PROGRESS.md` says "Part A complete".

---

## Part B — Design system, brand shell, product card

**Backend support for this part** (re-verify each row with `probe:local`, then build):

| UI | Source | Notes |
| --- | --- | --- |
| Announcement | `GET /content/announcement` | device from the user agent; dismissible |
| Utility bar | `GET /navigation/TOP_BAR` + settings | desktop ≥ 1024 |
| Primary navigation and mega panel | `GET /navigation/MAIN` | category links from `categorySlug`; LEAD_FORM items have no URL |
| Mobile navigation | `GET /navigation/MOBILE` (404 today), falling back to MAIN | |
| Footer columns | `GET /navigation/FOOTER_PRIMARY` (grouped or flat), plus MAIN groups for "Shop" | both shapes must render well |
| Footer legal row | `GET /navigation/FOOTER_SECONDARY` | |
| Contact, hours, socials, selling points | `GET /settings/public` | prefer the admin-editable keys (RULES §4) |
| Stores teaser | `GET /content/stores` | render what exists; images now resolved |
| Footer image panel | `GET /content/banners?placement=FOOTER` → `media` | the slot collapses when absent |
| Home: category index | `GET /catalog/categories/tree` → icon image when set | typographic 4:5 tiles otherwise (D10) |
| Home: product rails | `GET /catalog/new-arrivals`, `/catalog/best-sellers` | each hidden when empty |
| Enquiry dialog | `POST /enquiries` | the form key comes from the LEAD_FORM item; honeypot `website`; no upload |

### B1. Tokens

`src/app/globals.css`, with Tailwind 4 `@theme` plus CSS variables, **exactly** from
`DESIGN_LANGUAGE.md` §1–§2. Add a unit test that recomputes the WCAG ratio of every pair in the §14
contrast table and fails below the documented value.

### B2. Fonts

Fraunces Variable and Inter Variable through `next/font/local`, from the `@fontsource-variable`
files. Subset to Latin, Latin Extended and ₹. `display: swap`, metric-adjusted fallbacks
(`size-adjust` and the ascent/descent overrides), at most 2 preloads. Measure that the font swap
causes zero CLS, and stay within the font budget (RULES §8).

### B3. Layout primitives

`Container` (the §2.1 widths), `Section` (the §6.1 rhythm and background bands), `Grid` (columns
and gutters per the §2.2 table), `Stack`/`Cluster`, `VisuallyHidden`, `SkipLink`, `LiveRegion`.
**One `sizes` helper per image slot**, derived from the §2.2 table, is the single source of every
`sizes` attribute.

### B4. UI primitives (each with component tests and axe)

* **Controls**: Button (the §5.11 variants and sizes, `loading`, `aria-disabled`), IconButton,
  link styles, TextField, Select, Checkbox, Radio (§5.12).
* **Display**: Chip and Badge (§5.13; the API colour is used only when it is AA-safe), Price
  (paise to ₹ through `formatINR`, compare-at, savings only when allowed), Skeleton (§5.16; static
  tint).
* **Overlays**: Dialog and Drawer/BottomSheet (Radix, lazy-loaded, with a scroll lock that causes
  no layout shift; §5.14), minimal Toast and live regions (§5.15).
* **Structure**: Accordion (native `<details>`), and Icon (lucide at the §1.6 stroke).

### B5. `ResponsiveImage`

* Builds on A8: a `<picture>` with a source per format, `srcset` from frame-aware candidates, and
  `sizes` from the slot helper.
* Intrinsic `width`/`height`, `aspect-ratio`, the placeholder colour as background, and
  `object-position` from the focal point.
* Lazy by default. `priority` gives eager loading and `fetchpriority="high"`, used by **one**
  image per page.
* A fade-in after `decode()`, removed under reduced motion.
* Art direction (`<source media>` for the DESKTOP and MOBILE renditions) is ready for Prompt 07's
  hero.

### B6. Header (server shell with tiny client islands; DESIGN_LANGUAGE §5.1–§5.4, D3)

* **Announcement**: rendered on the server. Dismissal is stored in `localStorage` by announcement
  id and applied by a tiny pre-paint inline script, so dismissing causes **no layout shift and no
  hydration mismatch**.
* **Utility bar** (≥ 1024): TOP_BAR items, plus phone and WhatsApp from settings.
* **Main bar**:
  * a **provisional wordmark** component, the single swap point for the real logo;
  * primary navigation from MAIN;
  * a search trigger linking to `/search` (the typeahead comes in 08);
  * wishlist, account and cart as plain links with **no counts** until 09/10 (these routes may
    404 in development until then; never in a production release).
* **Sticky behaviour**: condenses on scroll down and reveals on scroll up, with transforms only
  (a passive, rAF-throttled listener, or CSS scroll-driven animation with a fallback).
* **Mega panel** (the WAI-ARIA disclosure pattern, not `role="menu"`):
  * its HTML is rendered on the server, so opening it fetches nothing;
  * it opens on click or on hover intent (150 ms in, 300 ms grace out); Esc and a click outside
    close it, and focus returns to the trigger;
  * layout per §5.4: groups by `menuColumn`, the first N children plus "View all", All Products,
    the New Arrivals highlight, and Contract Based Work;
  * LEAD_FORM items open the enquiry dialog;
  * links use `prefetch={false}`.

### B7. Mobile navigation (§5.5)

A drawer with drill-down panels from MAIN (MOBILE falls back to MAIN): a search entry, account,
track order, help, phone and WhatsApp. Focus trap, back buttons, safe areas, `prefetch={false}`.

### B8. Footer (§5.6, D4, PAGE_BLUEPRINTS §2; entirely data-driven)

* **Brand block**: wordmark, the selling points from `site.usp_lines`, and a short plain-text
  statement from settings. If PAGE_BLUEPRINTS asks for CMS HTML here, render the plain-text source
  now and leave HTML to Prompt 07.
* **FOOTER_PRIMARY columns**: top-level items with children become headed columns; a flat menu
  becomes one column. Both shapes must look intentional.
* **Shop column** from the MAIN groups.
* **Contact**: phone, WhatsApp, email, address, hours, GSTIN display.
* **Visit us** (stores) and **socials** (configured ones only).
* **Image panel** from the FOOTER banner when its media resolves; otherwise the layout stays
  complete, with no empty frame.
* **Legal row** from FOOTER_SECONDARY, plus © year and `site.name`.
* **Mobile**: columns become accordions.

### B9. WhatsApp button and the enquiry form

* **WhatsApp button**: built from `site.whatsapp_number` (falling back to `site.whatsapp`); hidden
  when no number is set; respects safe areas; has an accessible name.
* **`EnquiryForm(formKey, context?)`** (§5.17): the fields from the vendored enquiry schema, the
  hidden honeypot `website`, and a consent line linking `/privacy-policy`. react-hook-form and zod
  are loaded only with the dialog. Success shows the `reference`; a 422 maps to fields; a 429 gets
  a friendly message.
* The enquiry dialog is reused by MAIN's lead-form items now, and later by SERVICE categories (05)
  and the LEAD_FORM_CTA block (07).

### B10. `ProductCard` and `ProductGrid` (§5.7, §5.10, D1)

* **Frame**: 1:1 on an oat panel with the dominant colour, a SQUARE-aware `srcset` through A8,
  and `sizes` from the card helper.
* **Hover** (desktop only, zero JavaScript): stack the hover image in a `<picture>` whose only
  `<source>` has `media="(hover: hover) and (pointer: fine)"` and whose `<img>` fallback is a
  1×1 transparent data URI, so **touch devices never download hover images**. Crossfade with
  opacity on hover and `:focus-visible`. Without a hover image, use the 1.03 scale. Under reduced
  motion, no crossfade and no scale.
* **Content**:
  * at most 2 badges;
  * the primary category as an eyebrow;
  * the name, clamped to 2 lines;
  * the price with tabular numerals, compare-at and savings;
  * the made-to-order line from `isMadeToOrder` and `leadTimeDays` (§5.10);
  * swatches: up to 4 plus "+N", stock-aware, using the swatch image when present and
    `colorHex` otherwise.
* **Not on the card**: ratings (the count is 0), and the wishlist heart until Prompt 09.
* **Linking**: the whole card is one link with one accessible name.
* **`ProductGrid`**: the §2.2 columns (2 / 3 / 4), using container queries.

### B11. System pages and loading

* **`not-found`**: a search box, root categories, contact.
* **`error` and `global-error`**: calm copy, a retry, and the traceId as a reference.
* **Offline**: a banner.
* **Loading**: route-level `loading.tsx` skeletons that match the final layout exactly (no CLS).

### B12. SEO foundation

* **Root metadata**:
  * a title template from `seo.default_title_template` and the default description;
  * `metadataBase` from `NEXT_PUBLIC_SITE_URL`, and an absolute canonical on every page;
  * Open Graph `title`, `description`, `site_name` and `locale` (no `og:image` until the OG media
    stops being ID-only, fact 5);
  * robots per environment (`noindex` outside production).
* **Structured data**: Organization and WebSite (with a SearchAction to `/search?q=`) JSON-LD from
  settings.
* **Breadcrumbs**: a component that emits BreadcrumbList JSON-LD, ready for Prompt 05.
* **`/robots.txt` and `/sitemap.xml`** load through `:3001` via the rewrite.

### B13. The home page for now (honest, dynamic, no invented sections)

Implement only the parts of the PAGE_BLUEPRINTS §3b fallback that this foundation can already
power, exactly as specified there:

* the typographic hero (first `site.usp_lines` entry, the home `seo.description`, two CTAs);
* "Shop by category" (typographic 4:5 tiles from the tree, or the icon image when set);
* "Why ClearWood" (`site.usp_lines`);
* New arrivals and Best sellers grids, each hidden when empty.

Services, FAQs, the enquiry close and the CMS composition come in Prompt 07. Category and product
links may 404 until Prompts 05 and 06; record that.

### B14. `/_cw/design` (development or preview tools only)

Every token, the type scale, every primitive in every state, and the header and footer variants.

### B15. `/_cw/proof`: the admin → storefront proof board (development or preview tools only)

For 3 real products, show the raw API values next to the rendered `ProductCard`:

* name, subtitle and price;
* the primary and hover image URLs, and **which candidate the browser chose** (`currentSrc`);
* the gallery order from `/gallery`, the primary category, collections, and the featured flag.

Also show: the announcement text, MAIN's top items, the footer columns, one CMS image (a hero
banner), one category with its banner set, one store image and one swatch image.

### B16. Admin → Backend → Storefront proof (no mocked JSON)

Change each item in the **local** admin, then show the storefront reflecting it (after the TTL, or
immediately through `/_cw/revalidate`). Use the admin UI where a field exists and the local admin
API otherwise, and say which:

* **Product**: name, subtitle, price, primary image, hover image, gallery order, category
  assignment, collection membership, featured flag.
* **Content**: the announcement text; `site.contact_phone`; `site.usp_lines` (admin API,
  BC-10).
* **Navigation**: add a child under a MAIN group. Also apply the Prompt 01 footer data fix
  (DECISIONS D4): FOOTER_PRIMARY grouped into two parents with correct links and item types, and
  FOOTER_SECONDARY pointing at the real policy slugs.
* **Imagery with no admin field**: set a category banner and a collection banner through the
  admin API, using existing media library IDs.

Record before and after for each (see B17 for the image budget). Afterwards, **restore the product
edits** so later sessions see the seed as-is, and **keep** the footer and menu data fix (it is the
recommended owner change; local only).

### B17. Visual review (under the image budget)

* **Capture** with Playwright at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812,
  into `.artifacts/screens/03/`: `/`, `/_cw/design`, the mega panel open, the mobile drawer two
  levels deep, the full footer (desktop and mobile), `/_cw/proof`, the 404 page, and the B16
  before/after pairs.
* **The image budget is a hard platform limit** (a chat request fails above 20 images). Tile the
  captures into contact sheets (reuse the approach in `.research/_tools/contactsheet.mjs`).
  **View at most 10 images in the whole session, and at most 2 per message.** Write what you saw
  into `.artifacts/screens/03/NOTES.md` immediately after each view, and never reopen an image.
* **Judge against `DESIGN_LANGUAGE.md` and REFERENCE_ANALYSIS's 10 principles**:
  * premium feel and cream dominance;
  * rhythm, hierarchy and alignment;
  * focus visibility;
  * no template or dashboard feel, and not a Globus clone.

  Fix genuine issues, then list what you found and what you fixed.

### B18. Performance measurement (production build against the local API)

* **Build and run**: `next build`, then `next start -p 3101` with `CLEARWOOD_PREVIEW_TOOLS=1`.
* **Bundles**: the bundle report (initial JS per route, CSS, fonts) against the budgets.
* **Page weight**: the HTML size of `/`.
* **Vitals**: LCP and CLS on `/` at 390×844 and 1440×900, plus TBT. Use Lighthouse (pointing
  `CHROME_PATH` at Edge) if it installs behind the proxy; otherwise measure with
  `PerformanceObserver` in Playwright, and say which.
* **API calls**:
  * server calls per render of `/` (at most 3 beyond the cached layout data);
  * browser calls on a fresh visit to `/` (target 0);
  * no network request to a non-local host.

### Checkpoint B

Everything in §3 is proven.

---

## 3. Definition of done (every item proven, not asserted)

| Requirement (the reviewer's list plus ours) | Proof |
| --- | --- |
| Local API connected; no production calls | `probe:local` output; the e2e network-host guard; gate G-G |
| The API client works | unit tests plus the real-stack e2e smoke |
| Media URLs, primary images, hover images and the SQUARE card image render | e2e: every `<img>` on `/` and `/_cw/proof` has `naturalWidth > 0`; hover swaps the visible image at desktop; at DPR 2 the card's `currentSrc` is the SQUARE URL; under touch emulation the hover image is never requested |
| CMS media renders | `/_cw/proof` shows a CMS hero banner through `ResponsiveImage` |
| Navigation and footer are backend-driven | the B16 proof, plus gate G-A |
| No hardcoded business catalog | gate G-A (proved able to fail) |
| No hydration warnings, no console errors | the e2e console fixture across every page tested |
| No horizontal overflow | the e2e overflow check at all 12 widths |
| Accessibility | axe clean on `/`, `/_cw/design`, 404 and the open dialog and drawer; a keyboard walkthrough of the mega panel, the drawer, the enquiry dialog and the skip link |
| Typecheck, lint, unit tests, build, bundle budgets, gates | `npm run verify` output with counts |

## 4. Final message: the REPORT

End with this block, filled in (at most about 140 lines), then the RULES §14 handoff.

```
REPORT — Prompt 03 (foundation + brand shell)   [COMPLETE | PARTIAL: stopped after <task>]
A. Files created (grouped by folder, one line each)
B. Files modified outside src/ (configs, docs), and the stack.ps1 diff (uncommitted)
C. API endpoints consumed: endpoint → where used → cache TTL and tags → calls per page view
D. Backend contract assumptions: each field relied on → vendored type → probe:local result
E. Admin → Backend → Storefront proof: change → admin UI or admin API → where it appeared → time to appear → evidence file
F. Performance: initial JS per route (gzip), CSS, fonts; HTML size of /; LCP, CLS, TBT (and the tool); server API calls per render; browser API calls on a fresh visit
G. Accessibility: axe per page; keyboard walkthrough; contrast test
H. Tests and gates: command → counts (typecheck, lint, unit, e2e fake, e2e real, build, bundle, contracts, G-A…G-G), plus proof that each gate can fail
I. Known gaps: backend gaps hit → fallback shipped (DECISIONS ids); admin UI gaps; items deferred to later prompts
J. Next implementation phase: what Prompt 05 (catalog) needs from this foundation, and any blockers
K. Visual review: captures (count), contact sheets viewed (≤ 10), issues found → fixed
L. Client islands: file → why it is a client component → gzip size
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
