# PROMPT 02B — Backend: One URL Scheme, Clean Sitemap, Safe Caching, SSR-Ready Rate Limits, Sharp Category Tiles, True Category Counts (BC-4 to BC-7, BC-11, BC-12)

> **Status: READY.** Run it in a backend window whenever convenient, and **before Prompt 09**
> (BC-7 protects signed-in responses) and before launch (BC-5, BC-6). It doesn't block 04 or 05:
> backend tests use their own database (`clearwood_test`), so it can run alongside them.
> Paste this whole file as the first message of a **new** session opened in
> `C:\Users\mansuri.268\Desktop\clearwood-backend-repo`.
> Branch from `feat/storefront-media-contract` (02A, @ `cad49c2`), or from `main` if 02A was merged.
> Running this prompt means the owner **approves these changes**. **No deploy, push or merge.**

You are a senior backend and security engineer on the ClearWood API.

## 0. Read first (binding)

* The same reading list as Prompt 02A §0, plus `docs/PROJECT_CONTEXT.md` §16 (resolver), §42
  (Redis and rate limits, `TRUST_PROXY`), §45 (visibility rule) and §47 (effective category
  visibility).
* `C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\STOREFRONT_BLUEPRINT.md` §Q (SEO) and §T
  (topology).

**Process**: create branch `feat/storefront-seo-limits`. Take the baseline gates exactly as in
02A §2. Write `docs/PROJECT_CONTEXT.md` §52 (**WHY / ENDPOINTS / RESPONSE CHANGE / BACKWARD
COMPATIBILITY / TESTS**) before coding.

## 1. Changes

### BC-4 — One category URL scheme

* **Problem**: `services/navigation.service.ts` `resolveUrl()` emits `/c/{slug}` for CATEGORY
  items. The sitemap, `seoService.metaFor` canonicals, the category landing `canonicalPath` and the
  resolver's `ENTITY_PREFIX` all use `/{slug}`.
