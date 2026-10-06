# PROMPT 04 — Stand-in Photography for the Local Stack (art-directed, not just downloaded)

> **Status: NOT NEEDED (owner decision, 2026-10-07).** The owner will upload real photos through
> the admin later, so this session is not part of the plan. Kept only in case stand-ins are wanted
> again. (The first attempt stopped at preflight: no Pexels API key.)
>
> Open a **new** chat session in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the launcher from
> [00-INDEX.md](00-INDEX.md).
>
> **Owner, before you start (2 minutes):** create a free API key at https://www.pexels.com/api/
> and add this line to `C:\Users\mansuri.268\Desktop\frontend_clearwood\.env.local`:
> `PEXELS_API_KEY=<your key>`. Never paste the key into a chat.
>
> **Running this prompt means the owner approves stand-in photos on the LOCAL stack only.** They
> never reach production, are never committed to git, and every one is logged with its licence.

You are the storefront's lead engineer **and its art director**. A premium catalogue looks
premium because its photographs look like **one shoot**: the same light, the same backgrounds,
the same framing. A random collage of good stock photos still looks cheap. Your job is coherence,
not quantity.

## Why this session exists

The seed's product images are flat colour blocks with captions
(`clearwood-backend-repo/backend/prisma/seed/media-assets.ts`). Nobody can judge whether cards,
tiles, banners and the footer look premium while they show coloured squares, and Prompts 05–07
need honest visual reviews. This session gives the local catalogue real furniture photography
**through the normal admin pipeline** (upload → renditions → public API). The storefront then
renders it exactly as it will render the owner's real photos, with no code change.

## 0. Read first (binding)

1. `docs/prompts/00-RULES.md`: especially §1 (driving the local admin is allowed to prove admin →
   storefront), §3.6 (reference imagery is never used), §9 (runbook) and §10 (tooling, the image
   budget, credentials).
2. `docs/design/MEDIA_BRIEF.md` (slots, art direction, the stand-in plan),
   `docs/design/DESIGN_LANGUAGE.md` §3 (ratio per slot, focal point, placeholders) and §6.3 (hero
   scrim and text placement), `docs/design/ADMIN_CONTROL_MAP.md` (which admin API writes each
   field), and `docs/DECISIONS.md` D1, D2 and D18.
3. How Prompt 03 drove the local admin API for its proof: `.artifacts/b16.mjs` (login, CSRF,
   endpoints). Reuse the approach.
4. The Pexels API documentation, read live with `fetch_webpage`:
   https://www.pexels.com/api/documentation/ (the search endpoint, the `Authorization` header,
   response fields such as `avg_color` and `alt`, rate limits, attribution guidelines). Verify
   everything you rely on.

## 1. Hard rules

1. **Local only.** Every API call goes to `127.0.0.1:7181`; the tool refuses any other origin
   (with a test).
2. **Licence.** Pexels only, through its **official API** (never scrape the website). The Pexels
   License allows free use and modification with no attribution required; it forbids selling
   unaltered copies and implying endorsement. Unsplash is not used (it answered 401 from this
   machine in Prompt 01). Log every image in `docs/design/IMAGE_LICENSES.md`.
3. **Content.** No identifiable people, hands or faces; no visible logos, text or watermarks; no
   recognisable designer pieces passed off as ClearWood products; no pets.
4. **Nothing binary in git.** Downloads and prepared files live in `.artifacts/stand-in/`
   (git-ignored). **Never hotlink**: images are uploaded into the local media library, so the
   storefront gets renditions, dominant colours and LQIPs from the backend as usual.
5. **Credentials.** The Pexels key is read from `.env.local`; the local admin login is captured
   from `.\local-stack\stack.ps1 print-login` into process environment variables **in the same
   command, without printing it**. Neither is ever printed, logged, written to a file, or quoted in
   the report.
6. **Image budget.** At most 10 image views in the session, and at most 2 per message. Select by
   metadata and measurements; use contact sheets only to confirm.
7. **Idempotent and reversible.** Applying twice changes nothing; removal restores the seed state
   exactly.
8. **Normalise, never stylise.** Small, uniform corrections to make the set coherent are allowed;
   filters, vignettes, heavy grading and AI edits are not.

## 2. The house style (what "one shoot" means here)

