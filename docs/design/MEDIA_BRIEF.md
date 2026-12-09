# MEDIA_BRIEF — photography and imagery for ClearWood

> For the owner and the photographer. It says, for every image the storefront can show: the shape
> it must be, the smallest size that is accepted, how to frame it, what to write in the alt text,
> and **exactly where in the admin it is uploaded**.
>
> Two hard backend facts shape everything below:
> 1. the admin **refuses** a product gallery image whose shortest side is under **1024 px**
>    (422 `IMAGE_TOO_SMALL`, `MIN_PRODUCT_IMAGE_DIMENSION`), and never upscales;
> 2. the product **card** carries only the **SMALL (320 px)** and **MEDIUM (640 px)** renditions
>    (`CARD_RENDITION_LABELS`), so a card image is at most 640 px wide.
>
> The storefront's card frame is **1 : 1** (DECISIONS D1). Supplying **square PRIMARY images** is
> therefore not a preference — it is what makes the 640 px rendition fill the frame instead of
> letter-boxing to ~426 px of usable height.
>
> **14C (2026-12-09)**: the shapes below were updated for the design pass (the gallery's own
> proportions, the drawing's size, wide tiles, the hero's control corner, the listing banner, the
> espresso band). The same list in plain words, in the order to shoot it, is `SHOT_LIST.md`.

---

## 1. Technical baseline for every upload

| | Value |
| --- | --- |
| Format | JPEG (quality ≥ 85) or PNG for cut-outs with transparency. The backend re-encodes to WebP (and AVIF when enabled); do not pre-optimise |
| Colour | sRGB, embedded profile |
| Maximum dimension | **4000 px** (`MAX_IMAGE_DIMENSION`) — anything larger is rejected |
| Minimum for product gallery images | **1024 px** on the shortest side (enforced). **Recommended ≥ 2000 px** |
| Never | watermarks, logos of other brands, borders, drop shadows baked in, text baked in, heavy filters, HEIC |
| Naming | `{product-slug}-{role}-{n}.jpg`, e.g. `kabir-3-seater-sofa-primary-1.jpg` |
| Focal point | set it in the admin media editor for every crop-sensitive image. It is honoured for every `fit: inside` rendition. **It is ignored for `SQUARE 800×800`**, which is cropped by saliency (`image.processor.ts:207`, `position: 'attention'`) — another reason to shoot PRIMARY square |

**Art direction, everywhere**: warm natural light, a single soft key with gentle fill, no hard
shadows. Backgrounds in the ClearWood range — ivory `#FAF7F2`, cream `#F2ECE3`, oat `#EBE3D9` —
or a real, calm room. Wood grain readable. No props that date the photograph (no seasonal decor,
no visible screens, no third-party logos). Styling: one or two natural objects at most.

---

## 2. Product imagery

