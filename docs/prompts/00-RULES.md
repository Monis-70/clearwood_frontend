# ClearWood Storefront — Binding Rules for Every Session

> Every prompt in `docs/prompts/` tells the agent to read this file first. It is binding. If a
> prompt conflicts with it, this file wins unless the prompt explicitly says "overrides RULES §n".

## 1. The system

```
ADMIN (C:\Users\mansuri.268\Desktop\admin_clearwood)        manages the business
   ↓ /api/v1/admin/*
BACKEND (C:\Users\mansuri.268\Desktop\clearwood-backend-repo) validates, stores, prices, publishes
   ↓ /api/v1/* (119 public + customer routes)
STOREFRONT (C:\Users\mansuri.268\Desktop\frontend_clearwood)  presents it to customers
```

* The storefront calls only the public and customer API, never `/api/v1/admin/*`. The one
  exception: a prompt may ask you to drive the **local** admin (UI or API) to prove that an admin
  change reaches the storefront.
* **The storefront owns** presentation, interaction, accessibility, responsiveness, loading and
  error UX, SEO rendering and performance.
* **The backend owns every business rule**: prices, tax, discounts, stock, availability,
  visibility, publication, collection membership, merchandising, COD and payment availability,
  cancellability and validation.
* The abandoned React + Vite prototype in `Desktop\New folder (4)` is **not** the storefront.
  Never copy from it.

## 2. Read first (every session, in this order)

1. `docs/STOREFRONT_MASTER_UNDERSTANDING.md`: the verified contract.
2. `docs/PROGRESS.md` and `docs/DECISIONS.md`: where the build stands (create them if missing).
3. `docs/design/DESIGN_LANGUAGE.md` and `docs/design/PAGE_BLUEPRINTS.md`, once Prompt 01 has
   produced them. They are normative for all UI.
4. The `docs/STOREFRONT_BLUEPRINT.md` sections your prompt names (the full API map is §D).

**Where the truth lives**: the route inventory at
`C:\Users\mansuri.268\Desktop\admin_clearwood\contracts\route-inventory.json`, and the backend source.
From Prompt 03 onwards the storefront's own vendored copies are in `src/contracts/`.

## 3. Non-negotiables

1. **No business entity in code.** No product, category, collection or brand names or slugs,
   prices, badges, menu links, contact details, USP or marketing claims, testimonials, policy text,
   thresholds, tax rates, page sizes or lead-form keys.
   * Allowed static: application routes, component behaviour, design tokens, UI and system-state
     copy, formatting rules, the provisional wordmark, and links to the backend's protected system
     pages `terms-and-conditions`, `privacy-policy`, `shipping-policy` and `cancellation-policy`.
2. **No invented API, field or URL pattern.** Media URLs come only from API `url` fields. A
   reference that carries only an ID resolves to `null` and the slot collapses gracefully. Never
   join a base URL with a storage path or ID.
3. **No fake features.** Never render a control that cannot work: newsletter signup, reviews,
   customer returns, "notify me", configurator, enquiry file uploads, online payment while
   checkout does not advertise it, or cart/wishlist counts before they are real.
4. **No fake content.** Never fill gaps with invented products, testimonials, ratings, claims,
   stock numbers or imagery. Empty data means elegant omission or a helpful empty state.
5. **Never call on-hold or frozen routes**:
   * `/webhooks/*` and `/me/orders/*/returns*` (returns answer 404).
   * `/checkout/verify` unless the checkout session advertises RAZORPAY as available.
   * `/auth/otp/*` unless `/version` → `drivers.otp` is not `log`.
   * `/auth/forgot-password`, `/auth/reset-password` and `/auth/email/*` unless `drivers.mail` is
     not `log`.
6. **Reference websites are studied, never copied.** No logos, imagery, copy, icons, fonts or code,
   and no hotlinking. Research screenshots live in `.research/` (git-ignored) and are never published.
7. **Before building a section, state whether the backend supports it**: YES (endpoint and field),
   NO (omit it), or AFTER BC-n (build the slot, render nothing until the data exists).