| Slot | The look | Selection signals |
| --- | --- | --- |
| **PRIMARY** (card) | one piece of furniture, **whole and uncropped**, on a calm, light, warm-neutral background (a plain wall and floor, or seamless); three-quarter front view where possible; the piece fills about 75–85% of the frame width, centred | queries add "minimal", "plain background", "studio" to the furniture type; `avg_color` light (lightness ≥ 0.70) and low saturation; square or landscape originals |
| **HOVER** (card) | the same **type** of furniture, styled in a warm, lived-in room with natural light and wood, linen or stone textures | queries add "living room" or "interior", "wood", "natural light"; `avg_color` warm (hue about 20–45°) |
| **Category and collection banners** | a wide, calm interior with **generous empty space where the text will sit** (left side on desktop, bottom on mobile; `DESIGN_LANGUAGE.md` §6.3) | measured text-safe area (§4 step 3) |
| **Tiles** (category, collection) | one clear subject, portrait-friendly, the same light as PRIMARY | 4:5 crop keeps the subject whole |
| **Stores** | furniture showroom interiors, no people | 3:2 |
| **Wood-finish swatches** | a flat, evenly lit close-up of the wood grain named by the value | even luminance, no shadows or edges |

## 3. The tool: `tools/local-stand-in/`

* Committed Node 24 ESM. Add `sharp` as an exact-pinned devDependency, at the same version the
  backend uses. It is dev tooling, not storefront code.
* **Gates**: exclude exactly `tools/local-stand-in/**` from G-C, because it must call the local
  admin API. Every other gate still applies (G-G especially). Add a test proving that a file
  anywhere else that references `/admin` still fails G-C.
* **npm scripts**:

  | Script | Does |
  | --- | --- |
  | `stand-in:plan` | dry run: every slot to fill and its queries, derived from live local data |
  | `stand-in:fetch` | searches, scores, picks, downloads and prepares into `.artifacts/stand-in/` (search responses cached; within the rate limit) |
  | `stand-in:review` | builds the review sheets (§4 step 4) |
  | `stand-in:apply` | uploads to a media folder named `stand-in`, sets alt text and focal points, attaches; idempotent; re-run it after any re-seed |
  | `stand-in:status` | coverage and coherence table |
  | `stand-in:remove` | detaches every stand-in and restores the original media IDs and roles |

* **State**: `.artifacts/stand-in/state.json` records, per slot, the original media IDs and roles
  before apply, the Pexels photo ID, the prepared file, its measurements and the uploaded media ID.
* **Data-driven planning.** Slots come from the local public API. Queries derive from entity names
  at runtime (for example the category name plus the house-style terms), **never** from a
  hardcoded list of slugs.

## 4. Steps

1. **Preflight.**
   * The local API reports `ready`.
   * `PEXELS_API_KEY` exists (check that it exists; never print it).
   * The Pexels API answers.
   * The local admin login works.
   * If Pexels is blocked, report `BLOCKED` with the evidence and stop.
2. **Plan** (`stand-in:plan`): print the slot table (§5) with counts, and check it.
3. **Fetch, score, prepare** (`stand-in:fetch`). For every slot, score the candidates and keep the
   best; record each score in `state.json`.
   * **Hard rejects**: `alt` mentions people (person, people, man, woman, child, hand) or logos or
     text; the image is too small after cropping; it is a near-duplicate of an image already chosen
     (**dHash**: 64-bit difference hash via sharp, Hamming distance < 10).
   * **Score**: fit to the §2 signals (lightness, saturation, warmth from `avg_color` and from
     `sharp().stats()` on the downloaded file).
   * **Banners: measure the text-safe area.** Compute the luminance standard deviation of the
     left 45% (desktop) or the bottom 40% (mobile) and prefer the calmest candidate. Record the
     value, and reject any above the threshold you calibrate on the first 10 candidates.
   * **Normalise each group**: bring mean luminance into one band per group (PRIMARY 0.72–0.82;
     HOVER, banners and stores 0.45–0.65) with small `modulate({ brightness })` steps, cap
     saturation, and never exceed ±12% brightness. Beyond that, pick another photo.
   * **Prepare**: crop to the slot ratio (§5) with the subject centred (`attention` for PRIMARY,
     focal-aware manual centring for banners), at the listed minimum size, sRGB, progressive JPEG
     q85, metadata stripped.
4. **Review as the shopper will see it** (`stand-in:review`), within the image budget:
   * **Sheet 1**: all PRIMARY images laid out as a **real 4-column listing at card size** (322 px
     frames, 14 px radius, oat panel). Judge the grid **as one picture**: consistent light,
     backgrounds and scale. Replace outliers, then regenerate the sheet once.
   * **Sheet 2**: the HOVER images, laid out the same way.
   * **Sheet 3**: the banners, desktop and mobile, with the text-safe zone drawn as an outline.
   * **Sheet 4**: tiles, stores and swatches.

   Write notes to `.artifacts/stand-in/NOTES.md` right after each view, and never reopen an image.
