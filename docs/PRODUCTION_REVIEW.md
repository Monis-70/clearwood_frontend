# ClearWood production review: admin uploads, missing pages and the road to launch

> Lead review of all three repositories, 2026-11-12. Heads reviewed: storefront `53a97fc`,
> admin `a2a4f02`, backend `cad49c2` (each equal to its `origin/main`). Evidence was gathered on
> the local stack (API :7181, admin :3000, a **production build** of the storefront on :3101).
> The production site could not be opened from this PC: the corporate proxy answers every request
> to the domain with `403 Internet Security by Zscaler`, so production is **UNKNOWN** here and
> section 5 gives a read-only script to run on the server instead.

## 0. Summary

1. **"Page not found" is expected today: the storefront has one page.** Only `/` exists. The
   menus and the API's sitemap point at 268 other URLs (categories, products, collections,
   help, about, contact, track order); every one of them answers 404. Prompts 05 to 12 build them.
2. **Most admin uploads have nowhere to appear yet.** The home page shows product cards, category
   tiles and the footer banner. Hero banners, CMS blocks, category and collection banners, the
   product gallery, store photos and testimonials are stored and served by the API but no
   storefront page renders them.
3. **Two rules hid uploads that did have a slot.** Fixed in this session (decision D22): category
   tiles appeared only once *every* category had an image, and an image at another ratio than its
   slot was hidden.
4. **A real data-loss bug in the backend.** Replacing an image with a file of the **same name**
   deleted the new files: all 13 URLs of the asset answered 404 and the image vanished from the
   admin and the storefront. Fixed in this session, with a regression test.
5. **Edits are not instant.** Nothing tells the storefront that the admin changed something: a
   product image shows after about 1 minute (measured 61 s), menus, categories, banners,
   settings and CMS after up to 5 minutes. The backend already has one place that knows every
   change (its cache invalidation); it should call the storefront's `/_cw/revalidate` (BC-13).
6. **Production settings decide whether images load at all**, and they cannot be seen from here:
   the API's `PUBLIC_MEDIA_BASE_URL` defaults to `http://localhost:7180/media` with no production
   guard and is not in the backend runbook; the admin's CSP allows no media host by default (a
   local rehearsal with the real nginx configs loaded 0 of 48 admin thumbnails that way, §5.1).
   Run `deploy/scripts/verify-production.sh` on the server (section 5).
7. **The backend and the admin are close to complete; the storefront is the critical path.**
   Payments, SMS, e-mail and courier are on hold by decision, so a launch is COD-only with manual
   shipping and no e-mail unless those are switched on.

## 1. Method

| What | How |
| --- | --- |
| Page coverage | crawled every link on the home page (desktop and mobile user agents) and every URL in the sitemap, following redirects |
| Upload visibility | signed in to the admin UI with Playwright (Edge), uploaded generated test images, made the same edits the owner makes (Media tab, category image, banners, replace), then read the public API, the storefront HTML and the rendered page; every change was undone afterwards |
| Freshness | timed the storefront after an admin save with a warm page cache (steady state), without any manual refresh |
| Code | read the media pipeline, caches, rate limits, deploy kits and runbooks of all three repositories |

## 2. What happens when the owner uploads in the admin (tested)