## 4. Contract facts you must honour (verified in code on 2026-09-28)

* **Envelope**: `{success, data, meta}` or `{success:false, error:{code, message, details, traceId}}`.
  List meta is `{page, limit, total, totalPages, hasNext}`. Default `limit` is 20 (maximum 100);
  the catalog setting `catalog.default_page_size` is 24.
* **Query arrays must be comma-separated** (`attributeValueIds=a,b`). The `hpp` middleware keeps
  only the last repeated key. Booleans are sent as `true`/`false`.
* **Canonical URLs** (these match the backend sitemap, canonicals and resolver):
  * `/products/{slug}`, `/{categorySlug}` (flat), `/collections/{slug}`, `/{pageSlug}` (home is
    `/`), `/help/articles/{slug}`.
  * The navigation API emits `/c/{slug}` for categories. Build category links from
    `categorySlug` instead, and 301 `/c/*`.
  * PDP breadcrumbs carry nested paths (`/sofas/fabric-sofas`); link to the last segment.
  * `/catalog/resolve?path=` resolves by the last segment (product, then category, then
    collection) and returns 301 targets for renamed slugs.
* **Media shapes**:
  * Cards carry the PRIMARY image only (SMALL + MEDIUM renditions); `hoverImage` exists only after
    BC-2.
  * The PDP `gallery` has no roles. `GET /catalog/products/{slug}/gallery` has roles and
    variant/colour scoping.
  * CMS media gives the original `url` and rendition `path` values; a `url` per rendition exists
    only after BC-1.
  * Category, collection, banner, swatch, navigation, store and testimonial media are IDs only
    until BC-3.
* **Settings**: prefer the admin-editable key over the older one (`site.contact_phone` over
  `site.phone`, `site.whatsapp_number` over `site.whatsapp`, `site.support_email` over
  `site.email`, `site.usp_lines` over `site.usp_line`). The free-shipping display uses
  `pricing.free_shipping_threshold_paise`. **There is no logo setting.**
* **Session cookies** (customer realm, path `/`):
  * `cw_cus_at`: httpOnly, max-age 15 min, so the cookie disappears at expiry.
  * `cw_cus_rt`: httpOnly, 30 days, rotated on refresh; a replay revokes the whole family
    (`TOKEN_REUSE`).
  * `cw_cus_csrf`: readable, 30 days.
  * `cw_cart`: guest cart, httpOnly, signed, 30 days.
* **CSRF**: writes need `X-CSRF-Token` equal to `cw_cus_csrf` only when a customer cookie is
  present. Guests need no header.
* **The silent-guest trap**: optional-customer routes (cart, wishlist, catalog) treat a missing or
  expired access cookie as a guest, with no 401. Refresh proactively. Register, login and OTP
  verify merge the guest cart; refresh does **not**. `POST /cart/merge` is idempotent.
* **Rate limits** (production defaults):
  * Named limiters allow **10 per minute per IP**: cart add, product view beacon, pincode lookup,
    coupon, checkout init/place/verify, order tracking, enquiry, and the auth routes.
  * The global limit is **120 per minute per IP** on `/api`.
  * The local stack relaxes these (100/600), so never tune UX to local numbers.
* **Cache headers**: listing and landing send `public, max-age=60`, PDP `public, max-age=120`,
  CMS `public, max-age=300`. None of them send `Vary`. Browser fetches of personal data must use
  `cache: 'no-store'`.
* **CMS device**: `?device=DESKTOP|MOBILE`, otherwise taken from the user-agent. The announcement
  endpoint takes the user-agent only.