5. **Apply** (`stand-in:apply`). Run it **twice** and prove the second run changes nothing.
   * **Alt text** is what the owner would write: the product name for products, the category or
     collection name for tiles and banners. Never use Pexels' `alt`, which describes a different
     piece.
   * **Focal point**: set it where the admin API supports it (centre of the subject; the text-free
     side for banners).
6. **Verify.**
   * `npm run probe:local`: the image fields that were `null` are now filled.
   * `stand-in:status`: 100% of planned slots, plus the coherence metrics.
   * `npm run verify` and the real-stack e2e: both green.
   * One contact sheet of `/` and `/_cw/proof` at 1440 and 390 wide.
7. **Licence log** `docs/design/IMAGE_LICENSES.md`: one row per image with slot, entity name,
   Pexels photo URL, photographer and profile URL, licence ("Pexels License"), download date,
   prepared size and the normalisation applied. Add a header stating that the images are
   local-only stand-ins.
8. **Reversibility**: prove `stand-in:remove` restores one product and one category exactly, then
   apply again.
9. **Commit**: the tool, the gate change with its test, the licence log, and `PROGRESS.md` and
   `DECISIONS.md` entries (house style, thresholds, what the admin API does with the old primary).
   Nothing from `.artifacts/`.

## 5. Slots (ratios from `DESIGN_LANGUAGE.md` §3.1)

| Slot | Entities | Prepared as | Written through the local admin API |
| --- | --- | --- | --- |
| Product PRIMARY | every product in the demo catalogue | 1:1, ≥ 1600×1600 | product media, role PRIMARY. Record what happens to the seed's synthetic primary |
| Product HOVER | the same products | 1:1, ≥ 1600, a different photo | product media, role HOVER, generic scope (no variant, no colour) |
| Root category tile | the tree's roots | 4:5, ≥ 1200×1500 | category `iconMediaId` (there is no admin UI field) |
| Root category banner | the tree's roots | 24:7, ≥ 2880×840, plus a 4:5 mobile version, ≥ 1200×1500 | `bannerMediaId`, `mobileBannerMediaId` |
| Child category tiles | the children of the **3 roots with the most products** | 4:5, ≥ 1200×1500 | child `iconMediaId`. The other children stay typographic **on purpose**, so both states get reviewed |
| Collections | every active collection | image 4:5; banner 24:7; mobile banner 4:5 | the collection's image and banner fields |
| Banners | the existing HOME_HERO slides, one FOOTER banner, one CATEGORY_TOP banner | hero 16:9 ≥ 2560×1440 plus mobile 4:5; footer 3:2 ≥ 1800×1200; category top 24:7 | the banner's `mediaId` and `mobileMediaId` |
| Stores | every store | 2 photos each, 3:2, ≥ 1800×1200 | the store's photo IDs |
| Wood-finish swatches | the values of SWATCH_IMAGE attributes | 1:1, ≥ 800 | the attribute value's `swatchMediaId` |
| Testimonial avatars | none | **not filled**: they would be people | none |

## 6. Definition of done

* Every planned slot is filled, or skipped with a stated reason.
* The set is coherent: luminance spread per group inside its band, no near-duplicates (minimum
  dHash distance ≥ 10), and every banner below the text-safe threshold.
* No image is in git. The licence log is complete. The tool refuses non-local origins (tested).
* `verify` and the real-stack e2e are green, and `probe:local` shows the fields filled.
* In the review sheets, the listing reads as **one** premium furniture shoot, and `/` and
  `/_cw/proof` read as a real store.

## 7. Final message: the REPORT

```
REPORT — Prompt 04 (stand-in photography)
A. Access: Pexels API (OK / BLOCKED + evidence); requests used vs the rate limit
B. Slots: slot → planned → filled → skipped (why)
C. Coherence: luminance band and spread per group; min dHash distance; banner text-safe values vs threshold; photos replaced after review (count, why)
D. Files: the tool, the gate change and its test, IMAGE_LICENSES.md rows
E. Idempotency (second apply = no change) and removal proof
F. Checks: probe:local, stand-in:status, verify, real e2e (with counts)
G. Visual review: sheets viewed (≤ 10), issues found → fixed
H. Volume: MB downloaded, media items added
I. Deviations and risks
J. Handoff (RULES §14)
```