| Upload or edit in the admin | Public API | Storefront before this session | Storefront now |
| --- | --- | --- | --- |
| Product image, Media tab: *Make primary* then **Save gallery** | at once | card shows the SQUARE rendition after **61 s** (rails cache 60 s) | same (BC-13 makes it seconds) |
| Category image (4:5), one of 15 shelf categories | at once | **not shown**: text cards until all 15 had an image | **shown** as a 4:5 tile; the others keep their typographic tile |
| Category image at another ratio (4:3) | at once | **not shown** (no rendition at 4:5) | **shown**, cropped to 4:5 (soft until BC-11) |
| Footer banner at 3:2 | at once | shown (after up to 5 min) | same |
| Footer banner at 16:9 | at once | **not shown** | **shown**, cropped to 3:2 |
| Home hero banner (`HOME_HERO`) and every placement except `FOOTER` | served | not rendered: no slot yet | Prompt 07 (05, 06, 09 for category, product and cart placements) |
| Home page blocks (hero, image + text, galleries, product rails …) | served | only the page title and description are read | Prompt 07 |
| Category banner, collection image and banner | served | no category or collection page | Prompt 05 |
| Product gallery, lifestyle, dimension sheet, video | served | no product page (the hover image works on cards) | Prompt 06 |
| Store photos, testimonials, brand logos, menu icons, social image | served | not rendered | Prompt 07 |
| Logo and favicon | **no admin setting exists** | typographic wordmark, empty favicon | BC-16, or SVG files in the storefront repository |
| *Replace file* in the media library with a same-named file | **all 13 files answered 404** | image broken everywhere | **fixed** (new storage keys on replace, test added) |

Notes from the test:

* The product Media tab stages *Make primary*, order and alt text until **Save gallery**; an
  unsaved-changes guard protects it. Owners who leave without saving see no change.
* Trashing an image that a category still uses is allowed (only the permanent delete answers
  `409 MEDIA_IN_USE`). The product Media tab warns about trashed images; the category and banner
  editors should too (AD-6).
* Category tiles come from the tree, which carries renditions only up to SMALL (320 px wide):
  sharp on ordinary screens, soft on 2× screens until **BC-11** (already in 02B).

## 3. Why pages show "page not found"

| URL type | Found in menus or sitemap | Answer | Built by |
| --- | ---: | --- | --- |
| `/` | 1 | 200 | done |
| one segment: categories, CMS pages, `/track-order`, `/contact-us`, `/about-us` … | 176 | 404 | 05 (categories), 07 (pages), 11 (track order) |
| `/products/{slug}` | 71 | 404 | 06 |
| `/collections/{slug}` | 5 | 404 | 05 |
| `/help/…` | 16 | 404 | 07 |
| `/c/{slug}` (menu links) | | 301 to `/{slug}`, then 404 | 05 |

The storefront serves the API's `robots.txt` and `sitemap.xml` (`next.config.ts` rewrites), so
search engines are invited to crawl all of them. Until Prompts 05 and 06 are live: do **not**
submit the sitemap to Search Console, and keep marketing links pointed at `/`.

## 4. Root causes, ranked