* **Order numbers** look like `CW/2026-27/000001`; encode them as `%2F` in API paths.
* **Checkout** (corrected in Prompt 11 with its facts F6, F7 and F10):
  * Only `session.methods[]` decides payment options (`isAvailable`, `unavailableReason`). It
    always lists RAZORPAY and COD. RAZORPAY is available whenever the mock driver runs outside
    production (the local stack) and in production only once Razorpay is deliberately enabled;
    the storefront renders only the methods it supports (COD until online payment has its own
    prompt).
  * The COD cap and switch are environment values only (`COD_MAX_ORDER_PAISE`, default ₹50,000;
    `COD_ENABLED`). The admin's `payment.cod.*` settings are never read by checkout (A-037): never
    read them either. Above the cap no supported method is available.
  * `place` takes an optional Idempotency-Key (no key, no protection): always send one, reuse it
    verbatim for every retry of one attempt (a replay answers `Idempotent-Replay: true`), never
    reuse it across sessions (its hash excludes the path); two simultaneous requests can both run
    (A-003). Its body names `paymentProvider` (the default is RAZORPAY) and never carries an
    amount.
* **Capabilities**: `GET /api/v1/version` → `drivers {db, cache, storage, mail, payment, otp}`.
* **Production content**: no products, a published home page with zero blocks, 9 system pages,
  FAQs, help centre, 8 seeded testimonials and 2 stores (the owner must confirm both are real).

## 5. Backend-change protocol

* Backend or admin code changes **only** in prompts that say so (02A, 02B).
* In storefront sessions, when a gap blocks you:
  1. Ship the graceful fallback.
  2. Add a `docs/DECISIONS.md` entry with **WHY / ENDPOINT / RESPONSE CHANGE / BACKWARD
     COMPATIBILITY / TESTS**.
  3. Carry on.
* Exception: Prompt 03 may add storefront origins to `CORS_ORIGINS` in
  `admin_clearwood/local-stack/stack.ps1`. That is a dev-tooling line; leave it uncommitted.
* Every backend change must be necessary, minimal, additive, backward compatible, tested and
  documented. Never deploy, push or merge.

## 6. Architecture decisions (decided; reopen only with a `DECISIONS.md` entry and evidence)

| # | Decision |
| --- | --- |
| D1 | Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4. Versions pinned exactly to the admin's (`admin_clearwood/package.json`: next 16.3.6, react 19.3.0, typescript 5.9.3, tailwindcss 4.3.3, vitest 5.0.2, @playwright/test 1.63.0, msw 2.15.0, zod 3.25.76, @tanstack/react-query 5.103.2, react-hook-form 7.88.0, radix-ui 1.6.7, lucide-react 1.48.0). Node ≥ 24 locally. A standalone repo that vendors backend contracts (never imports across repos) |
| D2 | Server Components for anonymous, cacheable data (layout, CMS, catalog, PDP). Small client islands for interaction. Personal pages (cart, checkout, account, wishlist) render in the browser |
| D3 | **Server fetches never carry cookies or Authorization.** Personal state lives only in the browser |
| D4 | Same-origin `/api` (dev: Next rewrites to `CLEARWOOD_API_ORIGIN`; production: nginx). Storefront route handlers live under `/_cw/*`, **never** `/api` |
| D5 | One media resolver (`src/lib/media`) is the only code that reads media shapes. One `ResponsiveImage`. Next's image optimizer is off: the backend makes renditions |
| D6 | Session: in-memory access expiry; refresh single-flight via `navigator.locks` + `BroadcastChannel('cw-customer')`; proactive refresh under 60 s; `cw_cus_csrf` as the "session may exist" hint; `POST /cart/merge` after a gap |
| D7 | TanStack Query only inside client islands that need server state (cart, wishlist, account, checkout, search suggest) |
| D8 | Forms: react-hook-form + Zod using the vendored shared schemas; loaded only on form routes |
| D9 | Radix only for Dialog/Drawer (lazy). Native `<details>` for accordions. lucide-react icons |
| D10 | No animation, carousel, date, lodash or state libraries. CSS, WAAPI, IntersectionObserver, `Intl` |
| D11 | Fraunces Variable (display) + Inter Variable (text), self-hosted via `@fontsource-variable/*` and `next/font/local`, with the ₹ glyph (U+20B9) covered |
| D12 | Ports: storefront dev `3001`, local production preview `3101`, local-stack API `127.0.0.1:7181`, local admin `3000`; production storefront `127.0.0.1:7190` and API `127.0.0.1:7180` (7181 is the local-stack API on this machine only) |
| D13 | Tests: Vitest + Testing Library + MSW (`onUnhandledRequest:'error'`) + axe; Playwright (Edge channel) against a contract-faithful fake API **and** the real local stack; Lighthouse CI; bundle budgets |