* **Change**: emit `/${slug}`.
* **Before editing**, check the admin with `git grep -n '/c/' -- src` in `admin_clearwood`, and
  record whether it displays or depends on this URL (don't modify the admin).
* **Tests**: update the navigation tests deliberately, and assert the new value equals the sitemap
  category URL for the same category.

### BC-6 — A sitemap that lists only real pages

* **Products**: `status ACTIVE`, `deletedAt` null, visibility not `HIDDEN`, and `publishedAt` null
  or ≤ now. **Reuse the storefront visibility predicates** in `repositories/storefront.repository.ts`
  (reachable pages) instead of writing new ones.
* **Categories**: the effective live IDs (`categoryService.liveIds`), so a category with an
  inactive ancestor is excluded.
* **Collections**: active and inside their window (`liveCollectionWhere`).
* **Tests**, one per state: draft, archived, hidden, scheduled, soft-deleted, child of an inactive
  parent, collection outside its window. Each must be absent, while a live one is present (G1: also
  assert the section isn't trivially empty).

### BC-7 — Never let a shared cache store personalised responses

* In `controllers/storefront.controller.ts` and `controllers/cms.controller.ts` (`withETag`), when
  `req.auth` is set, send `Cache-Control: private, max-age=<same>` (keep the ETag). Anonymous
  responses are unchanged.
* **CMS**: when the device came from the User-Agent (no explicit `device`), add
  `Vary: User-Agent`. Apply the same to `/content/announcement`.
* **Tests**:
  * anonymous → public;
  * customer cookie → private;
  * explicit device → no `Vary: User-Agent`;
  * user-agent device → `Vary: User-Agent`;
  * the 304 / ETag behaviour is unchanged.

### BC-11 — Category images big enough to be tiles

* **Problem** (verified in `shared/src/constants.ts` `PUBLIC_IMAGE_RENDITIONS`): tree nodes carry
  `icon` = THUMB and SMALL (≤ 320 px) and landing children carry `categoryTile` = SMALL and MEDIUM
  (≤ 640 px). The storefront shows those images as 4:5 tiles (the home "Shop by category" from the
  tree, and the sub-category row on landings), about 330 CSS px wide on desktop, so they need
  about 660 px at 2×. Tree tiles are visibly soft today.
* **Change**: a new label set for tree-node images, `treeTile: ['SMALL', 'MEDIUM', 'LARGE']`, used
  by `CategoryNode` only; add `LARGE` to `categoryTile`. **Navigation icons keep `icon`**
  (THUMB, SMALL). No new statements: this only widens the rendition filter of the existing batched
  media query.
* **Measure** the `GET /catalog/categories/tree` and landing payloads (raw and gzip) before and
  after, with and without icons set, and record them in §52. The tree was at its statement ceiling
  (2 of 2) with icons set; confirm it still is, and that no ceiling moved.
* **Tests**: a tree node and a landing child with an image expose the new labels; navigation icons
  are unchanged; the statement counts are unchanged.

### BC-12 — Category counts that include sub-categories

* **Problem** (found by storefront Prompt 03B): `productCountCache` counts only products listed
  **directly** under a category (`backend/src/repositories/product.repository.ts`,
  `countByCategory`). Parent categories therefore show 0 or too few in the storefront's menu and
  category cards, although their listing (which includes descendants) has many products.
* **Change**: expose a `listingCount` on `CategoryNode` (tree) and on landing `children[]`: the
  number of **distinct** live products the listing would return for that category (itself plus
  its live descendants, honouring the same visibility rules). Compute it in the same refresh as
  `productCountCache`, never per request. Keep `productCountCache` unchanged.
* **Tests**: a product in two sibling categories counts once for the parent; draft, hidden and
  scheduled products are excluded; a child under an inactive parent is excluded; the count
  equals the listing's `totalCount` for the same category; statement counts unchanged.

### BC-5 — Rate limits that work behind a server-rendered storefront and carrier NAT (security-sensitive; implement exactly)

**a. Trusted SSR client**

* New optional env `INTERNAL_SSR_TOKEN`: at least 32 characters when set, refused as a placeholder
  by the production guard, and documented as `[TUNE]` in `backend/.env.example`.
* `middleware/rateLimiter.ts` `apiRateLimiter.skip` returns true **only when all three hold**:
  * the token is configured;
  * header `x-cw-internal` equals it (`timingSafeEqual`, equal lengths);
  * `req.socket.remoteAddress` is loopback (`127.0.0.1` or `::1`). Check the **socket, not
    `req.ip`**, so `X-Forwarded-For` can't fake it.
* With the variable unset, behaviour is **identical to today**. The named `authRateLimit` limiters
  are **never** skipped.

**b. Per-shopper keys for shopping actions**

* `middleware/authRateLimit.ts` gains `keyBy: 'ip+identifier'` (the default, today's behaviour)
  and `'principal'`.
* `'principal'` keys on the customer id when authenticated, else the **verified** guest cart
  session id from a valid `cw_cart` cookie (use the existing cart-identity verifier; never trust
  an unsigned value), else the IP.
* Apply `'principal'` only to `cart-write` and `product-view`. Credential and enquiry limiters stay
  as they are.

**c. Documentation** (`infra/README.md`): recommended production values (owner decision):
`TRUST_PROXY=loopback`; IPv6 on the public vhost; `proxy_set_header X-CW-Internal "";` on every
public nginx location (strip it); starting values for `AUTH_RATE_LIMIT_MAX` and `RATE_LIMIT_MAX`
with the reasoning; how the storefront server sends the header.

**Tests** (neutral, behaviour-focused):

* the skip happens only with token + loopback socket;
* the same header from a non-loopback socket is not skipped;
* a spoofed `X-Forwarded-For` is not skipped;
* with the token unset, the limiter counts exactly as before;
* two guest carts behind one IP get separate `cart-write` budgets;
* a forged `cw_cart` cookie falls back to IP keying;
* limits are still enforced per principal.

## 2. Optional (only after everything above is green, one commit each)

* **BC-8**:
  * `contentPageQuerySchema` gains `device: 'ALL'`, which returns every block with a new
    `deviceVisibility` field on `RenderedBlock` (so one cached page can serve all devices through
    CSS);
  * `/content/announcement` accepts `?device=`;
  * default behaviour is unchanged.
* **BC-9**: `OrderDto.cancellable: boolean` and `cancelReason`, computed by the same rule the cancel
  endpoint enforces (one shared function, tested at both call sites).

## 3. Documentation, gates, admin compatibility, commits, handoff

As in 02A §4–§8, with §52 in place of §51. Also re-run the 02A tests to prove BC-1 to BC-3 still
pass. In the handoff, state the exact nginx lines and env values the owner must set for BC-5 to
take effect in production.
