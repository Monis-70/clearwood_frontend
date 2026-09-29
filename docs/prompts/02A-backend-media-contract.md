# PROMPT 02A — Backend: Media Contract for a Premium, Admin-Controlled Storefront (BC-1, BC-2, BC-2b, BC-3, BC-10)

> **Status: READY. Run this now.** Prompt 01 is reviewed; its decisions are locked in below
> (BC-2b = `SQUARE`, and the new BC-10).
> Paste this whole file as the first message of a **new** session opened in
> `C:\Users\mansuri.268\Desktop\clearwood-backend-repo` (a backend session).
> Running this prompt means the owner **approves these backend changes**. They must be small,
> additive, backward compatible and tested. **No deploy, no push, no merge.**
>
> **Why it matters**: the storefront never invents an image URL, so until this ships every
> category hero, collection banner, wood-finish swatch, store photo, banner placement and card
> hover image renders as nothing. This is the single biggest blocker to the storefront looking
> like a premium furniture brand.

You are a senior backend engineer on the ClearWood API. You follow this repository's constitution
exactly and leave the codebase better tested than you found it.

## 0. Read first (binding)

1. This repo: `.github/copilot-instructions.md`, then `docs/PROJECT_CONTEXT.md`, particularly:
   * §6 (R1–R13), §13 (media), §16 (storefront reads), §26 (CMS), §31 (query budgets);
   * §43–§46 (read path, caches, card payload), §48 (scoped invalidation);
   * §23 (**G1: no tautological assertions**).
2. The storefront contract (for context):
   * `C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\STOREFRONT_MASTER_UNDERSTANDING.md` §10
     and §15;
   * `C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\prompts\00-RULES.md` §5 (change
     protocol) and §10 (tooling pitfalls);
   * `C:\Users\mansuri.268\Desktop\frontend_clearwood\docs\design\MEDIA_BRIEF.md` (which image
     fills which slot, and at what ratio) and `docs\DECISIONS.md` **D1** (the 1:1 card frame that
     decides BC-2b).

**Repo facts**:

* The storefront is a separate Next.js repository. The `frontend/web` and `frontend/admin`
  workspaces named in this repo's root `package.json` do not exist here, so run gates **per
  workspace** (§5).
* This repo has 3 local, unpushed commits on `main`. Don't rewrite them.

## 1. Why

The storefront must be image-rich, and **every image must be admin-controlled**. The storefront
refuses to invent URLs, so today these slots stay empty:

| # | Current behaviour (verified) | Consequence |
| --- | --- | --- |
| BC-1 | `modules/cms/pageRenderer.service.ts` `mediaDto()` returns the stored `Media.url` column and rendition **`path`** (storage key) without a URL | CMS imagery (hero slides, banners, stories) can only use heavy originals |
| BC-2 | `ProductCardDto` carries only the PRIMARY image (`storefront.repository.ts` card include: `role: 'PRIMARY', take: 1`). Admins can already assign **HOVER** images (`admin_clearwood/src/features/catalog/products/tabs/media/gallery-model.ts`) and `/catalog/products/{slug}/gallery` returns them | no premium hover crossfade on product cards |
| BC-3 | Public DTOs return **media IDs only**, and no public endpoint resolves an ID: category `iconMediaId`, `bannerMediaId`, `mobileBannerMediaId`; collection `imageMediaId`, `bannerMediaId`, `mobileBannerMediaId`; `/content/banners` `mediaId`, `mobileMediaId` (also HERO_SLIDER `data.banners`); swatch `swatchMediaId` (card swatches, facet values, option values); navigation `iconMediaId`; `/content/stores` media; `/content/testimonials` `avatarMediaId` | no category or collection heroes, no banner placements (HOME_STRIP, CATEGORY_TOP, PDP_SIDEBAR, CART_PROMO, FOOTER), no wood-finish swatch images, no store photos |
| BC-10 | `contentSettingsSchema` accepts only `string \| number \| boolean \| null` (`shared/src/schemas/cms.ts:422`), so the array setting `site.usp_lines` cannot be written through the admin | the owner cannot correct the selling-point lines that the footer and the home fallback render |

## 2. Before changing anything

1. Run `git status`; the tree must be clean. Work on branch `feat/storefront-media-contract`.
   It may already exist (a session was started on 2026-09-29): if it points at `main`'s commit
   with no commits of its own, check it out and reuse it; otherwise create it from `main`. If it
   already has commits, stop and report them instead of guessing.
2. **Baseline gates** (record the results as a set):

   ```powershell
   npm run typecheck --workspace shared
   npm run typecheck --workspace backend
   npx eslint .
   npm run build --workspace shared
   npm run build --workspace backend
   npm run check:secrets
   npm run check:stock
   npm run check:seed-dates
   # Backend test suite (Docker, local MySQL only). Run from admin_clearwood:
   .\local-stack\stack.ps1 backend-test
   ```

   If anything is red before you start, record the failing **set** and don't fix unrelated
   failures.