| # | Cause | Effect | Status |
| --- | --- | --- | --- |
| R1 | Storefront has only the home route | every other page 404s | plan: Prompts 05 to 12 (section 7) |
| R2 | Home shows only cards, tiles and the footer banner | most uploads have no slot | plan: 05, 06, 07 |
| R3 | Category tiles were all-or-nothing | one uploaded category image stayed invisible | **fixed** (D22, [page.tsx](../src/app/%5Bdevice%5D/(home)/page.tsx#L79)) |
| R4 | Frame-exact rendition rule (D18) | an image at another ratio was hidden | **fixed** for tiles and footer (`crop` option, [resolve.ts](../src/lib/media/resolve.ts#L147)); future slots: BC-14 + admin crop (AD-1) |
| R5 | Same-name replace deleted the new files | image lost (404) until re-uploaded | **fixed** in the backend (`media.service.ts`, test in `tests/media-api.test.ts`) |
| R6 | No push from the backend to the storefront cache | 1 to 5 minutes of stale pages after an edit | plan: BC-13 |
| R7 | `PUBLIC_MEDIA_BASE_URL` defaults to `http://localhost:7180/media`, unguarded, absent from the runbook | if left unset, **no image loads** for any visitor or in the admin | verify (section 5); plan: BC-15 |
| R8 | Admin CSP `img-src` takes `MEDIA_HOSTS`, empty by default | admin previews blocked when media live on the storefront host (reproduced in §5.1: 0 of 48 thumbnails) | verify; set `MEDIA_HOSTS` |
| R9 | `CACHE_DRIVER=memory` in `.env.example`, four PM2 workers | edits reach one worker at a time | verify; Redis is the documented production setting |

Cache windows today (storefront `src/lib/api/endpoints.ts`, backend Redis is invalidated on every
admin write): product rails and listings 60 s, product detail 120 s, category tree, menus,
settings, CMS, banners, announcement, stores, FAQs 300 s. Pages are regenerated in the background,
so the first visitor after the window still sees the old page once.

## 5. Production configuration to verify on the server

From the VPS, as the deploy user, in the storefront kit checkout:

```bash
cd /var/www/clearwood-storefront/kit && git pull --ff-only
WWW_HOST=www.clearwoodfurnitures.shop APEX_HOST=clearwoodfurnitures.shop \
  ADMIN_HOST=<the admin host> BACKEND_ENV=/srv/clearwood/backend/.env \
  bash deploy/scripts/verify-production.sh
```

It only reads (GET requests, one unauthenticated POST that must answer 401) and prints no secret.
It reports PASS / WARN / FAIL for:

| Check | FAIL means | Fix |
| --- | --- | --- |
| media URL origins in the API's answers | `localhost`, `127.0.0.1` or `http://` in image URLs | API `.env`: `PUBLIC_MEDIA_BASE_URL=https://www.<domain>/media` (served by both nginx sites), restart PM2 |
| each sampled image loads through nginx | 404 or not an image | nginx `/media/` location, upload folder permissions |
| storefront and admin CSP `img-src` | the media origin is blocked | storefront `CLEARWOOD_MEDIA_ORIGINS` + redeploy; admin `MEDIA_HOSTS=… render-nginx.sh full` |
| pages, unknown URL, `/_cw/status` | wrong status | 404s are WARN until the pages are built |
| `robots.txt` sitemap line, sitemap sample | sitemap host is not the site | API `SITEMAP_BASE_URL` |
| `/_cw/revalidate` on localhost | 404 = no secret, edits wait for the cache | `CLEARWOOD_REVALIDATE_SECRET` in `shared/.env.production` |
| http to https, apex to www, certificate expiry | redirect missing | `render-nginx.sh full` |
| API settings (non-secret keys only) | media URL on localhost | as above; WARN for `TRUST_PROXY` not `loopback` and a relative `LOCAL_UPLOAD_DIR` |

A dry run against the local stack gave the expected results (local `http://localhost:7181` media
flagged, all 14 sample pages 404, revalidation configured).

### 5.1 Local production rehearsal (all three apps, with data and images)

Because the live site cannot be opened from this PC, production was rebuilt locally: the **real
nginx templates** of the storefront and admin repositories (rendered like `render-nginx.sh`) in an
nginx container with TLS (self-signed certificate) for `www.clearwood.test`, `clearwood.test` and
`admin.clearwood.test`; the storefront production build behind it; the admin static export built
like its `deploy.sh`; the API in `NODE_ENV=production` with `PUBLIC_MEDIA_BASE_URL` on the site
host, `TRUST_PROXY=loopback` and secure cookies. Edge (Playwright) drove the admin UI.

| Check | Result |
| --- | --- |
| Admin sign-in through nginx | works; `cw_adm_*` cookies `Secure`, tokens `HttpOnly`, scoped to the admin host |
| Admin media library with `MEDIA_HOSTS` left empty (the deploy default) | **0 of 48 thumbnails load, 96 CSP refusals** |
| Same, with `MEDIA_HOSTS=https://<storefront host>` | 48 of 48 load, 0 CSP refusals |
| Admin console | 17 × 404 per page for route-prefetch files (`__next.…txt`), and the media page's own prefetch was proxied to the API; **fixed** in `admin.conf.template`: 0 errors |
| Uploads through the admin host | 15 category images (one at 4:3), a footer banner, a home hero banner, a product photo through the Media tab |
| Same-name replace through the media library UI | new files 15/15 answer 200 through nginx, URLs changed, old files gone |
| Storefront desktop and phone (`https://www.clearwood.test/`) | 48/48 and 32/32 images load, 15/15 category tiles, footer banner, the replaced product photo; 0 console errors; every image same-origin |
| Home hero banner | not shown: no hero slot yet (Prompt 07) |
| `verify-production.sh` on the rehearsal | **0 FAIL**; WARN only for the 14 unbuilt pages, the sitemap (24 of 25 sampled URLs 404) and the certificate read (no DNS for the test names) |
| Headers through nginx | storefront CSP, HSTS, `X-Frame-Options`; media `max-age=2592000`; admin CSP, HSTS, `no-cache` |
| API log | 0 errors, 0 responses ≥ 500; one warning per refresh: `GET /navigation/MOBILE` → 404 (no MOBILE menu in the data) |

Findings for the server: nginx 1.25+ warns that `listen … http2` is deprecated (use `http2 on;`);
after changing `PUBLIC_MEDIA_BASE_URL`, clear the API's Redis keys and revalidate the storefront,
or cached payloads keep the old image URLs for up to 5 minutes; a 3:2 footer banner at full width
is about 900 px tall on desktop (cap its height in the design pass).

## 6. Review by repository and folder

### 6.1 Backend (`clearwood-backend-repo`)

Strong: one shared contract package, optimistic versions, idempotency keys, CSRF, an audited
admin, a single cache-invalidation hub, guest cart and guest checkout, COD, a sitemap and a
resolver for renamed slugs, over 1,150 tests, preflight and production-secret gates.

| Folder | Improvement | Priority |
| --- | --- | --- |
| `backend/src/modules/media` | **Done**: replace and reprocess write new keys (`r<random>-name`) and delete only keys the asset no longer uses. Next: a scheduled orphan clean-up (`gc` exists as a manual dry run); serve the original only through renditions | P0 done |
| `backend/src/config` | BC-15: in production, warn at boot and fail `preflight` when `PUBLIC_MEDIA_BASE_URL`/`MEDIA_CDN_BASE_URL` is `localhost`, `127.0.0.1` or `http://` | P0 |
| `backend/src/modules/catalog-admin` (`catalogCache.service.ts`) | BC-13: after each invalidation, send the matching storefront tags (any catalog prefix → `catalog`, `nav:` → `nav`, `cms:*` → `cms`, plus `banners`, `settings`, `announcement` from their own writes), debounced about 1 s, as `POST {STOREFRONT_REVALIDATE_URL}` with the secret header; a failed call is logged and never fails the write. Banners need their own hook (the API does not cache them) | P1 |
| `backend/src/middleware` | BC-5: let the storefront's server renders through the per-IP limiter with a shared secret header (`x-cw-internal`): all of them come from 127.0.0.1 and share one 120/min bucket, which catalog pages and crawlers will exhaust | P1, before 05 goes live |
| `backend/src/modules/media` + `shared/src/constants.ts` | BC-14: slot presets cropped around the admin focal point (tile 4:5, banner 3:2, hero 16:9 desktop / 4:5 mobile), so every slot gets an exact rendition and the storefront never crops blindly. SQUARE ignores the focal point today | P2 |
| `backend/src/services/product.service.ts` | `toMediaDto` prefers the stored `Media.url` over `storage.url(path)`: after a domain or CDN change these URLs go stale. Always derive from the path | P2 |
| `backend/src/modules/cms` + `shared/src/schemas/cms.ts` | BC-16: `site.logo_media_id` and `site.favicon_media_id` (or keep the logo as a file in the storefront); make `seo.og_default_media_id`, FAQ and help icons and testimonial photos resolved images (still ID-only) | P2 |
| `backend/src/modules/payments`, `notifications`, `fulfilment` | on hold by decision. For launch decide: SMTP (order confirmations, password reset), SMS OTP or e-mail login only, Razorpay or COD-only, Shiprocket or manual shipping | launch blocker for online payment |
| `backend/prisma` | daily MySQL dump with retention and a tested restore; the 02B BCs (BC-4 to BC-7, BC-11, BC-12) before Prompt 09 | P1 |
| `infra/` | the runbook predates nginx: add `PUBLIC_MEDIA_BASE_URL`, `TRUST_PROXY=loopback`, an absolute `LOCAL_UPLOAD_DIR` outside the checkout (for example `/var/lib/clearwood/uploads`) with a backup, Redis as required, log rotation (`pm2-logrotate`) | P0 |
| `.github/` | no CI: run lint, typecheck and the suite (MySQL + Redis services) on every push | P1 |
| `docs/` | OpenAPI debt (172 routes) shrinks as routes are touched | P3 |

### 6.2 Admin (`admin_clearwood`)

Strong: every non-held admin route has a screen, permission-aware UI, versioned edits with
conflict dialogs, an upload queue with progress, image fields for categories, collections and
every CMS image (since `8eb46e7`), and a real-backend e2e proving that admin edits reach the
public API.

| Folder | Improvement | Priority |
| --- | --- | --- |
| `src/features/media` (`image-field.tsx`, `upload-panel.tsx`) | AD-1: each image field names its slot and ratio ("Category tile, 4:5, at least 1200 × 1500"), shows the crop the storefront will use with the focal point, and offers a crop step before upload | P1 |
| `src/features/content` (banners, pages) | say where each banner placement appears on the storefront today; hide or mark placements without a storefront slot until Prompt 07 | P1 |
| `src/features/catalog` | after BC-13, a "Live on the storefront" confirmation; set `STOREFRONT_URL` at deploy so "View on storefront" links appear once Prompts 05 and 06 ship | P1 |
| `src/features/media` (library) | AD-6: warn before trashing an image a category, collection or banner still uses (products already warn) | P2 |
| `contracts/` | pinned to backend `c553f92`; run `npm run contracts:sync` against `cad49c2` (CURRENT_STATE §1) | P1 |
| `deploy/` | `MEDIA_HOSTS` is **required** when media are served from the storefront host: with the default (empty) the rehearsal loaded 0 of 48 thumbnails. **Done**: a `location ~ /__next\.` that maps the router's prefetch names to the export's folders (removes 17 × 404 per page) | P0 |
| `e2e-real/` | extend `storefront-sync.spec.ts` to assert the **rendered storefront**, not only the public API, once BC-13 exists | P2 |

### 6.3 Storefront (`frontend_clearwood`)

Strong: strict contracts and gates (G-A to G-G), budgets (`/` 142.8 KB JS of 150), Cache
Components with tag revalidation, device-segment prerendering, same-origin API, CSP, branded
404, a frame-aware image pipeline, a tested deploy kit with atomic releases and rollback.

| Folder | Improvement | Priority |
| --- | --- | --- |
| `src/app` | build the missing routes in prompt order (section 7). Static routes before the catch-all; `notFound()` must stay a server-rendered 404 (D21) | P1 |
| `src/lib/media` | **Done**: `crop` option (D22). Use it only for slots where a crop is acceptable; replace it with BC-14 exact renditions when they exist | done |
| `src/components/catalog` | **Done**: a tile per category image. Polish: photo tiles carry the name below and typographic tiles inside, so a mixed rail has uneven captions; align them in 05 | P2 |
| `src/lib/api` | send the BC-5 token from server renders (`CLEARWOOD_INTERNAL_TOKEN` is already wired); keep the browser budget for client calls | P1 |
| `src/app/%5Fcw/revalidate` | the endpoint works and is guarded; nothing calls it yet (BC-13) | P1 |
| `deploy/nginx` | `/media/` is proxied to Node; with the local storage driver serve it from disk (`alias` to the upload folder, `expires 30d`, `immutable`): faster and no API load. Keys are unique per upload now, so long caching is safe | P2 |
| `deploy/scripts` | **Done**: `verify-production.sh`. Run it after every deploy | P0 |
| `e2e`, `e2e-real` | add an admin-to-storefront render test per slot (upload → revalidate → image in the page) | P2 |
| (new) observability | error reporting for server and browser errors, uptime checks on `/` and `/ready`, a 404 log review | P1 |
| (new) CI | `npm run verify` on every push | P1 |

### 6.4 Server

| Topic | State | Do |
| --- | --- | --- |
| Backups | none documented in any runbook | nightly `mysqldump` + upload folder sync off the VPS, 14-day retention, restore drill |
| Monitoring | none documented | uptime checks (storefront `/`, API `/ready`, admin `/`), disk and memory alerts, certificate expiry alert |
| Processes | API: PM2 cluster ×4; storefront: one process (its page cache lives in memory) | keep one storefront process until a shared cache handler exists |
| Rate limits | 120 requests/min per IP for the whole API by default | set `TRUST_PROXY=loopback`; BC-5 for server renders |
| nginx | `listen 443 ssl http2` is deprecated in nginx 1.25+ (warning on every reload) | `listen 443 ssl;` + `http2 on;` in both templates when the server's nginx is 1.25 or newer |

## 7. Plan to a production e-commerce launch

Each phase ends with its gate green and the verify script run on the server.

| Phase | Content | Exit criterion |
| --- | --- | --- |
| **0. Correct what exists** (now) | run section 5 and fix every FAIL; deploy this session's backend fix and storefront D22; Redis, `TRUST_PROXY=loopback`, absolute upload folder + backups; do not submit the sitemap yet | verify script 0 FAIL; a replaced image keeps loading |
| **1. Edits show at once** | BC-13 webhook, BC-15 media URL guard, admin slot guidance (AD-1) | an admin edit visible on the storefront within 5 s in an e2e |
| **2. Catalog live** | 02B (BC-4 to BC-7, BC-11, BC-12), BC-5, Prompt 05 (categories, listings, filters, collections), Prompt 06 (product page, gallery, pincode, enquiry); then `STOREFRONT_URL` in the admin and the sitemap submitted | crawl: 0 menu or sitemap URLs answer 404 |
| **3. Content and search** | Prompt 07 (home blocks, banners, CMS pages, help, FAQ, stores, testimonials), Prompt 08 (search) | every banner placement and block type the admin offers has a storefront slot |
| **4. Buying** | Prompt 09 (cart, wishlist), 10 (sign-in, account), 11 (checkout COD, orders, tracking); SMTP for order and password e-mails | a guest and a customer can order end to end; the admin sees the order |
| **5. Harden and launch** | Prompt 12 (performance, accessibility, security headers, load test, error monitoring), payment gateway decision, courier decision, legal pages a gateway asks for (terms, privacy, refunds and cancellation, shipping, contact) | launch checklist signed off |

New change requests from this review: **BC-13** storefront revalidation webhook, **BC-14** focal-point
slot renditions, **BC-15** production media URL guard, **BC-16** logo and favicon settings;
**AD-1** slot guidance and crop, **AD-6** in-use warning on trash.

## 8. Changes made in this session

| Repository | Change | Proof |
| --- | --- | --- |
| backend (uncommitted, branch `feat/storefront-media-contract`) | `backend/src/modules/media/media.service.ts`: replace and reprocess store under new keys and delete only stale keys; `backend/tests/media-api.test.ts`: 2 tests (Prettier also re-wrapped one existing line there) | the same-name test failed before the fix (404) and passes after; media suites 52/52 |
| storefront (uncommitted) | `resolveImage` `crop` option + 2 tests; category tile and footer panel use it; tiles as soon as one category has an image; D22; PAGE_BLUEPRINTS §3b amended; `deploy/scripts/verify-production.sh`; this review | `npm run verify` exit 0 (195 tests, 7/7 gates, budgets); re-test: the three hidden uploads now render |
| admin (uncommitted) | `deploy/nginx/admin.conf.template`: route-prefetch location | rehearsal: 0 console errors, prefetch files and `/media` page 200, uploads under `/media/` still served by the API |

The rehearsal (§5.1) used the test hosts only; its data was removed afterwards (18 files, 15
category images, 2 banners, the product photo), its container stopped, and the storefront rebuilt
with its normal local settings.

Nothing was pushed or deployed, and every record created on the local stack was removed. To ship:
commit and push each repository, then on the server pull and redeploy the API (`git pull`,
`npm ci`, `npm run build`, `pm2 reload clearwood-api`) and the storefront
(`bash deploy/scripts/deploy.sh main`).