## 7. Visual foundation (fixed; Prompt 01 fixes everything else in `docs/design/DESIGN_LANGUAGE.md`)

**Cream-first**: ivory and cream dominate every page; ink typography; one restrained terracotta
accent. The site should read as premium, warm, natural, editorial and calm.

| Token | Hex | Use (contrast on ivory) |
| --- | --- | --- |
| `--cw-ivory` | `#FAF7F2` | page background: the dominant surface |
| `--cw-cream` | `#F2ECE3` | section bands, footer, alternating backgrounds |
| `--cw-oat` (derived) | `#EBE3D9` | image panels, placeholders, hover wash (ink-soft on oat 4.8:1) |
| `--cw-sand` | `#E3DACE` | hairlines only (decorative) |
| `--cw-porcelain` (derived) | `#FFFDF9` | inputs, drawers, dialogs, popovers |
| `--cw-ink` | `#1E1A16` | text and dark UI (16:1) |
| `--cw-ink-soft` | `#6B6058` | secondary text (5.7:1; 5.2:1 on cream) |
| `--cw-input` | `#8F847A` | control borders (non-text, ≥ 3:1) |
| `--cw-clay` | `#B4613A` | focus ring, active markers; **non-text or large text only** (4.2:1) |
| `--cw-clay-dark` | `#8F4A2B` | primary CTA fill (white text 6.6:1), inline links (6.2:1) |
| `--cw-clay-deep` | `#7A3F24` | CTA hover and pressed |
| `--cw-walnut` | `#8A5A3B` | wood accent, eyebrows (5.5:1) |
| `--cw-sage` | `#7E8C77` | natural accent, non-text |
| status | success `#24664A` · warning `#8A5300` · danger `#B23B3B` · info `#1F5A8A` | stock, errors, notices |

**Other fixed tokens**:

* **Radius tokens**: sm 8 · md 14 · lg 22 · pill 999 (their usage is decided in 01).
* **Shadows**, overlays only: `0 10px 30px rgba(30,26,22,.08)` and `0 18px 48px rgba(30,26,22,.12)`.
* **Motion**: ease-out `cubic-bezier(0.16,1,0.3,1)`, ease-in-out `cubic-bezier(0.65,0,0.35,1)`;
  durations 120 / 200 / 280 / 420 ms; transform and opacity only; everything reduced or removed
  under `prefers-reduced-motion`.
* **Cursor**: no global custom cursor. At most one contextual pointer label (for example "View" or
  "Zoom"), fine pointer only, with the native cursor always visible (01 decides whether).

**Avoid**: neon, heavy gradients, glassmorphism, big shadows, pill-shaped everything, SaaS cards,
dashboard density, clutter, parallax, bouncing, long delays, everything moving at once.

**Every section must answer**: does it help discovery, build trust, explain the furniture, make
shopping easier or strengthen ClearWood? If not, cut it.

## 8. Budgets and standards

* **Responsive targets**: 320, 375, 390, 412, 480, 768, 820, 1024, 1280, 1366, 1440, 1920. No
  horizontal overflow, measured as `scrollWidth - documentElement.clientWidth ≤ 0`. Tap targets
  ≥ 44 px.
* **Performance**:
  * LCP ≤ 2.5 s (mobile p75; target 2.0 s on home, listing and PDP), CLS ≤ 0.05, INP ≤ 200 ms.
  * Initial JS (gzip) ≤ 150 KB on catalog and CMS routes, ≤ 220 KB on cart, checkout and account.
  * CSS ≤ 35 KB; fonts ≤ 160 KB with ≤ 2 preloaded.
  * At most 3 server API calls per page beyond the cached layout data.
  * **At most 2 browser API calls per catalog page view for a fresh visitor.**