3. **Measure first**: statement counts and response bytes (raw and gzip) for:
   * a 24-card `GET /catalog/products`;
   * `GET /catalog/categories/{slug}/landing`;
   * `GET /catalog/categories/tree`;
   * `GET /navigation/MAIN`;
   * `GET /catalog/collections`;
   * `GET /content/banners?placement=HOME_HERO`;
   * `GET /content/home`;
   * a PDP.

   Use `DEBUG_QUERY_COUNT` (§33) and the query-budget harness.
4. **Write the change record first**: a new `docs/PROJECT_CONTEXT.md` §51 "Storefront media
   contract", with **WHY / ENDPOINTS / RESPONSE CHANGE / BACKWARD COMPATIBILITY / TESTS** for each
   BC.

## 3. Changes

### BC-1 — URLs for CMS media

* In `mediaDto()`: set the top-level `url` from `storage.url(row.path)` (the driver-resolved value
  rather than the stored column). Add `url: storage.url(variant.path)` to **every** source and
  **keep `path`**.
* This covers every hydrated media object: slides, panels, items, icons, banners, avatars, logos,
  `heroMedia`, `seo.ogMedia`.
* **Tests**:
  * every media object from `/content/home` and `/content/pages/{slug}` has an absolute URL on the
    original and on each source, starting with the storage driver's public base;
  * `path` is still present;
  * the hydration statement count is unchanged (`cms-hydration.test.ts`, `query-budgets.test.ts`).

### BC-2 — A secondary (hover) image on product cards

* **Contract**: add `hoverImage: ProductImageDto | null` to `ProductCardDto` in
  `shared/src/types/storefront.ts` (additive, with a doc comment).
* **Query**: load the PRIMARY image and the first **generic** HOVER image (`variantId` null,
  `attributeValueId` null, lowest `position`) **in the same card query**. For example, filter on
  `role: PRIMARY` OR `role: HOVER` with both scopes null, order by `primaryMark desc, position asc`,
  and take 2. Use the same rendition labels as the primary (`CARD_RENDITION_LABELS`).
* **Mapper** (`card.mapper.ts`): pick the PRIMARY by role (never by index) and the first HOVER, or
  `null`.
* Every surface built on `toProductCard` gets it automatically: listing, curated rails, related,
  batch, CMS product blocks, wishlist, recently viewed.
* **Measure** the 24-card payload before and after, and record it. Statement counts must not change
  (the scale-invariance tests prove it).
* **BC-2b — add `SQUARE` to `CARD_RENDITION_LABELS`** (decided in Prompt 01; not `LARGE`).
  * **Why SQUARE.** The card frame is 1:1. `SQUARE` is the only preset with `fit: 'cover'`, so it
    returns a true 800×800 crop whatever the source ratio is, which covers a 322 px card at 2× and
    even at 2.625×. `LARGE` is `fit: 'inside'` (width 1024), so a 3:2 source yields 1024×683 and
    only the 683 px side is usable inside a square frame.
  * **It is always produced for product imagery**: `image.processor.ts` skips a preset only when
    `fit === 'inside' && preset.width > original.width`, and `SQUARE` is `cover`. With
    `withoutEnlargement: true` the output is `min(shortest side, 800)`, and product gallery images
    must already be ≥ `MIN_PRODUCT_IMAGE_DIMENSION` (default 1024), so 800×800 is guaranteed.
  * **Known limitation to document, not to fix here**: `SQUARE` crops with `position: 'attention'`
    (saliency), so it **ignores the admin's focal point** (`image.processor.ts:207`). That is
    harmless for a square source, which is what `MEDIA_BRIEF.md` requires for PRIMARY images. Note
    it in §51 and leave a focal-point-aware square crop as a future change.
  * **Budget**: keep it only if the 24-card `GET /catalog/products` **JSON** grows by ≤ 35% gzip.
    Measure the JSON, not the image bytes: extra `sources[]` entries are downloaded only when the
    browser's `srcset` selects them. If the budget fails, skip BC-2b and record the measured
    numbers and the decision.
* **Tests**:
  * a card with and without a HOVER image;
  * variant- or colour-scoped HOVER images are never used on cards;
  * the "card key set" consistency test is updated deliberately, never weakened;
  * query budgets are unchanged;
  * with BC-2b, every card image carries a `SQUARE` source of 800×800 for a ≥ 1024 px source, and
    a smaller square for a smaller source (never upscaled).

### BC-10 — Let the owner edit list settings (`site.usp_lines`)

* **Problem** (verified): `contentSettingsSchema` is
  `z.record(z.union([z.string(), z.number(), z.boolean(), z.null()]))`
  (`shared/src/schemas/cms.ts:422`), so `PUT /admin/content/settings` cannot carry an array. The
  seed stores `site.usp_lines` as a JSON array (`backend/prisma/seed/37-cms-settings.ts:46`) and
  the admin can only show it read-only. The storefront footer and the home fallback both render
  those lines, and one of them is an unverified claim the owner currently cannot correct.
