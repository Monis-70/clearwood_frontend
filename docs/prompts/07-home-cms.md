# PROMPT 07 — Home and CMS Content

> **Status: READY. Run it after Prompt 06** (finalised by the lead on 2026-11-30 from the draft,
> [PLAN-NEXT-PROMPTS.md](PLAN-NEXT-PROMPTS.md) §4.6 and the lead's 10 decisions below). Open a
> **new** chat session in `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the
> launcher from [00-INDEX.md](00-INDEX.md).
>
> **Prerequisites (verified by the lead on 2026-11-30)**: Prompt 06 is complete at HEAD `0fa16b7`
> (= `origin/main`); `npm run verify` green (285 tests, 7/7 gates, `/` 144.4 KB). Backend `main` is
> `524633b` (a spec-save fix only: the shared contracts are unchanged, `npm run contracts:check`
> passes against the `7a87ffb` pin). The local stack must be up (RULES §9), **including the admin
> UI** at `http://localhost:3000` for B9, with instant revalidation pointed at `:3001`.
>
> **No photos exist yet.** Every image slot without data keeps its designed empty state (D10).
>
> **Two parts, one hard checkpoint.** Part A (data, routing, sanitising, the block model) must be
> complete, green and committed before Part B (the UI) starts. If the session runs short, stop at a
> green commit, write the exact next step in `docs/PROGRESS.md`, and mark the REPORT **PARTIAL**.
> The owner resumes with: `Resume: read docs/PROGRESS.md, then continue docs/prompts/07-home-cms.md from the first unfinished task.`

You are the storefront's lead engineer, its senior product designer and its UX lead in one. The
home page and the content pages are where ClearWood tells its story and earns trust. Everything a
shopper reads here comes from the admin: the order of the sections, every word, every link, every
image, every phone number. The storefront's job is to present it beautifully, safely and fast,
and to stay calm when a section is empty.

## 1. What the shopper must experience (every row is tested)

| Moment | Expected behaviour | Proof |
| --- | --- | --- |
| **Arrive home, phone** (390×844, cold) | with CMS blocks: the hero's first slide (image, headline, CTA) on the first screen, exactly one priority image (the first hero slide), nothing shifts; without renderable blocks: the existing fallback composition | e2e geometry; CLS = 0; B11 |
| **Arrive home, desktop** (1440×900) | the blocks in the admin's order; a section whose data is empty renders nothing (never an empty frame) | e2e on both stacks |
| **Watch the hero** | slides advance after `autoplayMs`; a visible pause/play button; dots when `showDots`; pausing on hover and focus; no autoplay under `prefers-reduced-motion` or when `autoplayMs` is 0; keyboard operable | e2e (timers, reduced motion) + axe paused and playing |
| **A timed deal** | the deadline is the block's `endsAt`; the remaining time is counted against the **API's clock** (its `Date` header), never the device's; a pause control; without JavaScript the end date is printed; an ended deal stops counting and says so | unit + e2e (skewed device clock) |
| **Every block type** | each of the 22 types in the pinned contracts renders from fixtures; an unknown type is skipped silently (logged once on the server, never in the browser); `NEWSLETTER_SIGNUP` renders nothing | e2e on a fixture page; server log |
| **CMS HTML** | RICH_TEXT, CUSTOM_HTML, help articles and FAQ answers render only after `sanitizeCmsHtml` on the server: `<script>`, `on*` attributes and `javascript:` links never reach the browser; site links stay in the app; external links get `rel="noopener noreferrer"`; `tel:` and `mailto:` work | unit + e2e |
| **Open a content page** | `/{slug}` renders a live page with its SEO fields and an absolute canonical; a renamed slug 301s once the resolver reports it (BC-19); an unpublished, retired or unknown page is the branded 404, server-rendered | proxy unit tests; e2e on both stacks, JS disabled |
| **Read a policy** | policy pages read as documents (narrow measure, last-updated date); a made-to-order product links "Cancellation terms" to the live cancellation page, and hides the link when there is none | e2e |
| **Find an answer** | `/faq` groups the questions by the admin's FAQ groups, with jump links; every question has its own anchor; a search form works without JavaScript (`GET ?q=`, `noindex`) | e2e, JS disabled |
| **Get help** | `/help` lists the help categories and featured articles; a category lists its articles; an article renders its sanitised body (no iframes) and its related articles; unknown slugs are 404s | e2e |
| **Visit a showroom** | `/stores` lists the stores from the API (flagship first), with address, phone, email, hours and a directions link; the footer's "+N more showrooms" links to it | e2e |
| **Enquire from a link** | `/enquiry/{formKey}` shows the enquiry form as a page for a key a live surface offers; any other key is a 404; without JavaScript the shop's phone and WhatsApp are offered instead | e2e |
| **Scheduled content** | a block scheduled in or out appears or disappears on the next render, with no layout shift | e2e (fake clock) + CLS |
| **Keyboard or screen reader** | the slider, the countdown and the FAQ are fully operable by keyboard; one `h1` per page; axe clean | axe + keyboard e2e |

## 2. Standards (binding)

**Prompt 03's three standards apply verbatim** (`docs/prompts/03-foundation.md`, "The three
standards"). Content rules:

1. **The server renders every state that has a URL.** Blocks, pages, FAQ search results and help
   articles are HTML from the server; JavaScript only adds motion and the enquiry form.
2. **Never invent content.** No copy, link, phone number, block order or image in code (RULES
   §3.1, §3.4). UI and system-state copy ("This offer has ended", "Pause slides") is allowed.
3. **Budgets** (lead decision 8): content pages JS ≤ `/` + 8 KB gzip; HTML ≤ 60 KB gzip; home LCP
   ≤ 2.5 s and CLS 0 at 390 (4× CPU, 150 ms RTT); `/` itself stays under the 150 KB cap.
4. **The shared shell does not grow the product page past its 150 KB cap.** The PDP budget guard
   (`e2e/product.spec.ts`, "product page budgets") stays green; anything new in the header, footer
   or layout is server-only or lazy.
5. **Explicit non-goals** (don't build them): newsletter capture, banner placements that need
   BC-3 image fields (`PDP_SIDEBAR`, `CART_PROMO`), track order (Prompt 11), maps embeds, social
   feeds fetched live, comments, FAQ and help "was this helpful" votes, banner impression or click
   tracking.

### The lead's decisions (binding)

1. **Home**: render the CMS home when it has active blocks, otherwise the existing fallback
   composition. Server-rendered, exactly one priority image (the first hero slide). No layout
   shift when blocks are scheduled in or out.
2. **One block registry and renderer** for every block type in the pinned contracts. Unknown type
   → skipped silently (logged once on the server, never in the browser). `NEWSLETTER_SIGNUP`
   renders nothing until a newsletter API exists. A block whose data is empty (no products, no
   banner) renders nothing, never an empty frame.
3. **Motion**: `HERO_SLIDER` and `COUNTDOWN_DEAL` have a visible pause/play control (WCAG 2.2.2),
   no autoplay under `prefers-reduced-motion`, pause on hover and focus; countdowns use server
   time from the API, never the device clock, for the deadline.
4. **HTML**: RICH_TEXT, CUSTOM_HTML, CMS page bodies, help articles and FAQ answers render only
   through `sanitizeCmsHtml` on the server (D38). Never `dangerouslySetInnerHTML` on unsanitised
   data. Links inside CMS HTML: site paths stay in the app, external links get
   `rel="noopener noreferrer"`, `tel:` and `mailto:` are allowed.
5. **Root CMS pages** `/{slug}`: use the resolver's `page` decision in `src/proxy.ts` (D27): live
   → render with its SEO fields and canonical; renamed → 301; unpublished or retired → branded
   404. Policy pages (terms, privacy, shipping, returns, cancellation) are just CMS pages; wire the
   PDP made-to-order "Cancellation terms" link to the cancellation page's real slug from the API
   (hide the link if no such page exists).
6. **Pages in scope**: the FAQ page (grouped, searchable without JavaScript via anchors), the help
   centre (list and article), lead-form pages (the existing enquiry dialog, as a page), the stores
   page (from the stores API; set `STORES_PATH` so the footer links it). Track order is **out of
   scope** (Prompt 11).
7. **Banner placements** that need image fields from backend BC-3 (`PDP_SIDEBAR`, `CART_PROMO`):
   do not build; record as a backend gap. Placements that already work (home, category, footer)
   keep working.
8. **Budgets**: content pages JS ≤ `/` + 8 KB; HTML ≤ 60 KB gzip; home LCP ≤ 2.5 s and CLS 0 at
   390 (4× CPU, 150 ms RTT). **Hard rule**: the shared shell (header, footer, layout) must not
   grow the product page past its 150 KB cap; the PDP budget e2e guard stays green; anything new
   in the shell is server-only or lazy. Below-the-fold block islands hydrate lazily
   (`src/lib/lazy-hydrate.ts`); no `@/lib/cn` in client islands.
9. **Everything customer-facing stays admin-driven**: no hardcoded copy, links, phone numbers or
   block order.
10. **e2e:real** tests pick content from the API by precondition (D32); when the local CMS home
    has no blocks, the test applies nothing itself: it asserts the fallback and skips the CMS-only
    assertions with a clear reason.

## 3. Read first (binding)

1. `docs/prompts/00-RULES.md` (§3, §4, §8 incl. the HTML rule, §11–§14) and "The three
   standards" in `docs/prompts/03-foundation.md`.
2. `docs/design/PAGE_BLUEPRINTS.md` §3, §3b, §10, §11; `docs/design/DESIGN_LANGUAGE.md` §3 (imagery,
   §3.3 art direction), §4 (motion), §5.10 (made-to-order notice), §5.17 (enquiry form), §6.1–§6.4
   (sections, rails, hero and scrim, homepage composition), §8, §10, §12;
   `docs/design/HOME_CMS_RECIPE.md`; `docs/DECISIONS.md` D2, D7, D10, D13, D16, D21–D23, D25,
   D27–D38.
3. Contracts: `src/contracts/shared/cms/blockRegistry.ts` (the 22 types and their configs),
   `schemas/cms.ts` (blocks, pages, FAQs, help, stores), `enums.ts` (`BLOCK_TYPES`,
   `PAGE_TYPES`, `BANNER_PLACEMENTS`, `FAQ_VISIBILITIES`); `src/lib/api/endpoints.ts`
   (`contentRoutes`).
4. The code you extend: `src/proxy.ts`, `src/lib/catalog/{resolve-root,path-cache}.ts`,
   `src/app/%5Fcw/revalidate/route.ts`; `src/lib/data/content.ts` (D13 boundary schemas);
   `src/app/[device]/(home)/page.tsx` (the fallback); `src/lib/security/sanitize.ts`;
   `src/lib/media/*` and `ResponsiveImage`; `src/components/{layout,product,catalog,enquiry}/*`;
   `src/components/shell/footer.tsx` and `STORES_PATH` in `src/lib/urls.ts`;
   `src/components/product/detail/buy-box.tsx` (the made-to-order notice); `src/lib/lazy-hydrate.ts`.

## 4. Decided facts (verified by the lead; don't rediscover them)

| # | Fact | Source |
| --- | --- | --- |
| 1 | `GET /content/home` and `GET /content/pages/{slug}` return `{id, slug, title, type, status, excerpt, seo{title, description, keywords, canonicalUrl, noIndex, ogMedia}, heroMedia, publishedAt, updatedAt, pricingBasis, blocks[{id, type, position, anchorId, cssClass, config, data}]}` with `Cache-Control: public, max-age=300` and an ETag. A page is live when PUBLISHED with `publishedAt` ≤ now (or SCHEDULED once its time comes) and not past `expiresAt`; DRAFT, ARCHIVED, early, expired and unknown slugs are all 404 `NOT_FOUND`. The public route never honours `preview` | `pageRenderer.service.ts:122-160`; `page.service.ts:541-553`; `cms.controller.ts:52-130` |
| 2 | Blocks are filtered on the server: `isActive`, the `startsAt`/`endsAt` window against now, and `deviceVisibility` (ALL, MOBILE_ONLY, DESKTOP_ONLY) against `?device=`. Unknown types are dropped with a server warning. Publish schemas are enforced when publishing, not at read | `pageRenderer.service.ts:161-185`; `page.service.ts:250-300` |
| 3 | `data` per type: HERO_SLIDER `{slides[config + media, mobileMedia], banners[HOME_HERO banners in their window, for the device]}`; CATEGORY_CIRCLES `{categories[{id, slug, name, path, productCount, icon}]}` (live only); FEATURED_COLLECTION and COUNTDOWN_DEAL `{collection{id, slug, name, description, banner} \| null, products[ProductCardDto]}`; PRODUCT_GRID and PRODUCT_CAROUSEL `{products}` (explicit ids, else the collection, else the category); FAQ_ACCORDION `{faqs[{id, question, answer, visibility, position}]}` (explicit ids, else by visibility, else none); TESTIMONIALS `{testimonials[{id, authorName, authorLocation, authorRole, quote, ratingBp, isFeatured, avatar}]}`; STORE_LOCATOR `{stores}`; BRAND_STRIP `{brands[{id, slug, name, logoMediaId, logo}]}`; BANNER_FULL, IMAGE_WITH_TEXT, LEAD_FORM_CTA, VIDEO_EMBED `{media, mobileMedia}` (`media` is the poster for VIDEO_EMBED); BANNER_SPLIT `{panels[config + media]}`; USP_STRIP, TRUST_BADGES, INSTAGRAM_GRID `{items[config + media]}`; RICH_TEXT, CUSTOM_HTML, SPACER, NEWSLETTER_SIGNUP `{}` | `pageRenderer.service.ts:381-520` |
| 4 | Block media has the CMS shape `{id, url, width, height, altText, blurhash, lqip, dominantColorHex, mimeType, sources[{label, path, url, width, height, format, deviceTarget}]}`, unlike the `PublicImageDto` of cards, banners and stores | `pageRenderer.service.ts:81-104` |
| 5 | **BC-20**: TESTIMONIALS hydration returns active testimonials, featured first, up to `limit`, ignoring `testimonialIds` and `featuredOnly`; STORE_LOCATOR returns every active store, flagship first, ignoring `storeIds`. The renderer applies those two settings to what it receives | `cms.repository.ts:161-174` |
| 6 | No CMS body or envelope carries a server time. Every API response carries the HTTP `Date` header (the API's clock) | `cms.controller.ts:52-61` |
| 7 | **BC-19**: renaming a page writes a PAGE `SlugRedirect`, but the resolver's `findEntity` looks up products, categories and collections only, so a renamed page's old slug resolves `NOT_FOUND` (`/catalog/resolve?path=/about-us` is NOT_FOUND too). Old page URLs 404 until the backend resolves pages; the storefront follows a resolver REDIRECT to a page the day it returns one | `page.service.ts:88-111`; `redirect.service.ts:39-108` |
| 8 | System pages can't be deleted (`PAGE_IS_SYSTEM`) but can be renamed and unpublished. Locally `terms-and-conditions`, `privacy-policy`, `shipping-policy` and `cancellation-policy` are live, type POLICY; there is no returns page (returns are frozen, RULES §3.3). RULES §3.1 allows linking those four slugs | `page.service.ts:132-148,338-349`; local API |
| 9 | Admin CMS writes (pages, blocks, banners, FAQs, help) send the `cms` tag; settings send `settings` and `cms`. Nothing fires when a block's window opens by time alone: staleness is bounded by the API's CMS cache plus the storefront's 300 s | `catalogCache.service.ts:96-140,404-425` |
| 10 | `GET /content/faqs` items `{id, faqCategoryId, question, answer, visibility, position, helpfulYes, helpfulNo}`; answers are plain text since the admin strips formatting on save (still rendered through `sanitizeCmsHtml`, D38); params `visibility`, `productSlug`, `categorySlug`, `q`, `limit` (default 50, max 100). `GET /content/faq-categories` `{id, slug, name, description, iconMediaId, position, isActive}`. Locally 34 FAQs in 6 groups (one PRODUCT-targeted) | `faq.service.ts:99-224`; local API |
| 11 | Help: `GET /content/help` `{categories (a tree with children), featured[{id, slug, title, excerpt, helpCategoryId}]}`; `GET /content/help/{categorySlug}` `{id, slug, name, description, children, articles}`; `GET /content/help/articles/{slug}` `{id, slug, title, excerpt, bodyHtml, helpCategoryId, helpfulYes, helpfulNo, seoTitle, seoDescription, publishedAt, related}`. The body is Markdown rendered and sanitised at write, without iframes. Drafts and unknown slugs 404 | `faq.service.ts:333-500` |
| 12 | `GET /content/stores`: every active store, flagship first then position: `{id, name, slug, addressLine1, addressLine2, city, state, stateCode, pincode, phone, email, mapsUrl, latitude, longitude, openingHoursJson, images}`. Locally 4 (one is QA data) | `content.service.ts:101-128`; local API |
| 13 | An enquiry `formKey` must be offered by a live surface: an active navigation LEAD_FORM item, a live category's `leadFormKey`, or an active LEAD_FORM_CTA block on a live page; anything else is a validation error. There is no public list of forms. Locally the home's CTA offers `home-interiors` | `enquiry.service.ts:25-28,65-72` |
| 14 | Admin: no recipe UI. A block saved on a published page is live at once (the builder says so). The block dialog has "Show from" and "Show until" (`datetime-local`), "Show on the page" and "Devices"; pages have Publish / Unpublish / Schedule with confirmations; the slug is "URL slug" in the page settings; FAQs are created with "New question" | admin `features/content/*` |
| 15 | The local CMS home has 13 blocks: USP_STRIP first, then HERO_SLIDER (2 slides plus 3 HOME_HERO banners, QA data among them), CATEGORY_CIRCLES (12, no icons), BANNER_SPLIT, COUNTDOWN_DEAL (`endsAt` 2035), PRODUCT_CAROUSEL, PRODUCT_GRID, IMAGE_WITH_TEXT, TESTIMONIALS, TRUST_BADGES, FAQ_ACCORDION, LEAD_FORM_CTA, NEWSLETTER_SIGNUP. Nine types never occur locally: the fake API covers them | local API |

## 5. Routes (under `src/app/[device]/`)

| URL | Decided in | Behaviour |
| --- | --- | --- |
| `/` | `(home)/page.tsx` | the CMS home when a block renders, else the fallback (D7) |
| `/{pageSlug}` | `proxy.ts`: the resolver first (categories win), then a cached live-page check → `pages/[slug]/page.tsx` | live → render (`instant = false`); a resolver REDIRECT → 301; anything else → 404 |
| `/pages/{slug}` | `proxy.ts` | the internal route: an external request 301s to `/{slug}` |
| `/faq` | `faq/page.tsx` | grouped questions, jump links, `?q=` search (`noindex`) |
| `/help`, `/help/{categorySlug}`, `/help/articles/{slug}` | `proxy.ts` (cached existence) → `help/*` | unknown → 404 |
| `/stores` | `stores/page.tsx` | the stores list; `STORES_PATH = '/stores'` |
| `/enquiry/{formKey}` | `proxy.ts` (offered by the navigation, a live category or the home's CTA blocks) → `enquiry/[formKey]/page.tsx` | the enquiry form as a page; else 404 |

---

## Part A — Data, routing and the block model

Commit after each task once its gates pass; every commit typechecks.

### A1. Data readers (D13 boundary schemas)

`src/lib/data/cms.ts` (server only): the home and a page by slug (`'use cache'`, the `cms` tag and
`cms:{slug}`, per device), FAQs and FAQ groups (`limit=100`, an optional `q`), the help overview,
a help category and a help article, stores (existing). Every payload is parsed at the boundary;
a block that does not parse is dropped like an unknown type. Media in blocks goes through the
media resolver (a CMS-shape adapter next to the existing ones, D5).

### A2. Routing

`decidePage` next to `decideRoot` (pure, unit-tested): one segment, the resolver found nothing (or
PAGE), and a live page exists → `page`; a resolver REDIRECT is followed as today. The proxy adds a
cached live-page check, help category and article checks, and the offered-form check for
`/enquiry/{formKey}`; `/pages/*` from outside 301s to `/{slug}`. `/_cw/revalidate` clears the path
cache on `catalog`, `nav` and `cms`.

### A3. Sanitising and links

`sanitizeCmsHtml` gains the link rules (lead decision 4): same-site paths and absolute URLs of the
site become relative, lose `target`, and are marked for hover prefetch; other `http(s)` links get
`rel="noopener noreferrer"` (plus `nofollow` with `target=_blank`, as the backend does); `tel:`
and `mailto:` stay. One `CmsHtml` server component renders sanitised HTML with the prose styles;
a tiny island makes its site links soft navigations. Unit tests with `<script>`, `onerror`,
`javascript:`, `data:`, protocol-relative and look-alike hosts.

### A4. The block model (pure, unit-tested)

A registry typed by `BlockType` from the pinned contracts (a missing type is a compile error),
each entry with a parser and an "has content" predicate; unknown types are logged once per
process on the server. The rules: empty data → nothing; TESTIMONIALS and STORE_LOCATOR apply
`testimonialIds`, `featuredOnly` and `storeIds` (BC-20); the hero merges config slides and
HOME_HERO banners; `ctaUrl`s go through `safeHref`; a COUNTDOWN_DEAL past `endsAt` at render
renders nothing.

### A5. SEO

Page metadata from `seo` with fallbacks (title, excerpt); the canonical is `/{slug}` (a same-site
`canonicalUrl` wins); `noIndex` → `robots: noindex`; `?q=` FAQ searches are `noindex`; help
articles use `seoTitle` / `seoDescription`.

### A6. Tests for Part A

Unit tests for A1–A5; fake-API e2e for the page 200 / 301 / 404 routing (JS disabled).

### Checkpoint A

`npm run verify` green, the fake e2e green, everything committed, `PROGRESS.md` says "Prompt 07
Part A complete".

---

## Part B — The UI

### B1. Home

The CMS composition from the renderer when any block renders, else the existing fallback
unchanged (its baselines stay as they are). One `h1` (the page title, visually hidden when the
first block is the hero); sections in the admin's order with the DESIGN_LANGUAGE §6.1 rhythm.

### B2. Hero slider (island)

Server-rendered slides (the first one is the priority image; the others lazy), art direction
(`mobileMedia` under 768), the §6.3 scrim rule with `textHex` honoured only at AA. The island:
autoplay, pause/play, dots, previous/next, pause on hover and focus, reduced motion, `aria-roledescription`.

### B3. Countdown deal (island, lazy)

The end date printed on the server (Asia/Kolkata); the island fetches the API's clock once (the
`Date` header), counts down, pauses, and says "This offer has ended" at zero. The deal's products
as a rail.

### B4. Commerce blocks

CATEGORY_CIRCLES, FEATURED_COLLECTION, PRODUCT_GRID (the `columns` setting at desktop),
PRODUCT_CAROUSEL ("View all" only when the collection or category is known), with the existing
cards and rails.

### B5. Content blocks

USP_STRIP, TRUST_BADGES, RICH_TEXT, CUSTOM_HTML, IMAGE_WITH_TEXT, BANNER_FULL, BANNER_SPLIT,
VIDEO_EMBED (a facade: the poster and a play button; the allow-listed iframe loads on request;
nothing for other hosts), TESTIMONIALS, FAQ_ACCORDION (`<details>`), STORE_LOCATOR (the store
cards of B7; a directions link, no map embed), LEAD_FORM_CTA (the enquiry button), INSTAGRAM_GRID,
BRAND_STRIP, SPACER; NEWSLETTER_SIGNUP renders nothing.

### B6. Content and policy pages

`/{slug}`: the page header (title, excerpt, `heroMedia`) unless the first block is a hero; POLICY
pages as documents (narrow measure, last updated). The PDP's made-to-order notice links
"Cancellation terms" to the live `cancellation-policy` page (rendered on the server, hidden when
absent).

### B7. FAQ, help, stores and lead-form pages

As in §1 and §5. The FAQ page leaves out PRODUCT- and CATEGORY-targeted questions. The store card
is shared with STORE_LOCATOR. The lead-form page reuses the enquiry form (extracted from the
dialog, loaded lazily) with the shop's phone and WhatsApp as the no-JavaScript path.

### B8. Fake API

The home with every block type (an unknown type and empty blocks included) behind a scenario
switch (the existing home baselines stay the fallback), a fixture page with every type, a
scheduled block and a fake clock, CMS pages (live, renamed, retired), FAQs and groups, help
categories and articles with HTML to sanitise (`<script>`, `onerror`, `javascript:` links),
stores. A test-only revalidate secret for the fake stack.

### B9. Admin → Backend → Storefront proof (real local stack, no mocked JSON)

Use the **admin UI** (Playwright, real clicks and typing; login without printing credentials).
For each row: before and after on the storefront, the time to appear, then **restore** and prove
it with `npm run probe:local` and an admin-API snapshot diff.

| Change | What the storefront must show |
| --- | --- |
| Apply the home recipe (no recipe UI: add a block to the home) | the new block on `/` |
| Edit a block's text | the new text |
| Reorder two blocks | the new order |
| Schedule a block into the future | it disappears |
| Deactivate a block | it disappears |
| Publish a CMS page, then unpublish it | `/{slug}` 200, then 404 |
| Rename a page slug | the new URL renders; the old URL 301s (BC-19: expect a 404 and record it) |
| Add a FAQ | `/faq` shows it |

### B10. Visual review (image budget: at most 10 views, 2 per message)

Captures at 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812 into
`.artifacts/screens/07/` (home CMS and fallback, a CMS page, a policy page, FAQ, help, a help
article, stores, a lead-form page), contact sheets, notes in `NOTES.md`, and the design checklist.

### B11. Performance (production build against the local API)

JS per route vs `/` (+ 8 KB) measured like `bundle:report`; the PDP guard; HTML gzip (D30); home
LCP and CLS at 390×844 (4× CPU, 150 ms RTT) and at 1440×900; server calls per cold and warm
render; browser calls on arrival.

### B12. Tests

* Unit: A1–A5, the block parsers and predicates, the countdown arithmetic, the slider state.
* e2e on the fake API: every §1 row, JS disabled where it matters, axe (home with the slider
  paused and playing, a CMS page, FAQ, help, stores, lead form), keyboard walkthroughs of the
  slider and the FAQ.
* e2e on the real stack: content picked from the API by precondition (lead decision 10).
* `npm run e2e:dev`: the home and a content page with no console errors or hydration warnings.
* Visual baselines at 1440 and 390: the home (CMS; the existing fallback ones unchanged), a CMS
  page, FAQ, a help article, stores. Existing baselines unchanged.

### Checkpoint B

Everything in §6 is proven.

---

## 6. Definition of done (proven, not asserted)

| Requirement | Proof |
| --- | --- |
| Every row of §1 | the e2e assertions in its Proof column |
| Routes: 200 / 301 / 404 decided before rendering | unit + e2e on both stacks + `verify-production.sh` (home 200, a live CMS page 200 from the API, an unknown root path 404; read-only, no secrets; documented in `DEPLOY.md`) |
| CMS HTML only through the sanitiser | unit tests; no `dangerouslySetInnerHTML` outside `CmsHtml` (review) |
| Admin → storefront | the B9 table with times, restored, `probe:local` identical |
| Budgets | JS ≤ `/` + 8 KB on content pages, HTML ≤ 60 KB gzip, home LCP ≤ 2.5 s and CLS 0, the PDP guard green |
| Accessibility | axe clean incl. the slider paused and playing; keyboard walkthroughs |
| Hygiene | `npm run verify`, `npm run e2e`, `npm run e2e:dev`, `npm run e2e:real` green; small conventional commits that each typecheck; pushed; `origin/main` = `HEAD` |

## 7. Final message: the REPORT

End with this block (at most about 150 lines), then the RULES §14 handoff.

```
REPORT — Prompt 07 (home and CMS content)   [COMPLETE | PARTIAL: stopped after <task>]
A. Experience table (§1): each row → PASS/FAIL → the measured value where there is one
B. Files created and changed (grouped, one line each)
C. Routes: URL → decision → rendering → server calls per render (cold / warm)
D. Data: endpoints used, cache tags and lives, browser calls per interaction
E. Blocks: each of the 22 types → how it renders, its empty rule, anything the real data contradicted
F. Admin → Backend → Storefront proof: each B9 row → UI → result → time to appear → restored (Y/N)
G. Performance: JS per route (vs / + 8 KB), the PDP guard, HTML gzip, LCP / CLS
H. Accessibility: axe per state; keyboard walkthroughs; motion controls
I. Tests and gates: command → counts
J. Design QA checklist: each check → yes / fixed (what)
K. Decisions recorded (DECISIONS ids)
L. Backend gaps (BC-xx) and what Prompt 08 needs
M. Deviations from this prompt (and why)
N. Handoff block (RULES §14)
```