The card frame is 1 : 1. Since 14C the product page's gallery takes **each piece's own proportions** (its first photo's, held between 4 : 5 and 3 : 2): shoot every photo of one piece at one ratio, upright pieces (shelves, wardrobes, lamps) upright, wide ones (sofas, beds) wide.

| Role | Ratio | Minimum | Recommended | Framing | Required? |
| --- | --- | --- | --- | --- | --- |
| **PRIMARY** | **1 : 1 (square)** | 1024 × 1024 | **2400 × 2400** | The whole piece, straight-on or a shallow 3/4, centred, **≥ 10 % clear margin** on all four sides. Cut-out on a flat ivory/cream sweep, or a clean studio set with an even backdrop | **Yes, every product** |
| **HOVER** | 1 : 1 | 1024 × 1024 | 2400 × 2400 | The *same piece* from a second angle, or in a room. Same scale and horizon as PRIMARY so the crossfade does not jump | Strongly recommended (renders after **BC-2**) |
| **GALLERY** | the piece's own: 3 : 2 or 4 : 3 for wide pieces, 4 : 5 or 3 : 4 for upright ones (one ratio per piece) | 1365 px on the long edge | 3200 px on the long edge | 3–6 per product: front, 3/4, back, a detail of the joint or stitching, the underside/legs, and one at human scale | 3 minimum |
| **LIFESTYLE** | 4 : 3 landscape (plus one 4 : 5 portrait for mobile) | 1365 × 1024 | 3200 × 2400 | The piece in a real Indian room, natural daylight. Shows scale and proportion | 1 per hero product |
| **DIMENSION_SHEET** | 4 : 3 | 1365 × 1024 | 2400 × 1800 | A clean line drawing on white: width, depth, height, seat height, arm height, in **mm**. Text ≥ 24 px at 2400 px wide. Since 14C it is shown **at most 384 px wide** beside the measurements and opens full size on a tap, so it must be readable at 384 px wide | 1 per product |
| **THREE_SIXTY** | 1 : 1 | 1024 × 1024 | — | Rendered as a still image (there is no 360 viewer) — treat it as an extra GALLERY frame | Optional |
| **VIDEO** | 16 : 9 | — | 1920 × 1080 | A short clip. It plays with native controls and **has no poster frame**, so its first frame must be presentable | Optional |

**Where it is uploaded**
`admin_clearwood` → **Catalog › Products** → open the product → **Media** tab (gallery editor).
Per image you set: the **role** (Primary / Hover / Gallery / Lifestyle / Dimension sheet / 360 /
Video), the **order**, the **alt text**, the **device target**, and optionally the **variant or
colour** it belongs to. Making an image Primary demotes the previous Primary to Gallery.
Variant- or colour-scoped images are shown only when that option is selected; a generic image is
shown otherwise. **Cards use only the generic PRIMARY (and, after BC-2, the generic HOVER)** —
a variant-scoped HOVER is never used on a card.

**Alt text for products** — describe what the *photograph* shows, not the product name (the name is
already beside it): "Three-seater fabric sofa in oat linen with tapered teak legs, seen from the
front." Detail shots: "Close-up of the mortise-and-tenon joint on the sofa arm." Dimension sheets:
"Line drawing with width 2130 mm, depth 890 mm, height 810 mm and seat height 450 mm."
Never repeat the visible product name verbatim, never write "image of", never leave it empty for a
product image.

---

## 3. Content, category and marketing imagery

| Slot | Ratio | Minimum | Recommended | Framing / safe area | Where it is uploaded |
| --- | --- | --- | --- | --- | --- |
| **Hero slide — desktop** | **16 : 9** | 1920 × 1080 | **3200 × 1800** | Keep the **left 46 %** free of detail: the headline and CTAs sit there behind a scrim. Since 14C the slider's controls sit in a small pill at the **bottom-right corner** from 768: keep that corner calm too. Horizon low, one hero piece | Content › Pages → the HOME page → `Hero slider` block → *Image* |
| **Hero slide — mobile** | **4 : 5** | 1080 × 1350 | 1600 × 2000 | The same scene recomposed vertically; keep the **bottom 40 %** clear for text | same block → *Mobile image* |
| **Category / collection banner** | **24 : 7** (very wide) | 2000 × 583 | 2880 × 840 | A room or material texture. Nothing important in the outer 12 % (it is cropped at narrow widths). Since 14C it is shown **above** the header panel (at most 288 px tall on desktop, 200 px on phones) and the category name is no longer laid over it, so the whole picture can be busy | Content › Banners (`CATEGORY_TOP`) — **after BC-3**. The category's *own* banner has **no admin field yet** |
| **Category / room tile** | **4 : 5** portrait | 800 × 1000 | 1600 × 2000 | One representative piece, centred, generous margin, plain ivory or a corner of a room. Since 14C a tile that spans a row is cropped from the centre to 4 : 3 (from 480 px wide) or 21 : 9 (from 768 px), so keep the piece in the middle third | Content › Pages → `Category circles` block *(the category's own icon has no admin field yet)* |
| **Collection banner** | 24 : 7 | 2000 × 583 | 2880 × 840 | As the category banner | Catalog › Collections — **no media field exists today** |
| **`Image with text` story image** | **3 : 2** | 1200 × 800 | 2400 × 1600 | Workshop, hands, material, a maker at work. This is where "made in our own workshop" is proved. Give the block the CSS class `band-dark` and it sits on the espresso band (HOME_CMS_RECIPE §1.5): a warm, well-lit photograph reads best there | Content › Pages → `Image with text` block → *Image* |
| **`Split banner` panel** | 3 : 2 | 1200 × 800 | 2400 × 1600 | Two panels that read as a pair: same light, same distance | Content › Pages → `Split banner` block |
| **`Full-width banner`** | 24 : 7 desktop, 4 : 5 mobile | 2000 × 583 / 1080 × 1350 | 2880 × 840 / 1600 × 2000 | Headline overlaid; keep the left third calm | Content › Pages → `Full-width banner` (it has both *Image* and *Mobile image*) |
| **USP / trust icon** | **1 : 1** | 160 × 160 | 400 × 400 | A simple line mark on a transparent or ivory background, 1.5 px stroke to match lucide. Not a photograph | Content › Pages → `USP strip` / `Trust badges` block → per item |
| **Testimonial avatar** | **1 : 1** | 200 × 200 | 600 × 600 | Head and shoulders, eyes on the upper third, natural light | Content › Testimonials → the testimonial dialog → *Avatar* |
| **Store photo** | **3 : 2** | 1200 × 800 | 2400 × 1600 | The shopfront or the workshop floor, daylight, no people's faces without consent | Content › Stores → the store dialog → *Photo IDs* (a raw media-ID field today) — renders **after BC-3** |
| **Footer image panel** | 3 : 2 | 1200 × 800 | 2400 × 1600 | A quiet workshop or material shot; it sits above the footer columns | Content › Banners (`FOOTER`) — renders **after BC-3** |
| **`Instagram grid` item** | 1 : 1 | 800 × 800 | 1200 × 1200 | Curated, uploaded — it is **not** fetched live from Instagram. A tile that spans a row (one, two or three items) is cropped from the centre to 4 : 3 or 21 : 9 | Content › Pages → `Instagram grid` block |
| **Video poster** | 16 : 9 | 1280 × 720 | 1920 × 1080 | The frame the click-to-play facade shows | Content › Pages → `Video` block → *Poster image* |
| **Default sharing (OG) image** | 1.91 : 1 | 1200 × 630 | 1200 × 630 | Wordmark + one hero piece; readable at 300 px wide | Content › Site settings → **Default sharing image** (settable today; renders **after BC-3**) |
| **Per-page OG image** | 1.91 : 1 | 1200 × 630 | 1200 × 630 | as above | Content › Pages → page settings → *Social image* |
| **Navigation icon** | 1 : 1 | 96 × 96 | 256 × 256 | A tiny category mark | Content › Navigation → the menu-item dialog → *Icon* (settable today; renders **after BC-3**) |
| **FAQ / help-article image** | 3 : 2 | 1200 × 800 | 2400 × 1600 | Explanatory, not decorative | Content › FAQs / Content › Help centre |

**Alt text for content images**: describe the scene and its purpose — "A carpenter planing a teak
tabletop in the ClearWood workshop." Purely decorative images (a texture behind a heading) get an
**empty** alt so screen readers skip them; the admin's alt field left blank produces exactly that,
so leave it blank deliberately, not by accident.

---

## 4. Brand assets the owner must supply (none exist today)

| Asset | Format | Size | Note |
| --- | --- | --- | --- |
| Wordmark / logo | **SVG**, single colour, plus a light-on-dark variant | — | Until it arrives the storefront ships a provisional typographic wordmark — "ClearWood" in Fraunces with "FURNITURES" beneath — which is one component and the single swap point. **There is no logo setting in the backend**, so it is a code asset |
| Favicon | SVG + 32 × 32 ICO | — | |
| App icons | PNG | 180 × 180, 192 × 192, 512 × 512 | |
| Default OG image | JPEG/PNG | 1200 × 630 | Uploaded to Content › Site settings → Default sharing image |

---

## 5. Shooting checklist for a launch range

For roughly 24 hero products, per product: **1 PRIMARY (square)** + **1 HOVER (square)** +
**3 GALLERY (4:3)** + **1 DIMENSION_SHEET** ≈ 6 files, ≈ 144 files.
Plus: 8–12 LIFESTYLE room shots (each reused across the hero, story blocks and category tiles),
3 hero pairs (desktop 16:9 + mobile 4:5), 14 category tiles (4:5), 1 footer panel, 3 store photos,
8 testimonial avatars, 1 OG image.

Two set-ups cover almost all of it:

1. **Cut-out / studio sweep** — an ivory or oat seamless, one soft key at 45°, a bounce card
   opposite, camera at seat height for seating and at one-third height for case goods. Shoot
   **square** (or crop square in camera) for PRIMARY, and **4:3 landscape** for GALLERY.
2. **Room set** — daylight, warm neutral walls, plain floor. Shoot 4:3 landscape for LIFESTYLE and
   a 4:5 portrait of the same scene for mobile heroes and category tiles.

---

## 6. Stand-in imagery plan (local visual review only)

**Purpose**: the demo seed composes *synthetic* images — flat colour blocks with captions rendered
by sharp at 1200 × 900 (and 800 × 1000 for the mobile LIFESTYLE)
(`backend/prisma/seed/media-assets.ts`). They exercise the pipeline correctly but look nothing like
photography, so a visual review of the storefront on the local stack cannot judge composition,
scrim legibility, card density or hierarchy.

**Rules (binding)**

* The owner's own photographs come first. Stand-ins are used **only if the owner explicitly
  approves**, and only on the **local** stack.
* Uploaded **through the local admin** (Media, then attached in the product/CMS editors) — never
  committed to any repository, never hotlinked, never used in production, never copied into
  `public/`.
* Every image used is recorded in `docs/design/IMAGE_LICENSES.md` with **source URL · author ·
  licence · the slot it filled · the date**.
* **Reference-site imagery is never usable** — Globus, West Elm, Castlery and Goodee images are
  copyrighted. Nothing from `.research/` is ever uploaded anywhere.
* The download and upload happen in a **build prompt** (05 or 07), not in this session. Nothing was
  downloaded here.

**How many, and for which slots**

| Slot | Count | Note |
| --- | ---: | --- |
| Product PRIMARY (square) | **24** | one per demo product shown in grids and rails |
| Product HOVER (square) | 24 | proves the BC-2 crossfade |
| Product GALLERY (4:3) | 48 | 2 per product, enough to test the gallery and lightbox |
| Product DIMENSION_SHEET | 2 | enough to prove the accordion |
| Hero slides | **3 desktop (16:9) + 3 mobile (4:5)** | proves the scrim rule at both ratios |
| Category tiles (4:5) | 14 | one per root category |
| Collection banners (24:7) | 5 | one per seeded collection |
| Story images (3:2) | 4 | `IMAGE_WITH_TEXT`, `BANNER_SPLIT` |
| Footer panel (3:2) | 1 | |
| Store photos (3:2) | 3 | |
| Testimonial avatars (1:1) | 8 | |
| **Total** | **≈ 139** | |

**Source availability, checked from this machine on 2026-09-29**

| Library | Licence | Reachable here? | Evidence |
| --- | --- | --- | --- |
| **Pexels** | Pexels License (free, commercial use, no attribution required — attribution recorded anyway) | **OK** | `GET https://www.pexels.com/license/` → **200**, 81,633 bytes; `GET https://www.pexels.com/search/furniture/` → **200**, 775,208 bytes (browser user-agent) |
| **Unsplash** | Unsplash License | **BLOCKED** | `GET https://unsplash.com/license` → **401 Unauthorized**, and `https://unsplash.com/s/photos/furniture` → **401**, with *and* without a browser user-agent. The CDN `https://images.unsplash.com/` answers 200, so the block is Unsplash's own edge protection, not the corporate proxy (no Zscaler interstitial was returned) |

**Recommendation**: use **Pexels only**. If Unsplash is needed later, it must be fetched from a
network where `unsplash.com` responds, and the licence page archived alongside the manifest.

**Art direction for choosing stand-ins**: warm natural light; cream, oat or plain white backdrops;
**solid wood visible**; no visible third-party logos or brand marks; no recognisable faces in
product shots; nothing seasonal; one piece per frame for PRIMARY, a whole room for LIFESTYLE.
Crop to the exact ratio before upload so the frame is honest about what the real brief requires.

---

## 7. Quick reference — slot → admin location

| Slot | Admin route | Field |
| --- | --- | --- |
| Product PRIMARY / HOVER / GALLERY / LIFESTYLE / DIMENSION_SHEET / 360 / VIDEO | `/catalog/products` → product → **Media** | role, order, alt text, device, variant/colour |
| Hero slides | `/content/pages` → HOME → `Hero slider` | *Image*, *Mobile image*, alt, headline, sub, CTA, text colour |
| Story / banner blocks | `/content/pages` → the block | *Image* (and *Mobile image* on `Full-width banner`) |
| USP / trust items | `/content/pages` → `USP strip` / `Trust badges` | per-item icon |
| Instagram grid | `/content/pages` → `Instagram grid` | per-item image + link |
| Video poster | `/content/pages` → `Video` | *Poster image* |
| Banner placements (`HOME_HERO`, `HOME_STRIP`, `CATEGORY_TOP`, `PDP_SIDEBAR`, `CART_PROMO`, `CHECKOUT`, `ANNOUNCEMENT_BAR`, `POPUP`, `FOOTER`) | `/content/banners` | *Image*, *Mobile image* |
| Testimonial avatar | `/content/testimonials` | *Avatar* |
| Store photos | `/content/stores` | *Photo IDs* |
| Navigation icon | `/content/navigation` → menu item | *Icon* |
| Page social image | `/content/pages` → page settings | *Social image* |
| Default sharing image | `/content/site-settings` | *Default sharing image* |
| FAQ / help images | `/content/faqs`, `/content/help-centre` | *Image* |
| **Category icon / banner / mobile banner** | — | **No field exists.** The backend admin API accepts them; the admin UI does not expose them. Raise it with the admin owner |
| **Collection image / banner / mobile banner** | — | **No field exists.** Same |
| **Wood-finish swatch image** (`SWATCH_IMAGE` attribute values) | — | **No field exists.** Attribute values can set `colorHex` only (`attribute-editor.tsx:466-468`) |
