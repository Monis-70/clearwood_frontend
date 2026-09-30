# PROMPT 04 — Stand-in Photography for the Local Stack

> **Status: FINAL. Run this next** (a focused session). Open a **new** chat session in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood` and paste the launcher from
> [00-INDEX.md](00-INDEX.md).
>
> **Owner, before you start (2 minutes):** create a free API key at https://www.pexels.com/api/
> and add this line to `C:\Users\mansuri.268\Desktop\frontend_clearwood\.env.local`:
> `PEXELS_API_KEY=<your key>`. Never paste the key into a chat.
>
> **Running this prompt means the owner approves stand-in photos on the LOCAL stack only.** They
> never reach production, are never committed to git, and every one is logged with its licence.

You are the storefront's lead engineer, acting as a careful art director.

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
   `docs/design/DESIGN_LANGUAGE.md` §3 (ratio per slot, placeholders),
   `docs/design/ADMIN_CONTROL_MAP.md` (which admin API writes each field), and `docs/DECISIONS.md`
   D1 and D18.
3. How Prompt 03 drove the local admin API for its proof: `.artifacts/b16.mjs` (login, CSRF,
   endpoints). Reuse the approach.
4. The Pexels API documentation, read live with `fetch_webpage`:
   https://www.pexels.com/api/documentation/ (the search endpoint, the `Authorization` header,
   response fields, rate limits, attribution guidelines). Verify everything you rely on.

## 1. Hard rules

1. **Local only.** Every API call goes to `127.0.0.1:7181`; the tool refuses any other origin
   (with a test).
2. **Licence.** Pexels only, through its **official API** (never scrape the website). The Pexels
   License allows free use and modification with no attribution required; it forbids selling
   unaltered copies and implying endorsement. Unsplash is not used (it answered 401 from this
   machine in Prompt 01). Log every image in `docs/design/IMAGE_LICENSES.md`.
3. **Content.** No identifiable people, hands or faces; no visible logos, text or watermarks; no
   recognisable designer pieces passed off as ClearWood products. Warm natural light, cream and oat
   backdrops, solid wood wherever possible (MEDIA_BRIEF art direction).
4. **Nothing binary in git.** Downloads and prepared files live in `.artifacts/stand-in/`
   (git-ignored). **Never hotlink**: images are uploaded into the local media library, so the
   storefront gets renditions, dominant colours and LQIPs from the backend as usual.
5. **Credentials.** The Pexels key is read from `.env.local`; the local admin login is captured
   from `.\local-stack\stack.ps1 print-login` into process environment variables **in the same
   command, without printing it**. Neither is ever printed, logged, written to a file, or quoted in
   the report. (Prompt 03 once echoed the admin password into terminal output; don't repeat that.)
6. **Image budget.** At most 10 image views in the session, and at most 2 per message. Choose photos
   by metadata (Pexels `alt`, dimensions, `avg_color`); use contact sheets only to confirm.
7. **Idempotent and reversible.** Applying twice changes nothing; removal restores the seed state
   exactly.

## 2. The tool: `tools/local-stand-in/`

* Committed Node 24 ESM. Add `sharp` as an exact-pinned devDependency, at the same version the
  backend uses. It is dev tooling, not storefront code.
* **Gates**: exclude exactly `tools/local-stand-in/**` from G-C, because it must call the local
  admin API. Every other gate still applies (G-G especially). Add a test proving that a file
  anywhere else that references `/admin` still fails G-C.
* **npm scripts**:

  | Script | Does |
  | --- | --- |
  | `stand-in:plan` | dry run: every slot to fill and its search query, derived from live local data |
  | `stand-in:fetch` | searches, picks, downloads and prepares into `.artifacts/stand-in/` (search responses cached, within the rate limit) |
  | `stand-in:apply` | uploads to a media folder named `stand-in` and attaches; idempotent; re-run it after any re-seed |
  | `stand-in:status` | coverage table: slot → planned → filled |
  | `stand-in:remove` | detaches every stand-in and restores the original media IDs and roles |

* **State**: `.artifacts/stand-in/state.json` records, per slot, the original media IDs and roles
  before apply, the Pexels photo ID, the prepared file and the uploaded media ID.
* **Data-driven planning.** Slots come from the local public API. Search queries derive from
  entity names at runtime (for example the category name plus "wooden furniture interior"),
  **never** from a hardcoded list of slugs.

## 3. Slots (ratios from `DESIGN_LANGUAGE.md` §3.1)

| Slot | Entities | Prepared as | Written through the local admin API |
| --- | --- | --- | --- |
| Product PRIMARY | every product in the demo catalogue | 1:1 crop (sharp `attention`), ≥ 1600×1600, sRGB JPEG q85, metadata stripped | product media, role PRIMARY. Record what happens to the seed's synthetic primary |
| Product HOVER | the same products | a **different**, in-room shot of the same furniture type; 1:1, ≥ 1600 | product media, role HOVER, generic scope (no variant, no colour) |
| Root category tile | the tree's roots | 4:5, ≥ 1200×1500 | category `iconMediaId` (there is no admin UI field) |
| Root category banner | the tree's roots | 24:7, ≥ 2880×840, plus a 4:5 mobile version, ≥ 1200×1500 | `bannerMediaId`, `mobileBannerMediaId` |
| Child category tiles | the children of the **3 roots with the most products** | 4:5, ≥ 1200×1500 | child `iconMediaId`. The other children stay typographic **on purpose**, so both states get reviewed |
| Collections | every active collection | image 4:5; banner 24:7; mobile banner 4:5 | the collection's image and banner fields |
| Banners | the existing HOME_HERO slides, one FOOTER banner, one CATEGORY_TOP banner | hero 16:9 ≥ 2560×1440 plus mobile 4:5; footer 3:2 ≥ 1800×1200; category top 24:7 | the banner's `mediaId` and `mobileMediaId` |
| Stores | every store | 2 photos each: showroom interiors without people, 3:2, ≥ 1800×1200 | the store's photo IDs |
| Wood-finish swatches | the values of SWATCH_IMAGE attributes | the value's label plus "wood texture", 1:1, ≥ 800 | the attribute value's `swatchMediaId` |
| Testimonial avatars | none | **not filled**: they would be people | none |

**Selection rules**

* Ask Pexels for the orientation that fits the target. Reject a photo if its `alt` mentions people
  (person, people, man, woman, child, hand) or logos or text, or if it is too small after cropping.
* **Never reuse a photo** across two slots.
* Among suitable candidates, prefer warm tones: pick the `avg_color` closest to the palette
  (ivory, cream, oat, walnut).
* A product's PRIMARY should read as an object on a calm background; its HOVER as the same kind of
  piece in a room.

## 4. Steps

1. **Preflight.**
   * The local API reports `ready`.
   * `PEXELS_API_KEY` exists (check that it exists; never print it).
   * The Pexels API answers.
   * The local admin login works.
   * If Pexels is blocked, report `BLOCKED` with the evidence and stop.
2. `stand-in:plan`: print the slot table with counts, and check it against §3.
3. `stand-in:fetch`, then **one contact sheet per slot type**, viewed within the image budget.
   Write notes to `.artifacts/stand-in/NOTES.md` right after each view. Replace any photo that
   breaks §1.3 or looks off-palette.
4. `stand-in:apply`. Run it **twice** and prove the second run changes nothing.
5. **Verify.**
   * `npm run probe:local`: the image fields that were `null` are now filled.
   * `stand-in:status`: 100% of planned slots.
   * `npm run verify` and the real-stack e2e: both green.
   * One contact sheet of `/` and `/_cw/proof` at 1440 and 390 wide.
6. **Licence log** `docs/design/IMAGE_LICENSES.md`: one row per image with slot, entity name,
   Pexels photo URL, photographer and profile URL, licence ("Pexels License"), download date and
   prepared size. Add a header stating that the images are local-only stand-ins.
7. **Reversibility**: prove `stand-in:remove` restores one product and one category exactly, then
   apply again.
8. Commit: the tool, the gate change with its test, the licence log, and `PROGRESS.md` and
   `DECISIONS.md` entries. Nothing from `.artifacts/`.

## 5. Definition of done

* Every planned slot is filled, or skipped with a stated reason.
* No image is in git. The licence log is complete. The tool refuses non-local origins (tested).
* `verify` and the real-stack e2e are green, and `probe:local` shows the fields filled.
* In the contact sheets, `/` and `/_cw/proof` read as a real furniture store.

## 6. Final message: the REPORT

```
REPORT — Prompt 04 (stand-in photography)
A. Access: Pexels API (OK / BLOCKED + evidence); requests used vs the rate limit
B. Slots: slot → planned → filled → skipped (why)
C. Files: the tool, the gate change and its test, IMAGE_LICENSES.md rows
D. Idempotency (second apply = no change) and removal proof
E. Checks: probe:local, stand-in:status, verify, real e2e (with counts)
F. Visual review: sheets viewed (≤ 10), issues found → fixed
G. Volume: MB downloaded, media items added
H. Deviations and risks
I. Handoff (RULES §14)
```