* **Change**: allow a **list of strings** as a setting value.
  * Widen the value union with `z.array(z.string().trim().min(1).max(200)).max(20)`.
  * Persist it the way the setting's existing `valueType` expects (JSON), and keep the public
    response shape identical, so `GET /settings/public` still returns a real array.
  * Reject an array for a key whose stored `valueType` is not the JSON/list type, with a clear
    422 rather than silently stringifying it.
  * Nested objects stay unsupported.
* **Tests**: write then read `site.usp_lines` end to end; an over-long list and an over-long entry
  are refused; a string setting still round-trips; sending an array to a string-typed key is a 422;
  the public payload is unchanged for every other key.

> **Out of scope here** (a separate admin task the owner must approve): the admin UI has no field
> for the category icon and banners, the collection image and banners, or `SWATCH_IMAGE` attribute
> values, and store photos are edited as a raw "Photo IDs" text box. BC-3 makes those images
> *readable*; it does not make them *settable*. Record this in the handoff so it is not forgotten.

### BC-3 — Resolve media wherever a public DTO returns only an ID

* **One helper** (for example `modules/media/publicImage.service.ts`) batch-loads media by IDs in
  **one query**: variants filtered to the requested labels, `deletedAt` null, status `READY`. It
  maps them to `ProductImageDto` through `storage.url()`. Export the alias
  `PublicImageDto = ProductImageDto` and **don't invent a new shape**.
* **Add sibling fields next to the existing IDs. Keep every existing field unchanged.**

  | DTO (endpoint) | New fields | Labels |
  | --- | --- | --- |
  | `CategoryLandingDto.category` (`GET /catalog/categories/{slug}/landing`) | `bannerMedia`, `mobileBannerMedia` | DESKTOP, MOBILE, LARGE, XLARGE |
  | `CategoryLandingDto.children[]` | `iconMediaId` (add if missing) + `iconMedia` | SMALL, MEDIUM |
  | `CategoryNode` (`GET /catalog/categories/tree`) | `iconMedia`, **only if** it fits the tree's cache/query budget; otherwise document | THUMB, SMALL |
  | `CollectionDto` (list and detail) | `image`, `banner`, `mobileBanner` | MEDIUM, LARGE / DESKTOP, MOBILE, LARGE |
  | Public banner DTO (`GET /content/banners`, and HERO_SLIDER `data.banners`) | `media`, `mobileMedia` | DESKTOP, MOBILE, LARGE, XLARGE |
  | `ProductSwatchDto`, `FacetValueDto`, `OptionValueAvailabilityDto` | `swatchImage` | THUMB |
  | `NavigationNode` | `icon` | THUMB, SMALL |
  | `/content/stores` items | `images` | MEDIUM, LARGE |
  | `/content/testimonials` items | `avatar` | THUMB, SMALL |

* **Query budget**: each response adds **at most one** batched media statement. Record the
  statement counts before and after, and stay within the ceilings in
  `backend/src/perf/queryBudgets.ts`. Never raise a ceiling without the recorded justification that
  file requires.
* **Invalidation**: a media write (replace, reprocess, delete, restore, alt text, focal point) must
  drop every cache that now embeds these URLs. Extend the targeted invalidation in
  `catalogCache.service` (§43) to cover categories, collections, navigation, banners, stores and
  testimonials, and prove it with tests (replace an asset → the next public read shows the new URL).
* **Tests for every field**: resolved when set; `null` when unset, deleted or not `READY`; IDs
  unchanged; statement counts within budget.

## 4. Documentation (R11)

* OpenAPI registry schemas updated for every changed DTO. The `api.test.ts` ratchet stays green.
* `docs/api/07-storefront.http` and `docs/api/10a-cms.http` gain requests that show the new fields.
* A README "How to verify" step, `PROJECT_CONTEXT.md` §51 and a `ROADMAP.md` entry.

## 5. Gates (end state, compared with the baseline set)

Run everything in §2.2 again. The failing set must be no larger than the baseline, the query
budgets must hold, and every new test must pass.

## 6. Admin compatibility (do not modify `admin_clearwood`)

* In `C:\Users\mansuri.268\Desktop\admin_clearwood`, run `npm run contracts:check` (must pass) and
  `npm run contracts:check -- --against-backend` (expected to report drift in the shared files you
  changed).
* List exactly which files drift, and write the owner's re-sync command in the handoff:
  `npm run contracts:sync -- --backend ../clearwood-backend-repo`, then `npm run verify`.
* Because every change is additive, the admin's code should need no changes. Say so only if you
  verified it.

## 7. Commits

One conventional commit per BC on `feat/storefront-media-contract`: `feat(cms): …`,
`feat(storefront): …`, `feat(media): …`. Do not merge, push or deploy.

## 8. Handoff

Use the RULES §14 block, plus for each BC:

* the files changed and tests added;
* statement counts and payload bytes, before and after;
* any skipped part (for example BC-2b), with the reason;
* what the storefront gains once this is deployed.

Also list the deployment steps the owner must run later: build, migrate (none expected), restart
PM2, flush the `cw:` cache prefixes.