* **Server cache TTLs**:

  | Data | TTL |
  | --- | --- |
  | settings, menus, category tree | 300 s |
  | CMS (per device class) | 300 s |
  | listing, landing, collection | 60 s |
  | PDP, gallery, product FAQs | 120 s |
  | search, personal data | never cached |

  `POST /_cw/revalidate` (secret header) bypasses the TTL on demand.
* **Accessibility**: WCAG 2.2 AA, a release criterion as in the admin. Semantic landmarks, one
  `h1`, keyboard parity, focus return, labelled dialogs, live regions for cart and wishlist,
  carousel pause controls, AA contrast (token table above).
* **SEO**: metadata from API `seo` fields and settings templates; absolute canonicals; `noindex`
  on search, wishlist, filtered/sorted/paged listings and non-production builds; the backend
  `jsonLd` made absolute; sitemap and robots proxied from the backend; real 404s and 301s.
* **Security**:
  * No tokens or personal data in browser storage. `localStorage` holds only UI preferences
    (dismissed announcement id, recent searches, pincode, cart/wishlist "exists" hints, recently
    viewed product slugs) and, for a signed-in customer, `cw:session`: when the access cookie
    expires and when a tab last refreshed it (two times, never a token or an identity; D54).
  * CSP per mode.
  * No third-party scripts, except Razorpay's script when checkout advertises it.
  * Render CMS HTML (RICH_TEXT, CUSTOM_HTML, help article bodies, FAQ answers) only after a
    server-side re-sanitise with the backend's allowlist (`backend/src/modules/cms/htmlSanitizer.ts`,
    `sanitize-html`, server only). Product `description`, `careInstructions` and
    `manufacturingNote` are **plain text** (admin textareas, not sanitised by the backend): render
    them as text, never as HTML.

## 9. Local environment runbook (this machine)

Run these in `C:\Users\mansuri.268\Desktop\admin_clearwood` (PowerShell; Docker Desktop must be
running):

```powershell
.\local-stack\stack.ps1 status                 # what is running
.\local-stack\stack.ps1 init                   # first time only (local secrets)
.\local-stack\stack.ps1 up                     # MySQL 127.0.0.1:3317 + Redis 127.0.0.1:6381
.\local-stack\stack.ps1 migrate                # first time / after reset
.\local-stack\stack.ps1 seed                   # demo catalog (71 products), demo 13-block home, customers
.\local-stack\stack.ps1 provision              # local SUPER_ADMIN
.\local-stack\stack.ps1 backend                # long-running (async terminal) → http://127.0.0.1:7181
.\local-stack\stack.ps1 admin                  # optional admin UI → http://localhost:3000
.\local-stack\stack.ps1 print-login            # local admin login; NEVER write it into any file
```

* Health check: `GET http://127.0.0.1:7181/ready` → `ready`.
* Local media is served by the API at `http://localhost:7181/media/...`.
* **After any backend contract change**, restart the backend and delete the local API's cached
  keys (prefix `cwlocal:` in the Redis container on `127.0.0.1:6381`), or old-shape responses keep
  being served until their TTL expires.
* Local only, always. **Never touch production** (`clearwood_prod`, the VPS, real domains).

## 10. Tooling pitfalls on this machine (read before using the terminal)

* **Search scope**: the workspace search tools only index the open folder. Read other repos with
  `read_file` (absolute paths) and `git grep` in a terminal.
* **PowerShell quoting**: use single-quoted patterns, and never `${…}` or backticks inside
  double-quoted native arguments, or PowerShell hangs at a `>>` prompt.
* **Never write or rewrite source files from PowerShell** (UTF-8/BOM corruption). Use the edit
  tools, or a Node script saved to a file (not `node -e` with backticks).
* **File tools**: `create_file` on an existing path may append a second copy, so edit existing
  files with the edit tools. Never move or rename a file from the terminal right after editing it.
* **npm behind the corporate proxy**: set `$env:NODE_OPTIONS="--use-system-ca"` first. Verify
  native binaries exist rather than trusting install warnings.
* **The corporate proxy blocks some domains** (403 or TLS errors). Record BLOCKED/UNKNOWN with the
  evidence; never guess what a page contains.
* **Screenshots**: use Playwright with exact viewports (preferred), or headless Edge:
  `& "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --window-size=1440,3000 --virtual-time-budget=8000 --user-data-dir="$env:TEMP\cw-edge" --screenshot="<absolute.png>" "<url>"`.
  Inspect images with the image viewer tool. The integrated browser can get stuck at a tiny
  viewport, so don't use it for layout review.
* **Image budget (a hard platform limit)**: a chat request carrying more than 20 images fails, and
  every viewed image stays in the conversation, so the session dies (Prompt 01's first attempt did).
  View **at most 10 images per session and 2 per message**. Tile captures into contact sheets,
  write observations to a notes file on disk right after each view, never reopen an image, and
  prefer DOM measurements over pixels.
* **Credentials are never printed**: capture `stack.ps1 print-login` output (and any API key) into
  variables in the same command without echoing it, and never write it to a file, log, commit,
  screenshot or report. (Prompt 03 once echoed the local admin password into terminal output.)
* **Next dev and CSP**: a strict CSP breaks `next dev` (inline refresh script), so apply CSP per
  mode.
* **Playwright**:
  * `isVisible({timeout})` does not wait; use `waitFor`.
  * `aria-disabled` elements need `click({force:true})` to prove a no-op.
  * A closed `<details>` still reports child boxes; use `checkVisibility()`.
  * Rebuild before e2e (stale builds have hidden new UI before).
* **Defaults**: an explicit `undefined` argument triggers a default parameter; use `null` or
  `Infinity` sentinels.
* **Vitest**: use `vi.stubEnv` + `vi.unstubAllEnvs`; never assign `process.env` in tests.

## 11. Evidence standard

* **Start of session**: run `git status`, then run the full gate once to record a baseline. If
  something is red before you start, record the failing **set** and don't fix unrelated failures
  silently.
* **Never claim** a test count, gate result, measurement or visual outcome you didn't see in this
  session. Quote the command and the numbers.
* **UI is not done until seen in a real browser** at the prompt's viewports. Save screenshots in
  `.artifacts/screens/<prompt>/` (git-ignored), and check overflow, layout shift and console errors.
* **Every UI prompt ends with `npm run e2e:dev`** (from Prompt 03B on): a dev-mode console check.
  React reports hydration mismatches only in development, so a production-only check misses them.
* **Admin-connection proof** (whenever a prompt asks): change the data in the **local** admin,
  then show the storefront reflecting it after the TTL or `/_cw/revalidate`, with before/after
  screenshots.
* **Never write to a database directly** (no SQL, no `docker exec … mysql`) in proofs or tests:
  if the admin UI cannot restore a state, STOP, restore what you can and report a backend gap
  (D49; gate G-H).

## 12. Git

* The storefront is its own repository (created in Prompt 03).
* One conventional commit per completed task, after its gates pass.
* Never push, force, rebase or amend published commits. Never commit in the admin repo.
* Backend commits happen only in 02A/02B, on their own branch.

## 13. Session workflow

1. **Read** (§2) and **baseline** (§11).
2. **Plan** with the todo tool: one item per task in the prompt.
3. For each task: implement → tests → gates → commit → mark done.
4. Record every decision not already fixed by this file or `DESIGN_LANGUAGE.md` in
   `docs/DECISIONS.md` (context · decision · evidence · consequence).
5. **Finish**: visual review (UI prompts), full gate, a `docs/PROGRESS.md` entry, then the
   handoff block.

If the session is running out of budget, stop at a green commit and write the exact next step in
`docs/PROGRESS.md`.

## 14. Handoff block (end every session with exactly this)

```
HANDOFF — Prompt <n>
1. Built: routes / components / files (short list)
2. Gates: command → result (with counts)
3. Browser review: viewports checked, screenshot folder, issues found → fixed
4. Admin-connection proof: change → where it appeared (or N/A)
5. Backend facts discovered or corrected (with file:line)
6. Backend gaps hit → fallback shipped (DECISIONS.md ids)
7. Deviations from the prompt (and why)
8. Open risks
9. Ready for next prompt: YES / NO (blockers)
```
