# DESIGN_LANGUAGE — ClearWood storefront

> **Normative.** Prompts 04–12 implement this literally. Anything not fixed here is fixed by
> `00-RULES.md` §7–§8; where they disagree, RULES wins.
> Evidence for every visual choice: `docs/design/REFERENCE_ANALYSIS.md` and `.research/NOTES.md`.
> Every data source named here exists in `admin_clearwood/contracts/route-inventory.json` or
> `shared/src/cms/blockRegistry.ts`.

---

## 0. The look in one page (14C, 2026-12-09)

For the owner and for later sessions: what ClearWood looks like and why, before the detail below.

- **A maker's own shop, not a marketplace.** Warm paper (`ivory`), cream bands, oat panels behind
  every photograph, near-black ink, one accent (clay) for everything a shopper can act on, walnut
  for small labels and marks. One deep **espresso band** per page at most, for the workshop's story
  (the admin's `band-dark`). This is direction A; B and C are previews (`DIRECTIONS.md`), and
  switching is one token file (`src/styles/directions/`).
- **Two faces.** Fraunces for display and headings, Inter for everything else; prices and counts
  in tabular figures; body text at most 68 characters a line; nothing under 12 px.
- **One grid.** Every section starts on the header's edge (the 1440 container, its gutter); bands
  run full-bleed, content never does. Section rhythm: rails tighter, editorial sections looser;
  cream and espresso bands never touch.
- **Sets are designed at any count.** Category tiles, promises, badges, quotes, showrooms, social
  tiles, brands, related categories and the account's sections fill their rows at one, two,
  three, four or many (CSS only); a tile is always a frame with its name below, a quiet panel when
  it has no picture.
- **The promise where the shopper decides.** On the product page the workshop, the warranty and
  assembly sit under "Add to cart", each only from its own field; the gallery shows each piece in
  its own proportions; the drawing sits beside the measurements.
- **Calm, honest states.** One listing header band; an order's progress as a timeline; empty,
  zero and error states in plain words with a way on. No invented reviews, urgency, EMI,
  newsletter or "free delivery" (RULES §3, L14).
- **Small, physical motion** (underlines, a button's press, a sheet's ease), and none under
  reduced motion.
- **Photography carries it once it arrives** (`SHOT_LIST.md`); until then every slot has a
  designed state without a photograph.

---

## 1. Tokens

### 1.1 Colour (RULES §7; 14C: one token file per direction, A shipped, plus the espresso band)

> 14C (DECISIONS D100, L11): the hues below live in `src/styles/directions/a.css`; B and C define
> the same properties (`DIRECTIONS.md`). Every value is unchanged; new is the **espresso band**:
> `--cw-espresso #2A211B` with `--cw-on-espresso #F5EFE6` (13.8 : 1), `--cw-on-espresso-muted
> #CDBFAF` (8.8 : 1) and `--cw-focus-on-espresso #E0A27E` (7.2 : 1), at most one band per page,
> on the CMS block the admin marks `band-dark` (D104). `.cw-band-dark` re-points the text, line,
> action and focus slots for everything on it.

```css
:root {
  /* surfaces */
  --cw-ivory:      #FAF7F2;  /* page background — the dominant surface */
  --cw-cream:      #F2ECE3;  /* alternating section bands, footer body */
  --cw-oat:        #EBE3D9;  /* image panels, placeholders, hover wash */
  --cw-sand:       #E3DACE;  /* hairlines only (decorative) */
  --cw-porcelain:  #FFFDF9;  /* inputs, drawers, dialogs, popovers */

  /* ink */
  --cw-ink:        #1E1A16;
  --cw-ink-soft:   #6B6058;
  --cw-input:      #8F847A;  /* control borders (non-text) */

  /* accent */
  --cw-clay:       #B4613A;  /* focus ring, active markers — non-text or large text only */
  --cw-clay-dark:  #8F4A2B;  /* primary CTA fill, inline links */
  --cw-clay-deep:  #7A3F24;  /* CTA hover / pressed */
  --cw-walnut:     #8A5A3B;  /* eyebrows, wood accent */
  --cw-sage:       #7E8C77;  /* natural accent, non-text */

  /* status */
  --cw-success:    #24664A;
  --cw-warning:    #8A5300;
  --cw-danger:     #B23B3B;
  --cw-info:       #1F5A8A;

  /* semantic aliases — components use these, never the raw hues */
  --cw-bg:             var(--cw-ivory);
  --cw-bg-alt:         var(--cw-cream);
  --cw-bg-media:       var(--cw-oat);
  --cw-surface:        var(--cw-porcelain);
  --cw-text:           var(--cw-ink);
  --cw-text-muted:     var(--cw-ink-soft);
  --cw-line:           var(--cw-sand);
  --cw-line-strong:    var(--cw-input);
  --cw-action:         var(--cw-clay-dark);
  --cw-action-hover:   var(--cw-clay-deep);
  --cw-focus:          var(--cw-clay);
  --cw-on-action:      #FFFFFF;
}
```

**Usage rules**

* Exactly **one** accent family (clay) on a page; `--cw-sage` is decorative only and never carries
  meaning. Never place two accent colours side by side.
* `--cw-clay` must not be used for body-size text anywhere (4.17:1). Use `--cw-clay-dark`.
* Section bands alternate `--cw-bg` → `--cw-bg-alt` → `--cw-bg`. Never three tints in a row, and
  never a band narrower than one full section.
* **No gradients** except the LQIP blur-up and the hero scrim (§6.3). **No shadow on content** —
  shadows exist only on overlays (§1.5).

### 1.2 Typography

Two families, self-hosted through `next/font/local` from `@fontsource-variable/*` (RULES D11):

| Role | Family | Weights | Features |
| --- | --- | --- | --- |
| Display | **Fraunces Variable** | 400, 500 | `opsz` auto, `SOFT` 50, `WONK` 0, `letter-spacing: -0.015em` at ≥ 32 px |
| Text / UI | **Inter Variable** | 400, 500, 600 | `cv11`, `ss01`; `font-variant-numeric: tabular-nums` on every price, quantity, count and dimension |

* The **latin-ext** range must be included (or a custom subset) so **₹ U+20B9** renders; a unit
  test asserts the glyph is covered (Prompt 04).
* Only **two** files are preloaded (Inter 400, Fraunces 400). Total font payload ≤ 160 KB.
* `font-display: swap`, with metric-adjusted fallbacks (`size-adjust`) so the swap costs no CLS.

**Type scale** (fluid; `clamp(min, preferred, max)` with the min at 320 px and the max at 1440 px):

| Token | Family | Size | Line height | Tracking | Use |
| --- | --- | --- | --- | --- | --- |
| `--t-display` | Fraunces 400 | `clamp(2.25rem, 1.55rem + 3.5vw, 4rem)` (36 → 64) | 1.05 | −0.02em | hero headline only |
| `--t-h1` | Fraunces 400 | `clamp(1.875rem, 1.48rem + 1.97vw, 2.75rem)` (30 → 44) | 1.1 | −0.015em | one per page |
| `--t-h2` | Fraunces 400 | `clamp(1.5rem, 1.32rem + 0.89vw, 2rem)` (24 → 32) | 1.2 | −0.01em | section headings, CMS block titles |
| `--t-h3` | Fraunces 500 | `clamp(1.25rem, 1.16rem + 0.45vw, 1.5rem)` (20 → 24) | 1.3 | −0.005em | card group titles, PDP sub-heads |
| `--t-h4` | Inter 600 | `clamp(1.125rem, 1.07rem + 0.27vw, 1.25rem)` (18 → 20) | 1.35 | 0 | accordion and panel headings |
| `--t-eyebrow` | Inter 600 | 0.75rem (12) | 1.2 | **+0.14em**, uppercase | above every `h2`; colour `--cw-walnut` |
| `--t-body-lg` | Inter 400 | `clamp(1.0625rem, 1.04rem + 0.11vw, 1.125rem)` (17 → 18) | 1.6 | 0 | lead paragraphs, PDP description |
| `--t-body` | Inter 400 | 1rem (16) | 1.6 | 0 | default |
| `--t-small` | Inter 400 | 0.875rem (14) | 1.5 | 0 | helper text, meta |
| `--t-caption` | Inter 400 | 0.8125rem (13) | 1.45 | 0 | captions, legal — the smallest body size |
| `--t-micro` | Inter 600 | 0.75rem (12) | 1.4 | +0.06em | badges and chips **only**; never a sentence |

* Prose measure **≤ 68ch** (`--cw-prose: 42rem`); CMS `RICH_TEXT` honours its own `maxWidthPx`
  but is clamped to 68ch when the block asks for more.
* Product names use Inter 500 in cards and **Fraunces 400** on the PDP (`--t-h1`), so the title
  reads as editorial exactly once per page.
* Prices are always `tabular-nums`; the ₹ symbol is never abbreviated ("Rs").

### 1.3 Spacing

4 px base. `--s-1 … --s-15`: **2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 160**.

| Rhythm | < 768 | 768–1023 | ≥ 1024 |
| --- | --- | --- | --- |
| Section padding (block) | 56 | 72 | 96 |
| Hero-adjacent section | 64 | 88 | 120 |
| Heading → content | 20 | 24 | 32 |
| Eyebrow → heading | 8 | 8 | 12 |
| Card grid row gap | 32 | 36 | 40 |
| In-card text stack | 4 / 8 | 4 / 8 | 4 / 8 |

> 14C (D108): in a product grid the row gap is each card's bottom padding (the grid has no
> `row-gap`, which would also open between a card's subgrid rows); the space between rows is the
> same.

### 1.4 Radius (RULES §7 tokens; usage decided here)

| Token | Value | Applied to |
| --- | --- | --- |
| `--r-sm` | 8px | inputs, chips' inner elements, swatches, product and editorial **image frames** |
| `--r-md` | 14px | dialogs, drawers, bottom-sheet top corners, in-grid promo tiles |
| `--r-lg` | 22px | large promo / editorial tiles only (`BANNER_SPLIT`, `IMAGE_WITH_TEXT`) |
| `--r-pill` | 999px | buttons, badges, filter chips, swatch *rings* |
| `0` | — | full-bleed media (hero, `BANNER_FULL`, category banner), section bands, tables |

### 1.5 Elevation

Only two shadows exist, and only on elements that float above the page:

```css
--cw-shadow-1: 0 10px 30px rgba(30, 26, 22, 0.08); /* popover, toast, sticky header when condensed */
--cw-shadow-2: 0 18px 48px rgba(30, 26, 22, 0.12); /* dialog, drawer, bottom sheet, mega panel */
```

Cards, sections, banners, forms and tables carry **no shadow**. Separation comes from the oat
image panel, from whitespace, and from a 1 px `--cw-line` hairline.

### 1.6 Iconography

`lucide-react`, **1.5** stroke, sizes 16 / 20 / 24. Icons inherit `currentColor`, are
`aria-hidden="true"` beside a label, and carry an accessible name only when standalone. Icon-only
controls have a 44 × 44 px hit area regardless of the glyph size. No icon is ever the only carrier
of meaning (stock status, badges and swatches always have text).

---

## 2. Layout: grid, containers, breakpoints

### 2.1 Containers

| Token | Width | Use |
| --- | --- | --- |
| `--cw-container-wide` | 1440px | **every section's edge** (14C, D101): the default of `Container` and `Section`, the header's and the footer's |
| `--cw-container` | 1280px | kept as a token; no section uses it since 14C (one grid) |
| `--cw-prose` | 42rem (≈ 68ch) | rich text, policy pages, help articles |
| full-bleed | 100vw | hero, `BANNER_FULL`, section band backgrounds |

Every container is centred and has the gutter padding below. Backgrounds go full-bleed; content
never does.

### 2.2 Gutters and columns per target width (RULES §8)

| Width | Gutter | Grid columns | Product grid | Largest product card |
| --- | ---: | ---: | ---: | ---: |
| 320 | 16 | 4 | 2 (gap 12) | **138 px** |
| 375 | 16 | 4 | 2 (gap 16) | 163 px |
| 390 | 16 | 4 | 2 (gap 16) | 171 px |
| 412 | 16 | 4 | 2 (gap 16) | 182 px |
| 480 | 20 | 4 | 2 (gap 16) | 212 px |
| 768 | 24 | 8 | 3 (gap 20) | 227 px |
| 820 | 24 | 8 | 3 (gap 20) | 244 px |
| 1024 | 32 | 12 | 3 (gap 24) | 304 px |
| 1280 | 40 | 12 | 4 (gap 24) | 282 px |
| 1366 | 40 | 12 | 4 (gap 24) | 303 px |
| 1440 | 40 | 12 | 4 (gap 24) | **322 px** |
| 1920 | 40 | 12 | 4 (gap 24) | 322 px (container caps at 1440) |

**Hard rule (DECISIONS D1): no product card is ever wider than 330 CSS px**, at any width, in any
grid or rail. A horizontal rail therefore always shows **at least 4 whole cards at ≥ 1280**,
3.5 at 1024, 2.4 at 768 and 1.6 at 390 (the partial card is deliberate — it is what tells a touch
user the rail scrolls; Globus category rail, `.research/NOTES.md` §1.2).

Breakpoints used in CSS: **480, 768, 1024, 1280** (mobile-first `min-width`). `container-query`
units are used inside cards and rails so a card behaves the same in a grid and in a rail; every
container-query parent must also set an explicit width (a `container-type: inline-size` child of a
`justify-items: start` grid collapses to zero width).

### 2.3 Page skeleton

```
[skip link]
<header> announcement bar → utility bar (≥1024) → main bar (sticky)
<main id="main">  ← one h1
<footer>
[WhatsApp FAB]  ← fixed, bottom-right, above the mobile sticky buy bar; steps aside on the cart
                 while its summary (with its own "WhatsApp us") is on the page (14C, D107)
```

No horizontal overflow at any width; measured as `scrollWidth - documentElement.clientWidth ≤ 0`.
Any `position: absolute` helper (`.sr-only`) inside an `overflow-x: auto` strip must sit in a
`position: relative` parent, or it widens the page.

---

## 3. Imagery

### 3.1 Ratio per slot (DECISIONS D1)

| Slot | Ratio | Fit | Panel | Renditions used |
| --- | --- | --- | --- | --- |
| Product card (PRIMARY) | **1 : 1** | `cover` | `--cw-bg-media` | SMALL, MEDIUM (+ SQUARE after BC-2b) |
| Product card hover (HOVER) | 1 : 1 | `cover` | same | same (after BC-2) |
| PDP gallery — hero image | **the piece's own** (its first photo's, held 4 : 5 … 3 : 2; 14C) | `contain` | `--cw-bg-media` | LARGE, XLARGE, DESKTOP |
| PDP gallery — secondary | the same as the hero | `contain` | `--cw-bg-media` | MEDIUM, LARGE |
| PDP lightbox | native | `contain` | `--cw-ink` @ 92 % | XLARGE |
| PDP `DIMENSION_SHEET` | native | `contain` | `--cw-surface` | LARGE |
| Hero slide — desktop | **16 : 9**, capped at 640 px tall | `cover` | — | DESKTOP, XLARGE |
| Hero slide — mobile (`mobileMediaId`) | **4 : 5** | `cover` | — | MOBILE, LARGE |
| Category / collection banner | **24 : 7** (1440 × 420), min-height 220 | `cover` | — | DESKTOP, XLARGE |
| Category / room / collection tile | **4 : 5** | `cover` | `--cw-bg-media` | MEDIUM, LARGE |
| Category circle (`CATEGORY_CIRCLES`) | 1 : 1, `border-radius: 999px` | `cover` | `--cw-bg-media` | SMALL, MEDIUM |
| `IMAGE_WITH_TEXT` | **3 : 2** | `cover` | — | LARGE, XLARGE |
| `BANNER_SPLIT` panel | **3 : 2** | `cover` | — | LARGE |
| `BANNER_FULL` | 24 : 7 desktop, 4 : 5 mobile | `cover` | — | DESKTOP / MOBILE |
| `INSTAGRAM_GRID` item | 1 : 1 | `cover` | — | SMALL, MEDIUM |
| USP / trust icon | 1 : 1, 40 px | `contain` | none | THUMB |
| Testimonial avatar | 1 : 1, 48 px, circle | `cover` | `--cw-bg-media` | THUMB, SMALL |
| Store photo | 3 : 2 | `cover` | `--cw-bg-media` | MEDIUM, LARGE |
| Footer image panel (`FOOTER` banner) | 3 : 2 | `cover` | — | MEDIUM, LARGE |
| Video poster (`VIDEO_EMBED`) | 16 : 9 | `cover` | `--cw-ink` | LARGE |

**Why 1 : 1 for cards** — all three reachable references converged on it (Castlery 264², Goodee
436², Globus 256²/176²); it is the only frame in which a 2.1 m sofa and a 2.2 m wardrobe read as
members of one grid; and it is the one ratio for which the backend already has a dedicated
`SQUARE 800×800` rendition. Full reasoning and the payload trade-off: `docs/DECISIONS.md` D1.

### 3.2 Focal point, fit and placeholders

* `object-position` is set from the API `focalPoint` (basis points → `%`). This works for every
  `fit: inside` rendition. **`SQUARE` is pre-cropped by sharp's saliency detector**
  (`backend/src/modules/media/image.processor.ts:207`, `position: 'attention'`) and therefore
  **ignores the admin's focal point** — so the photography brief requires a square-framed PRIMARY
  source, which makes the crop a no-op.
* Placeholder order: `lqip` data URI → `dominantColorHex` → `--cw-bg-media`. Never a spinner, never
  a grey box.
* Every media frame declares `aspect-ratio` and intrinsic `width`/`height`, so no image can shift
  the layout (CLS budget 0.05).
* `sizes` per slot:
  * card `(min-width:1280px) 322px, (min-width:1024px) 304px, (min-width:768px) 244px, 46vw`
  * PDP hero `(min-width:1024px) 58vw, 100vw`
  * hero / full banner `100vw`
  * tile `(min-width:1024px) 25vw, (min-width:768px) 33vw, 46vw`
* Only the first hero slide and the first PDP gallery image get `fetchpriority="high"` and eager
  loading. Everything else is `loading="lazy" decoding="async"`.

### 3.3 Art direction

`<picture>` with a `media` query switches the **mobile** and **desktop** renditions for the hero
and `BANNER_FULL` (`mobileMediaId` exists on `HERO_SLIDER` slides and on `BANNER_FULL` —
`shared/src/cms/blockRegistry.ts`). For every other slot one source is art-directed by the frame
plus the focal point.

### 3.4 Missing media

A media reference that resolves to `null` (ID-only, or deleted, or not `READY`) **renders nothing**.
See §12 for the per-slot fallback. The media resolver never builds a URL from a path or an ID and
raises a development warning naming the contract gap (RULES §3.2).

---

## 4. Motion (RULES §7 tokens; per-interaction spec decided here)

```css
--ease-out:    cubic-bezier(0.16, 1, 0.3, 1);
--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
--d-1: 120ms;  --d-2: 200ms;  --d-3: 280ms;  --d-4: 420ms;
```

| Interaction | Property | Duration / easing | Under `prefers-reduced-motion: reduce` |
| --- | --- | --- | --- |
| Link / button colour and underline | `color`, `background-color`, `text-decoration-color` | `--d-1` `--ease-out` | unchanged (colour only, no movement) |
| Button press | `transform: scale(0.98)` | `--d-1` | removed |
| Card hover — image | `transform: scale(1.03)` | `--d-4` `--ease-out` | removed |
| Card hover — HOVER image (after BC-2) | `opacity` crossfade 0 → 1 | `--d-3` `--ease-out` | image swaps instantly on focus only |
| Card hover — name | `text-decoration-color` transparent → current | `--d-2` | unchanged |
| Image load | `opacity` 0 → 1 after `decode()` | `--d-3` | instant |
| Section entrance | `opacity` 0 → 1, `translateY` 12px → 0 | `--d-4` `--ease-out`, once, stagger ≤ 40 ms × 6 | **never applied** (the hidden state only exists under `html.js` and is skipped entirely) |
| Header condense / reveal | `transform: translateY` | `--d-2` `--ease-in-out` | header stays fixed and un-animated |
| Mega panel | `opacity` + `translateY(8px)` | `--d-2` `--ease-out` | opacity only |
| Drawer / bottom sheet | `transform: translateX/Y` + backdrop `opacity` | `--d-3` `--ease-out` | opacity only |
| Dialog | `opacity` + `scale(0.98 → 1)` | `--d-2` | opacity only |
| Add to cart | label → spinner → check, 1.2 s total; cart badge `scale(1 → 1.15 → 1)` | `--d-2` | no bump; the live region still announces |
| Wishlist heart | fill + `scale(1 → 1.2 → 1)` | `--d-2` | fill only |
| Gallery thumbnail change | `opacity` crossfade | `--d-2` | instant |
| Lightbox zoom / pan | `transform` | `--d-2` | zoom still works, without the transition |
| Filter result update | previous results stay at `opacity: 0.55` during the transition | `--d-2` | opacity change only (no movement) |
| Rail scroll (prev/next) | `scroll-behavior: smooth` | native | `auto` |
| `HERO_SLIDER` autoplay | `opacity` | crossfade `--d-4`; interval from `config.autoplayMs` | **autoplay off**; a pause control is present in both cases (WCAG 2.2.2) |
| `COUNTDOWN_DEAL` | text | digits update once per second; the accessible text is the **end time**, not a live countdown | unchanged |

**Never**: parallax, scroll-jacking, bouncing, page transitions, magnetic hover, anything that
animates `width`, `height`, `top`, `left` or `margin`, and anything longer than 420 ms.

### 4.1 Cursor (DECISIONS D8)

No global custom cursor, and **no contextual pointer label either**. The native cursor is the whole
spec:

| Element | Cursor |
| --- | --- |
| PDP gallery image (opens the lightbox) | `zoom-in` |
| Lightbox at 2× | `grab` / `grabbing` while panning |
| Rail / carousel track | `default` (the prev/next buttons carry the affordance) |
| Disabled and `aria-disabled` controls | `not-allowed` |
| Everything else | browser default |

A floating "View"/"Zoom" label was considered and rejected: it is invisible to touch, adds a
pointer-tracking listener on the main thread, and duplicates information the `zoom-in` cursor and
the visible caption already give. Recorded in `docs/DECISIONS.md` D8.

---

## 5. Component specifications

### 5.1 Announcement bar

* Source `GET /content/announcement`. Height 40 px (44 on mobile so the dismiss target is 44 px).
  Background and text colour come from the announcement record; if the pair is below 4.5:1 the
  storefront falls back to `--cw-ink` on `--cw-cream` and logs it in development.
* Rendered on the server. Dismissal is stored in `localStorage` by announcement **id** and applied
  by a tiny pre-paint inline script that sets `data-announcement-dismissed` on `<html>` — so the
  bar never appears and then vanishes (zero CLS).
* One line, centre-aligned, `--t-small`, with an optional link. A 44 × 44 px close button at the
  right, `aria-label="Dismiss announcement"`.

### 5.2 Utility bar (≥ 1024 only)

Height **40 px**, background `--cw-cream`, `--t-small`, `--cw-ink-soft` text.
Left: `GET /navigation/TOP_BAR` items (label + optional badge, `isHighlighted` items in
`--cw-walnut`). Right: phone (`site.contact_phone`), WhatsApp (`site.whatsapp_number`) and a
"Track order" link. Each item is a real link with a 40 px hit area. Below 1024 the whole bar is
omitted and its content moves into the mobile drawer.

### 5.3 Header (main bar)

| | Desktop ≥ 1024 | Mobile < 1024 |
| --- | --- | --- |
| Height | **72 px** (condensed **60 px**) | **60 px** |
| Background | `--cw-ivory`, 1 px `--cw-line` bottom hairline | same |
| Contents | wordmark (left) · primary nav (centre) · search, wishlist, account, cart (right) | hamburger · wordmark (centred) · search, cart |
| Sticky | yes, from the first scroll | yes |

* **Never transparent over the hero.** Globus's transparent header forces a scrim over every hero
  image and makes the logo unpredictable; ClearWood's header always sits on `--cw-ivory`.
* **Condense / reveal**: scrolling down past 120 px condenses to 60 px and hides the utility bar
  (`transform` only); scrolling up reveals them again. `--cw-shadow-1` appears only while condensed.
* **Wordmark**: the provisional typographic wordmark — "ClearWood" in Fraunces 400 at 22 px with
  "FURNITURES" in Inter 600 at 9 px, +0.18em, uppercase, beneath it. It is one component and the
  single swap point for a real logo. There is **no logo setting** in the backend.
* Cart / wishlist icons carry **no count** until Prompts 09/10 make the count real; the slot is
  reserved at a fixed size so adding it later cannot shift the layout.
* Total header stack at 1440 = 40 (announcement) + 40 (utility) + 72 = **152 px**, leaving 748 px
  of a 900 px fold — versus West Elm's 177 px of chrome before the announcement.

### 5.4 Mega panel ("Furnitures")

> **Amended by the design-QA pass, 2026-10-07 (§15, D21):** two panes (vertical tabs + the active
> group's pane) replace the 12-column layout described below.

WAI-ARIA **disclosure navigation** (buttons with `aria-expanded` + plain link lists, never
`role="menu"`).

* Opens on click, and on hover intent (150 ms in, 300 ms grace out) on fine pointers only.
  `Escape` closes and returns focus to the trigger. Focus is **not** trapped (it is a disclosure).
* Panel: full width of `--cw-container-wide`, background `--cw-porcelain`, `--r-md` bottom corners,
  `--cw-shadow-2`, max-height `min(72vh, 620px)` with internal scroll.
* Layout: a **12-column CSS grid**; each of the 14 MAIN groups is placed by its `menuColumn`
  (1–10, so neighbours share a column — the seed spreads them deliberately). Within a column,
  groups stack with 32 px between them.
* Each group: heading = the root category link (`--t-h4`, `--cw-ink`), then its **first 8 children**
  (`--t-small`, `--cw-ink-soft`), then **"View all {name}"** in `--cw-clay-dark`. The rest of the
  tree is reached from the category landing page. (R10: ~300 links would otherwise ship in the
  HTML of every page.)
* A first column pinned at the left holds **"All Products"** and, once BC-3 lands, a single 4:5
  feature tile from the `CATEGORY_TOP` banner placement; until then that space stays empty.
* The panel's last row is a quiet enquiry strip: **"Can't find it? We build to order."** + a button
  that opens the enquiry dialog with the `home-interiors` form key. (Adapted from Globus's
  "Request quote / Ask a Question" panel footer.)
* Category hrefs are built from `categorySlug` as `/{slug}` — **never** from the item's `url`
  field, which is `/c/{slug}` until BC-4.

Sibling top-level items: **"New Arrivals"** (rendered with its `badgeText` when
`isHighlighted`), **"Contract Based Work"** (a small single-column panel with its children), and
the three **LEAD_FORM** items, which are `<button>`s that open the enquiry dialog with their
`leadFormKey` (they have no URL).

### 5.5 Mobile navigation drawer

Full-height, `--cw-porcelain`, `--r-md` on the right edge, `--cw-shadow-2`, focus-trapped, closes
on `Escape` and on backdrop press, returns focus to the hamburger. `height: 100dvh`, safe-area
insets honoured.

Order (from West Elm's drawer, corrected): **search field → Track order · Help · Account ·
Wishlist → phone · WhatsApp → a divider → the category drill-down → the three lead forms →
Contract Based Work → the TOP_BAR items as plain text.**
Drill-down: one panel per level, each with a back row showing the parent's name and a "View all
{name}" row at the top of the child list. Rows are 52 px tall. `GET /navigation/MOBILE` answers 404
today, so MAIN is used.

### 5.6 Footer (DECISIONS D4)

Band `--cw-cream`, 1 px `--cw-line` top hairline, then a slim `--cw-ink` legal strip.
Desktop grid: `--cw-container-wide`, **12 columns**, block padding 72 px / 40 px.

| Region | Columns (≥1024) | Content | Source |
| --- | --- | --- | --- |
| Brand | 3 | wordmark, the USP lines as a short list, one sentence of story | `site.usp_lines`; story from the `about-us` page excerpt or `seo.default_description` |
| Shop | 2 | the MAIN "Furnitures" group headings (root categories), then "All Products" and "New Arrivals" | `GET /navigation/MAIN` |
| FOOTER_PRIMARY columns | 2 each | **a top-level item with children becomes a column with that item as its heading; a flat menu becomes one column headed by the menu's `name`** | `GET /navigation/FOOTER_PRIMARY` |
| Visit us | 2 | up to 3 stores (flagship first, then the API's order): name, city, a maps link; then "+N more showrooms", linked once a store page exists (amended 2026-11-30, D23) | `GET /content/stores` |
| Contact | 3 | phone, WhatsApp, email, address, business hours, GSTIN display, then the configured socials as 24 px icons on a 44 px hit area | `GET /settings/public` |
| Image panel | full width, above the columns | the FOOTER banner: one 3:2 image, headline, subheadline and button, each only when set; with text, image 7/12 + text 5/12 (stacked on phones) in the banner's colours when AA (amended 2026-11-30, D23) | `GET /content/banners?placement=FOOTER` |
| Legal strip | full width | `© {year} {site.name}` · the FOOTER_SECONDARY items · GSTIN | `GET /navigation/FOOTER_SECONDARY`, settings |

* Today FOOTER_PRIMARY is **flat with 5 items** and FOOTER_SECONDARY is **flat with 5 items**
  (`backend/prisma/seed/data/navigation.ts:55-89`), so the footer renders **Brand · Shop ·
  "Customer care" · Visit us · Contact** with the policies in the legal strip. The moment the owner
  groups FOOTER_PRIMARY in the admin, it becomes multi-column with no code change. The required
  admin data fix is in §5.6.1.
* **Not rendered**: newsletter (no endpoint, `site.newsletter_enabled` is ignored), payment logos
  (online payment is on hold), trust seals, and any store that is not published.
* Mobile (< 768): the brand block stays open; **every link column becomes a native `<details>`
  accordion** (Globus's own mobile behaviour); contact and socials stay open at the bottom.

#### 5.6.1 Admin data changes the footer needs (G4, verified)

| Menu | Item | Seeded today | Must become | Why |
| --- | --- | --- | --- | --- |
| FOOTER_PRIMARY | Help Center | `PAGE` → `/help` | **`URL`** → `/help` | `/help` is an application route, not a CMS page |
| FOOTER_PRIMARY | FAQ | `PAGE` → `/faq` | **`URL`** → `/faq` | same |
| FOOTER_PRIMARY | Track Order | `PAGE` → `/track-order` | **`URL`** → `/track-order` | same |
| FOOTER_PRIMARY | Contact Us | `PAGE` → `/contact` | `PAGE` → **`/contact-us`** | the page slug is `contact-us` |
| FOOTER_PRIMARY | About Us | `PAGE` → `/about` | `PAGE` → **`/about-us`** | the page slug is `about-us` |
| FOOTER_SECONDARY | Shipping & Delivery | `/shipping` | **`/shipping-policy`** | |
| FOOTER_SECONDARY | Returns & Cancellation | `/returns` | **`/cancellation-policy`**, relabelled "Cancellation" | there is **no returns page** and customer returns are frozen |
| FOOTER_SECONDARY | Warranty | `/warranty` | **`/warranty-policy`** | |
| FOOTER_SECONDARY | Privacy Policy | `/privacy` | **`/privacy-policy`** | |
| FOOTER_SECONDARY | Terms of Service | `/terms` | **`/terms-and-conditions`** | |
| TOP_BAR | "100 % in-house manufacturing. Zero outsourcing." → `/about` | seeded claim | owner confirms the claim, and the link becomes `/about-us` | it is a marketing claim the storefront must not vouch for |
| TOP_BAR | "Talk to us" → `/contact` | | `/contact-us` | |

Optional but recommended: **group FOOTER_PRIMARY into two parents with children** — for example
"Customer care" (Help Center, FAQ, Track Order, Contact Us) and "The workshop" (About Us, Care
guide, Stores) — which turns the footer into the Globus-style multi-column map with no code change.

### 5.7 Product card (DECISIONS D1)

> **Amended by the design-QA pass, 2026-10-07 (§15, D21):** card v2 — six subgrid rows, density
> by card width, at most one badge, one status line, dot-only swatches.

```
┌─────────────────────────┐   ← 1:1 frame, --r-sm, background --cw-bg-media
│ [badge] [badge]         │      image object-fit: cover, object-position from focalPoint
│                         │      hover: scale(1.03) (or crossfade to hoverImage after BC-2)
│        image            │
└─────────────────────────┘
  SOFAS                        ← eyebrow: primaryCategoryName, --t-eyebrow, --cw-walnut
  Kabir 3-Seater Sofa          ← Inter 500, --t-body, max 2 lines, ink
  ₹45,999  ₹54,999  16% off    ← tabular; compare-at struck --cw-ink-soft; % only if show_savings_badge
  Made to order · ships in ~21 days   ← --t-small --cw-ink-soft
  ● ● ● ○  +2                  ← swatches, 20px, --r-pill ring
```

* Every field comes from `ProductCardDto`. The whole card is one link to `/products/{slug}`; the
  link's accessible name is the product name, and the eyebrow/price are inside the link but
  `aria-hidden` only where they would duplicate it.
* **No border, no shadow, no surface** — the tinted 1:1 panel is the card. Hover also washes the
  panel from `--cw-oat` to `--cw-cream` over `--d-2`.
* **Badges**: at most **2**, `--t-micro`, `--r-pill`, 6/10 px padding, top-left with 12 px inset.
  The API `badges[].color` is used only when it reaches 4.5:1 against a white label; otherwise
  `--cw-walnut` on `--cw-cream`. `isNewArrival` / `isBestSeller` add at most one of those two.
* **Availability line**: `stockStatus` → "In stock" (omitted — the default needs no words) /
  "Only a few left" / "Out of stock" / "Made to order · ships in ~{leadTimeDays} days" /
  "Available to pre-order". **Never** render `stockQty`.
* **Ratings**: hidden whenever `ratingCount === 0`, which is always true in production.
* **Swatches**: up to 4 `colorHex` dots (20 px, `--r-pill`, 1 px `--cw-line` ring; selected ring
  `--cw-ink`) + "+N". Values with `isInStock: false` are shown at 40 % opacity with a
  `title`/`aria-label` suffix. `swatchMediaId` (wood finishes) renders as a **labelled chip**, not
  an image, until BC-3 — and the admin cannot set that image at all today (see
  `ADMIN_CONTROL_MAP.md`).
* **No wishlist heart and no quick-add in v1** (RULES §3.3: the wishlist arrives in Prompt 09).
* **Skeleton**: the same 1:1 frame in `--cw-bg-media` plus three text bars; a static tint, with
  no shimmer under reduced motion.
* First-row cards load eagerly; **only the first** gets `fetchpriority="high"`.

### 5.8 Listing toolbar and filters (DECISIONS D5)

**Toolbar** — one 56 px row directly under the category header, sticky below the header on desktop:

```
[ Filters (3) ]        Showing 24 of 132        [ Sort: Newest ⌄ ]
```

Left: on desktop a "Hide filters" toggle (the rail is open by default ≥ 1024); on mobile a
"Filters" button with the applied count. Centre: the count from `meta.total`. Right: sort, a
native `<select>` styled as a chip, options and availability from `availableSorts`.

**Applied chips** sit on the next line: one removable chip per `appliedFilters` entry (`label` +
value), plus "Clear all". Chips are `--r-pill`, `--cw-cream` fill, `--t-small`, with a 24 px × icon
inside a 44 px hit area.

**Desktop rail** (≥ 1024): **264 px wide**, sticky at `top: header + 16px`, `max-height:
calc(100dvh - header - 32px)`, internal scroll, no background, sections divided by
`--cw-line` hairlines.

| Facet kind | Control |
| --- | --- |
| `ATTRIBUTE`, `inputType: SWATCH_COLOR` | a wrap grid of 28 px `colorHex` swatches, `--r-pill`; selected gets a 2 px `--cw-ink` ring with a 2 px gap; label + count in the tooltip **and** in the accessible name |
| `ATTRIBUTE`, `inputType: SWATCH_IMAGE` | labelled checkbox chips (the image needs BC-3 **and** an admin field that does not exist yet) |
| `ATTRIBUTE`, other | checkbox + label + count |
| `BRAND` | checkbox + count (hidden while ClearWood is the only brand) |
| `PRICE` | a 10-bar histogram from `buckets` + two ₹ number inputs bounded by `priceBounds`; the UI is rupees, the URL is paise |
| `AVAILABILITY`, `FLAG` | checkboxes ("In stock", "On sale", "Made to order", "Customisable") |
| `RATING` | **not rendered** while every count is 0 |

Each facet group is a native `<details>`, open for the first three groups and for any group with a
selected value. **Zero-count values stay in place, disabled and focusable**, with
`aria-disabled="true"` and a "(0)" suffix — removing them makes the rail jump (Globus and Castlery
both keep them).

**Mobile sheet** (< 1024): a bottom sheet, `--r-md` top corners, `height: min(88dvh, 720px)`,
drag handle, focus-trapped, `Escape` closes. Header "Filters" + "Clear all"; body = the same
`<details>` list; a sticky footer button **"Show {totalCount} products"**. Filters apply live as
they are toggled (the button label updates), so the button confirms rather than commits.

**Pagination**: a "Show more" button progressively enhanced from a real `?page=N+1` link; after
appending, `history.replaceState` records the page. A direct `?page=N` renders page N with a
"Show previous" link. The result count is always visible. Filtered / sorted / paged URLs are
`noindex, follow`.

### 5.9 PDP (DECISIONS D6)

**Desktop ≥ 1024** — two columns inside `--cw-container`: gallery **58 %**, purchase panel **38 %**,
4 % gap. Both columns are `position: sticky` with independent scroll, as Castlery does.

**Gallery — hybrid**: a stacked grid (one full-width image, then pairs, every frame in the piece's own proportions since 14C; the first frame held to the screen's height from 1024) with a **12-thumbnail
rail pinned to the left of the first image at ≥ 1280** for direct access. Clicking any image opens
the lightbox at `XLARGE`. On mobile the gallery is a full-bleed scroll-snap swipe rail with dots
and a "3 / 8" counter. Source: `GET /catalog/products/{slug}/gallery` (it carries `role`,
`variantId`, `attributeValueId`), **not** the PDP `gallery` array.

**Purchase panel order** (adapted from Castlery, restricted to fields ClearWood actually has):

1. breadcrumbs (`breadcrumbs[]`, each link rebuilt as `/{slug}` from the **last** path segment);
2. badges (≤ 2) · `name` in Fraunces `--t-h1` · `subtitle` · `shortDescription`;
3. price block: unit price, struck `compareAtPricePaise`, savings chip when `showSavingsBadge`,
   "Inclusive of all taxes" when `pricing.prices_include_tax`, then `priceNote`;
4. **options**, one group per attribute, in the order the API returns them. Each group shows
   `label` · **"{n} options"** on the same line · the selected value's `label` · its
   `description` as helper text · `priceDeltaPaise` as "+₹2,000". Colour = swatches, wood finish
   and everything else = chips. Unavailable combinations are **disabled but focusable** with an
   explanation, never hidden;
5. **availability + lead time** — the made-to-order notice (§5.10) when `isMadeToOrder`;
6. quantity stepper bounded by `minOrderQty` / `maxOrderQty`;
7. **Add to cart** (primary, full width, 52 px) + a wishlist button (from Prompt 09);
8. **delivery**: a pincode field → `GET /shipping/serviceability/{pincode}` → ETA, charge and
   `message`; the pincode is remembered on the device;
9. **Customise** panel when `allowCustomization`: "Want a different size, wood or fabric? Talk to
   our workshop" + WhatsApp and phone links carrying the product name and URL;
10. the assurance block (14C: right under "Add to cart", body-size words on a cream panel, the workshop first), built only from real data: warranty (`warrantyMonths`),
    `manufacturedInHouse`, and "Assembly included/required" (`assemblyRequired`). **No returns
    promise** — returns are frozen; the row links the published cancellation policy instead.

**Below the panel** — native `<details>` **accordions**, not tabs (tabs hide content from in-page
search and from print, and a second sticky bar fights the header):
Description (plain text → paragraphs, **never HTML**) · Specifications (`specs` groups) ·
Dimensions (mm → cm and inches, seat height, weight, plus the `DIMENSION_SHEET` image) ·
Materials & care (`careInstructions`, plain text) · Made in our workshop (`manufacturingNote`,
plain text) · Delivery & warranty · FAQs (`GET /content/faqs?productSlug=`).
Description and Dimensions are open by default; the rest are closed.

**Then**, full width: "Complete the look" / "Similar" / "You may also like" rails from
`relationGroups` and `related`, lazy below the fold, and "Recently viewed".

**Mobile**: gallery → title → price → options → availability → add to cart → delivery →
accordions → rails. A **sticky bottom bar** (price + Add to cart, 68 px + safe area) appears once
the main button scrolls out of view; the WhatsApp FAB moves above it.

### 5.10 Made-to-order notice (the ClearWood signature block)

Rendered whenever `isMadeToOrder` is true. Background `--cw-cream`, 3 px `--cw-walnut` left rule,
`--r-sm`, 16/20 px padding, no icon-only meaning.

```
Made in our workshop, to your order
Built after you order and ready to ship in about {leadTimeDays} days.
{manufacturingNote}                                   ← plain text, optional
Cancellation terms →                                  ← links /cancellation-policy
```

The same three facts appear in short form on the card (§5.7) and on every cart line. Nothing in it
is hardcoded: the words around the numbers are UI copy, the numbers and the note are API data.
(Adapted from Goodee's production-time notice; `.research/NOTES.md` §4.2.)

### 5.11 Buttons

| Variant | Fill | Text | Border | Hover | Use |
| --- | --- | --- | --- | --- | --- |
| Primary | `--cw-clay-dark` | `#FFFFFF` (6.60:1) | none | `--cw-clay-deep` | one per view: Add to cart, Send enquiry, Place order |
| Secondary | transparent | `--cw-ink` | 1 px `--cw-ink` | fill `--cw-ink` @ 6 % | Shop all, View all, secondary hero CTA |
| Tertiary | none | `--cw-clay-dark` (6.18:1) | none | underline grows from the left | inline actions |
| Quiet | `--cw-cream` | `--cw-ink` | none | `--cw-oat` | chips, filter toggles, pagination |
| Destructive | transparent | `--cw-danger` (5.49:1) | 1 px `--cw-danger` | fill `--cw-danger` @ 8 % | remove, clear |

Heights **52** (default) / **44** (compact) / **36** (chip); `--r-pill`; `--t-body` Inter 500;
horizontal padding 24 / 20 / 14. Icon-only buttons are 44 × 44.
States: `:hover`, `:active` (`scale(0.98)`), `:focus-visible` (§10), `[data-loading]` (label
replaced by a spinner, width frozen, `aria-busy`), `[aria-disabled="true"]` (50 % opacity,
`cursor: not-allowed`, still focusable, explains itself on activation). A real `disabled`
attribute is used only inside forms where the reason is already visible.

### 5.12 Inputs and form controls

* Height **52 px**, `font-size: 16px` (prevents iOS zoom), fill `--cw-porcelain`, 1 px
  `--cw-input` border (3.60:1), `--r-sm`, 14 px horizontal padding.
* **Visible label above** every field, always. Placeholders are examples, never labels.
* Helper text `--t-small` `--cw-ink-soft` below; errors replace it in `--cw-danger` with
  `aria-describedby` + `aria-invalid`, and the border becomes 2 px `--cw-danger`.
* On submit, an **error summary** appears above the form, receives focus and links each message to
  its field.
* `autocomplete`, `inputmode` (`numeric` for pincode and phone) and `enterkeyhint` are always set.
* Checkbox / radio 22 px, `--r-sm` / `--r-pill`, 2 px `--cw-input` border, checked fill
  `--cw-clay-dark` with a white mark; hit area 44 px via the label.
* Quantity stepper: 44 px −/+ buttons with a 56 px `tabular-nums` field; bounds announced.
* Select: a native `<select>` with a custom chevron (no custom listbox anywhere in v1).

### 5.13 Chips and badges

* **Chip** (filter, applied filter, option value): `--r-pill`, 36 px, `--cw-cream` fill, 1 px
  transparent border; selected = `--cw-ink` fill with `--cw-ivory` text (16.18:1); disabled =
  40 % opacity, `aria-disabled`, still focusable.
* **Badge** (merchandising): `--r-pill`, 22 px, `--t-micro`. Default `--cw-walnut` text on
  `--cw-cream`; the API colour is honoured only when it passes 4.5:1 against white.
* **Status pill** (stock, order status): `--r-sm`, `--t-small`, text in the status colour on a 10 %
  tint of it, plus a word — never colour alone.

### 5.14 Overlays

* **Dialog** (enquiry, lightbox, confirmations): Radix Dialog, lazy-loaded. `--cw-porcelain`,
  `--r-md`, `--cw-shadow-2`, max-width 560 px (lightbox: full viewport), backdrop
  `rgba(30,26,22,0.48)`. Labelled by its heading, `aria-modal`, focus trapped and returned,
  `Escape` closes, scroll locked **without** layout shift (`scrollbar-gutter: stable`).
* **Drawer** (mobile nav, mini cart): full height, 88 vw max 400 px, same tokens.
* **Bottom sheet** (filters, sort on mobile): `--r-md` top corners, drag handle, native scroll
  (no gesture library).
* **Two drawers must never close each other**: closing drawer A must only run `onClose` when the
  currently open id is still A.

### 5.15 Toasts and live regions

Toasts are minimal, `--cw-ink` on `--cw-porcelain`, `--cw-shadow-1`, bottom-centre on mobile and
bottom-left on desktop, auto-dismiss after 5 s, dismissible, `role="status"` (polite).
Cart feedback uses the **mini-cart drawer**, not a toast. A single polite live region announces
cart and wishlist changes and debounced filter counts; only blocking errors are assertive.

### 5.16 Skeletons and loading

One skeleton component: the real element's box in `--cw-bg-media`, `--r-sm`, no shimmer under
reduced motion and a 1.4 s `opacity` pulse otherwise. Skeletons are used only where a real layout
is known (card grid, PDP panel, cart lines). Everything else uses server rendering, so there is
nothing to skeleton. Never a full-page spinner.

### 5.17 Enquiry form

One component, reused by the MAIN lead-form items, SERVICE categories, the `LEAD_FORM_CTA` block,
the mega-panel strip, the PDP customise panel, empty states and 404.

Fields (exactly the API's, `shared/src/schemas/enquiry.ts`): **name** (required) · **email**
*or* **phone** (at least one — the error is attached to `phone`) · pincode · city · message · the
hidden honeypot **`website`**. Company name, `quantity` and `budgetPaise` (all optional) sit in a
"Buying for a business?" disclosure on every form (amended 2026-12-03, D46: form keys are the
admin's, RULES §3.1, and no API says which fields a form wants, so no key decides it).
`categorySlug` and `productSlug` are filled from context, invisibly.
A consent line under the submit button links `/privacy-policy`. Success replaces the form with
"Thank you — our workshop will contact you soon." and, when the settings have them, the shop phone
(a `tel:` link) and opening hours; the returned `reference` is a database id and is never shown
(amended 2026-11-30, D26). 422 maps to fields; 429 gets "We've had a lot of enquiries in the last
minute — please try again shortly."
**There is no file upload**, because `POST /enquiries` has no such field.

---

## 6. Page-level patterns

### 6.1 Section

Every content section is: optional eyebrow → `h2` → optional lead paragraph (≤ 68ch) → content →
optional "View all" link. Headings are **left-aligned at every width** (centred headings collapse
badly at 320 px and make scanning slower on long pages). Section band backgrounds alternate.

### 6.2 Rails

A rail is a `overflow-x: auto` scroll-snap list with `scroll-padding-inline` equal to the gutter,
`scrollbar-width: none`, prev/next buttons (44 px, `--cw-porcelain`, `--cw-shadow-1`) shown only
on fine pointers, and a visible partial card at the end on touch. The list element carries
`position: relative` so nothing inside it can widen the page. Keyboard users tab through the
links; the buttons are `aria-label`led and hidden from the tab order when both are inert.

### 6.3 Hero and scrim (DECISIONS D2)

| | Desktop ≥ 1024 | 768–1023 | < 768 |
| --- | --- | --- | --- |
| Ratio | 16 : 9, `max-height: 640px`, `min-height: 420px` | 16 : 9 | **4 : 5**, `max-height: 560px` |
| Text placement | left, inside `--cw-container`, occupying the left 46 % | left, 60 % | bottom, full width |
| Headline | `--t-display` | `--t-h1` | `--t-h1` |
| CTAs | primary + secondary, inline | inline | **stacked, full width** |

**Scrim rule (normative, and testable):** the hero image always carries a one-direction gradient
scrim. Within the bounding box of the hero text, the scrim's alpha must be **≥ 0.62** when the
slide's `textHex` is light, and **≥ 0.53** when it is dark; outside that box the gradient may fade
to 0. Those two numbers are the solved minima that keep the text at 4.5:1 over the **worst possible
photograph** (pure white and pure black respectively) — see §14.2.

```css
/* light text */ background-image: linear-gradient(100deg,
     rgba(30,26,22,.68) 0%, rgba(30,26,22,.62) 46%, rgba(30,26,22,0) 78%);
/* dark text  */ background-image: linear-gradient(100deg,
     rgba(250,247,242,.86) 0%, rgba(250,247,242,.62) 46%, rgba(250,247,242,0) 78%);
```

(Mobile uses the same gradient rotated to `180deg` with the stops mirrored.)

The CMS `textHex` is honoured **only if** it reaches 4.5:1 against the solved composited backdrop;
otherwise the storefront substitutes `#FFFFFF` (light scrim path) or `--cw-ink` (dark path) and
logs the substitution in development. A slide with no image renders the **typographic hero**
(§12) instead, never an empty band.

### 6.4 Homepage composition (DECISIONS D7)

Two compositions. The CMS one wins the moment `/content/home` returns any block.

| # | Section | CMS block | Fallback when the home page has no blocks | Image slot |
| --- | --- | --- | --- | --- |
| 1 | Hero | `HERO_SLIDER` | **typographic hero** on `--cw-cream`: `seo.description` from `/content/home`, the first `site.usp_lines` entry as an eyebrow, "Shop all furniture" (primary) + "Talk to our workshop" (enquiry) | slide `mediaId` / `mobileMediaId` ✓ |
| 2 | Shop by category | `CATEGORY_CIRCLES` | the root categories from `/catalog/categories/tree` as a 4:5 tile rail, text-led until BC-3 | block icons resolve today; tree images need BC-3 |
| 3 | Why ClearWood | `USP_STRIP` | `site.usp_lines` as a 4-up strip on `--cw-cream` | `items[].iconMediaId` ✓ |
| 4 | New arrivals | `PRODUCT_CAROUSEL` | `GET /catalog/new-arrivals` rail; hidden when empty | card PRIMARY ✓ |
| 5 | The workshop story | `IMAGE_WITH_TEXT` | the `about-us` page excerpt beside an oat panel; no invented copy | `mediaId` ✓ |
| 6 | Services & rooms | `LEAD_FORM_CTA` (+ `BANNER_SPLIT`) | tiles for Contract Based Work and the Complete Interior Solutions children, from the tree | block `mediaId` ✓ |
| 7 | Best sellers / featured | `PRODUCT_GRID` or `FEATURED_COLLECTION` | `GET /catalog/best-sellers`, then `/catalog/featured`; hidden when empty | card PRIMARY ✓ |
| 8 | Made to order, explained | `RICH_TEXT` or `TRUST_BADGES` | the made-to-order notice pattern as a 3-step strip, wording from `site.usp_lines` only | `items[].mediaId` ✓ |
| 9 | Film | `VIDEO_EMBED` | **omitted** — there is no other video source | `posterMediaId` ✓ |
| 10 | Testimonials | `TESTIMONIALS` | `GET /content/testimonials`, **only after the owner confirms they are real** | avatar ✓ (hydrated in the block) |
| 11 | Visit the workshop | `STORE_LOCATOR` | `GET /content/stores`, only confirmed stores | store media needs BC-3 |
| 12 | Questions | `FAQ_ACCORDION` | `GET /content/faqs?visibility=GLOBAL` | — |
| 13 | Enquiry close | `LEAD_FORM_CTA` | the enquiry form with `home-interiors`, on `--cw-cream` | block `mediaId` ✓ |

Rules: every section is **hidden entirely when its data is empty** (no "coming soon"); no two
consecutive product rails; at most one `--cw-cream` band in any three sections; the fallback never
invents a product, a testimonial, a statistic or a claim.

---

## 7. Responsive rules per target width

| Width | What changes |
| --- | --- |
| **320** | 2-column grid with a 12 px gap and the type scale at its minimum; buttons full width; card text drops the availability line to one clamped line; the utility bar and mega panel do not exist |
| **375 / 390 / 412** | as 320 with 16 px gutters; PDP sticky buy bar; gallery swipe; drawer nav; filter bottom sheet |
| **480** | 20 px gutters; the footer's contact block goes two-up |
| **768 / 820** | 3-column product grid; 8-column layout grid; footer becomes 2 columns; PDP still stacked but with a wider gallery; filters still a sheet |
| **1024** | desktop header + utility bar + mega panel; filter rail; two-column PDP with sticky columns; footer 4 columns; rails show 3.5 cards |
| **1280 / 1366** | 4-column product grid; `--cw-container` 1280 for text, `--cw-container-wide` 1440 for grids; PDP thumbnail rail appears |
| **1440 / 1920** | identical to 1366 — the containers cap, the heroes stay full-bleed with centred content, display type caps at 64 px, and prose never exceeds 68ch |

Also: `aspect-ratio` on every media frame; `100dvh` for drawers and sheets; safe-area insets on the
sticky buy bar, the WhatsApp FAB and the mobile drawer; tap targets ≥ 44 px; container queries for
cards and rails.

---

## 8. State and empty-state treatments (DECISIONS D10)

| Situation | Treatment |
| --- | --- |
| Product image missing (`image === null`) | the 1:1 oat panel with the wordmark monogram centred at 12 % opacity; the accessible name stays the product name |
| Category / collection image missing (ID-only, pre-BC-3) | **typographic tile**: the name in Fraunces on `--cw-oat`, with a `--cw-walnut` hairline. Never a broken frame, never a stock photo |
| Hero slide with no media | the typographic hero (§6.4 row 1) |
| Footer image panel absent | the row collapses to zero height |
| Empty category | 200, the real category header and description, then "We're still building this range" + the enquiry CTA + sibling categories from the tree. Never a 404 |
| Empty filtered listing | keep the facets, show the applied chips, offer "Clear all" and the two least-restrictive filters to drop |
| Zero search results | spelling hint, `expandedTerms` if any, root categories as chips, then the enquiry CTA and WhatsApp |
| Empty cart / wishlist | one line of copy + "Shop all furniture" + the new-arrivals rail |
| Ratings (`ratingCount === 0`) | the whole rating element is omitted — never "No reviews yet" |
| No payment method available (over the COD cap) | an honest assisted-order panel: call, WhatsApp, and the `bulk-order` enquiry form, with the order summary retained. Never a disabled Pay button |
| Offline | a persistent `--cw-warning`-tinted banner under the header; retry on reconnect |
| 404 | branded page: search field, the root categories, contact options, and the enquiry CTA |
| Error boundary | calm copy, a Retry, and the `traceId` shown as "Reference: …" |
| Announcement / banner / block absent | rendered as nothing; no placeholder, no "coming soon" |

**Never**: lorem ipsum, stock photography, invented testimonials, invented statistics, fake
counts, disabled controls with no explanation, or a feature the API cannot perform.

---

## 9. SEO surface rules (visual consequences only)

One `h1` per page, and it is the entity name — the product count goes in the toolbar, never in the
`h1` (contrast with Globus). CMS block titles are `h2`; nothing skips a level. Breadcrumbs are a
real `<nav aria-label="Breadcrumb">` with an ordered list. Category pages end with the
category `description` and an FAQ accordion, both from the API, which is what makes a listing
page rankable. Internal-link clusters (sibling categories, "Shop by room") are plain text links,
as on Castlery — cheap, crawlable, and they cost no images.

---

## 10. Accessibility (WCAG 2.2 AA — a release criterion)

* **Focus**: `:focus-visible` = 2 px `--cw-clay` ring with a 2 px `--cw-ivory` offset (4.17:1
  against ivory, 3.51:1 against oat — both pass the 3:1 non-text minimum). Never removed, never
  replaced by a colour change alone. Focus is returned to the trigger after every overlay closes.
* **Landmarks**: `header` / `nav` (labelled) / `main` / `footer`, plus a skip link that is visible
  on focus and is the first tab stop.
* **Keyboard**: the mega panel is a disclosure (Escape + focus return); search is a combobox with
  `aria-activedescendant`; accordions are native `<details>`; the filter sheet traps focus; rails
  are tabbable link lists.
* **Names**: icon-only controls always have an accessible name; a card's link name is the product
  name; swatches announce "Colour: Walnut (12 products)" / "(out of stock)".
* **Live regions**: cart and wishlist changes, filter result counts (debounced 500 ms), and
  blocking errors only.
* **Motion**: `prefers-reduced-motion: reduce` removes every transform, reveal and autoplay (§4).
  `prefers-contrast: more` thickens hairlines to `--cw-input` and borders every card.
  `forced-colors: active` is respected — no information is carried by background colour alone.
* **Colour is never the only channel**: stock, badges, swatches, errors and order statuses all
  carry words.
* **Target size**: every interactive target ≥ 44 × 44 px, including swatches (a 20 px dot inside a
  44 px label) and chips' close buttons (WCAG 2.2 SC 2.5.8).
* **Language** `en-IN`; ₹ amounts formatted with `Intl.NumberFormat('en-IN')`.

---

## 11. Performance rules this language must not break

* CSS ≤ 35 KB gzip: one token layer, no component library CSS, no utility duplication.
* Fonts ≤ 160 KB with ≤ 2 preloads (§1.2).
* The mega panel's HTML ships **only at ≥ 1024** (a `matchMedia` gate on the client island), and
  each group is truncated to 8 children — otherwise ~300 links land in every page.
* No image is requested at more than the size its frame needs; `sizes` is mandatory (§3.2).
* No motion library, no carousel library, no animation on scroll beyond one IntersectionObserver.
* At most 2 browser→API calls on a catalog page view for a fresh visitor.

---

## 12. Fallback ladder for every image slot

| Slot | 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| Product card | PRIMARY renditions at the frame's ratio (SQUARE for 1 : 1) | — (never the original `url`, DECISIONS D18) | oat panel + monogram |
| Card hover | `hoverImage` (BC-2) | — | the 1.03 scale on the primary |
| PDP gallery | `/gallery` items | the PDP `gallery` array | oat panel + monogram, and the lightbox is not offered |
| Hero | slide media | `mobileMediaId` at < 768 | typographic hero |
| Category banner | `bannerMedia` (BC-3) | — | a cream band with the category name and description |
| Category tile | `iconMedia` (BC-3) | — | typographic tile |
| Collection banner | `banner` (BC-3) | — | typographic tile |
| Swatch image | `swatchImage` (BC-3) | `colorHex` | a labelled chip |
| Testimonial avatar | hydrated CMS avatar | — | initials on `--cw-oat` |
| Store photo | `images` (BC-3) | — | the address block alone |
| OG image | PDP `LARGE` / CMS `ogMedia` | a static brand OG file once the owner supplies one | omitted |

---

## 13. Contract facts this language depends on

| Fact | Source | Consequence here |
| --- | --- | --- |
| Cards carry **SMALL (320) + MEDIUM (640) only** | `shared/src/constants.ts:131` `CARD_RENDITION_LABELS` | no card wider than 330 CSS px (§2.2); BC-2b recommended = `SQUARE` |
| `SQUARE` is 800 × 800 `cover` with `position: 'attention'` | `shared/src/constants.ts:112-121`, `backend/src/modules/media/image.processor.ts:207` | the focal point is ignored for SQUARE → the brief demands square PRIMARY sources |
| Product gallery images must be ≥ `MIN_PRODUCT_IMAGE_DIMENSION` (default 1024) on the shortest side | `backend/src/modules/media/product-media.service.ts` (422 `IMAGE_TOO_SMALL`) | the brief asks for ≥ 2000 px |
| `description`, `careInstructions`, `manufacturingNote` are **plain text** | admin textareas; backend does not sanitise them | rendered as paragraphs, never as HTML |
| CMS media gives `path`, not a per-rendition `url` | `modules/cms/pageRenderer.service.ts` `mediaDto()` | CMS imagery uses the original `url` only until BC-1 |
| Category, collection, banner, swatch, store, nav-icon and default-OG media are **IDs only** | public DTOs | those slots use the §12 fallbacks until BC-3 |
| `HERO_SLIDER` max 1 per page; `COUNTDOWN_DEAL` ≤ 2; `NEWSLETTER_SIGNUP` ≤ 2; `CUSTOM_HTML` ≤ 5 | `shared/src/cms/blockRegistry.ts` | one hero; `NEWSLETTER_SIGNUP` renders **nothing** |
| `ratingCount` is 0 in production (no review system) | RULES §4 | no rating element anywhere |
| `POST /enquiries` has no file field | `shared/src/schemas/enquiry.ts` | no upload control |
| There is **no logo setting** | RULES §4 | the provisional wordmark is a component, not an image |

---

## 14. Contrast table

Computed with the WCAG 2.2 relative-luminance formula. The script is quoted in the Prompt 01
report; Prompt 04 re-implements it as a unit test that fails below the stated value.

### 14.1 Token pairs

| Foreground | Background | Ratio | Required | Verdict |
| --- | --- | ---: | --- | --- |
| `--cw-ink` | `--cw-ivory` | 16.18 : 1 | 4.5 (text) | pass |
| `--cw-ink` | `--cw-cream` | 14.72 : 1 | 4.5 | pass |
| `--cw-ink` | `--cw-oat` | 13.60 : 1 | 4.5 | pass |
| `--cw-ink` | `--cw-porcelain` | 17.02 : 1 | 4.5 | pass |
| `--cw-ink-soft` | `--cw-ivory` | 5.71 : 1 | 4.5 | pass |
| `--cw-ink-soft` | `--cw-cream` | 5.20 : 1 | 4.5 | pass |
| `--cw-ink-soft` | `--cw-oat` | 4.80 : 1 | 4.5 | pass |
| `--cw-ink-soft` | `--cw-porcelain` | 6.01 : 1 | 4.5 | pass |
| `--cw-clay-dark` | `--cw-ivory` | 6.18 : 1 | 4.5 | pass |
| `--cw-clay-dark` | `--cw-cream` | 5.62 : 1 | 4.5 | pass |
| `--cw-clay-dark` | `--cw-porcelain` | 6.50 : 1 | 4.5 | pass |
| `--cw-clay-deep` | `--cw-ivory` | 7.66 : 1 | 4.5 | pass |
| `--cw-clay-deep` | `--cw-cream` | 6.97 : 1 | 4.5 | pass |
| `#FFFFFF` | `--cw-clay-dark` | 6.60 : 1 | 4.5 | pass — the primary button |
| `#FFFFFF` | `--cw-clay-deep` | 8.19 : 1 | 4.5 | pass — primary hover |
| `#FFFFFF` | `--cw-ink` | 17.29 : 1 | 4.5 | pass — the legal strip |
| `--cw-cream` | `--cw-ink` | 14.72 : 1 | 4.5 | pass |
| `--cw-ivory` | `--cw-ink` | 16.18 : 1 | 4.5 | pass — selected chip |
| `--cw-walnut` | `--cw-ivory` | 5.45 : 1 | 4.5 | pass — eyebrows |
| `--cw-walnut` | `--cw-cream` | 4.96 : 1 | 4.5 | pass |
| `--cw-success` | `--cw-ivory` | 6.39 : 1 | 4.5 | pass |
| `--cw-warning` | `--cw-ivory` | 5.92 : 1 | 4.5 | pass |
| `--cw-danger` | `--cw-ivory` | 5.49 : 1 | 4.5 | pass |
| `--cw-danger` | `--cw-porcelain` | 5.77 : 1 | 4.5 | pass |
| `--cw-info` | `--cw-ivory` | 6.81 : 1 | 4.5 | pass |
| `--cw-clay` | `--cw-ivory` | 4.17 : 1 | 3 (large / non-text) | pass — **never body text** |
| `--cw-clay` | `--cw-cream` | 3.80 : 1 | 3 | pass — non-text only |
| `--cw-clay` | `--cw-oat` | 3.51 : 1 | 3 | pass — focus ring on a card panel |
| `--cw-clay` | `--cw-porcelain` | 4.39 : 1 | 3 | pass — focus ring in a dialog |
| `--cw-input` | `--cw-porcelain` | 3.60 : 1 | 3 | pass — input border |
| `--cw-input` | `--cw-ivory` | 3.42 : 1 | 3 | pass |
| `--cw-ink` | `--cw-sand` | 12.50 : 1 | 3 | pass |
| `--cw-sage` | `--cw-ivory` | 3.33 : 1 | 3 | pass — non-text only |
| `--cw-sand` | `--cw-ivory` | 1.29 : 1 | — | decorative hairline only |
| `--cw-oat` | `--cw-ivory` | 1.19 : 1 | — | decorative panel only |
| `--cw-cream` | `--cw-ivory` | 1.10 : 1 | — | decorative band only |

**14C additions** (`tokens.test.ts`): `--cw-walnut` on `--cw-oat` 4.58 : 1 (the store card's eyebrow) and the espresso band: `--cw-on-espresso` 13.79, `--cw-on-espresso-muted` 8.76 and `--cw-focus-on-espresso` 7.24 on `--cw-espresso` (4.5, 4.5 and 3 required): all pass. Directions B and C pass every pair the UI draws (`DIRECTIONS.md`).

**36 documented pairs, 0 failing.** The two derived neutrals (`oat`, `porcelain`) were **not**
retuned: every pair already clears its threshold at the RULES §7 values, so changing them would
only create drift.

### 14.2 Hero scrim minima (solved, not estimated)

| Scrim | Text | Worst-case image | Minimum alpha | Composited backdrop | Ratio |
| --- | --- | --- | ---: | --- | ---: |
| `--cw-ink` | `#FFFFFF` | pure white | **0.60** | `rgb(120,118,115)` | 4.53 : 1 |
| `--cw-ink` | `--cw-ivory` | pure white | **0.62** | `rgb(115,113,111)` | 4.53 : 1 |
| `--cw-ink` | `#FFFFFF`, large text (≥ 24 px) | pure white | 0.47 | `rgb(149,147,145)` | 3.06 : 1 |
| `--cw-ivory` | `--cw-ink` | pure black | **0.53** | `rgb(133,131,128)` | 4.57 : 1 |
| `--cw-ivory` | `--cw-ink`, large text | pure black | 0.42 | `rgb(105,104,102)` | 3.11 : 1 |

The published gradients (§6.3) hold **0.62** and **0.86** across the text box, which measure
**4.85 : 1** and **11.71 : 1** in the worst case — comfortably above AA for body text as well as
headlines. Prompt 04 asserts this by sampling the gradient's alpha at the text box's corners.

---

## 15. Changelog

* **Prompt 14C, the design pass, 2026-12-09 – 10 (DECISIONS D100 – D111; `docs/DESIGN_AUDIT_14C.md`):**
  * §0 — new: the look in one page.
  * §1.1 — the colours are one token file per direction (`src/styles/directions/a.css` shipped; B
    and C previews with the same properties); new: the espresso band, at most one per page, on the
    block the admin marks `band-dark`.
  * §1.2 — the wordmark's second line is 12 px (it was 9 px, F9).
  * §1.3 — a product grid's row gap is each card's bottom padding (D108).
  * §2.1 — one grid: the 1440 container is the default; every section starts on the header's edge.
  * §2.3 — the WhatsApp button steps aside on the cart at every width while the summary is shown
    (D107; it was below 1024 only).
  * §3.1 — the listing banner sits above the header panel (≤ 288 px desktop, 200 px phones); the
    h1 left the scrim; the panel holds the eyebrow, the h1 and count, the description (clamped,
    "Read more") and the sub-categories as chips at every width.
  * §5.7 — card v2's name takes the lines it needs (no reserved second line; subgrid keeps rows
    aligned); the swatch row's margin comes with swatches.
  * §5.9 — the assurance block (workshop, warranty, assembly, each from its field) sits under "Add
    to cart"; the made-to-order notice says "Made to your order"; the gallery takes each piece's
    own proportions (4:5 … 3:2); the drawing sits beside the measurements at 24 rem.
  * §6 — every set is a designed set (`cw-set`, `cw-set-cards`): it fills its rows at any count;
    a category tile is always a frame with its name below; promise and badge marks show only when
    every item has one; the FAQ block is two columns from 1024; the hero's controls sit on the
    picture from 768; an order's progress is a timeline; the account's sections are a set (D111).
* **Prompt 03 (D18):** §12 product card — the 2nd rung ("the original `url`") is removed. The
  original upload can be several MB (Prompt 03 fact 10); a card shows SQUARE (or another rendition
  at the frame's exact ratio) or the oat panel + monogram.
* **Prompt 03 (note):** §13 rows 1, 5 and 6 describe the backend before Prompt 02A. Since cad49c2,
  cards also carry `SQUARE` and `hoverImage` (BC-2/2b), CMS media carries a `url` per rendition
  (BC-1), and category/collection/banner/swatch/nav/store/testimonial media carry an image object
  (BC-3). The fallbacks in §8/§12 still apply whenever those fields are `null`.
* **Prompt 03 (D17):** §1.2 — `cv11` and `ss01` are not present in the `@fontsource-variable/inter`
  files, so they are not applied; `tabular-nums` (`tnum`) is. The ₹ comes from Inter's own glyph,
  inlined; Latin Extended loads on demand; the two latin files are the only preloads.
* **Design-QA pass, 2026-10-07 (Prompt 03B, DECISIONS D21):**
  * §1.2 — display gains **L** `clamp(30px … 48px)` and **M** `clamp(22px … 40px)`; a headline uses
    XL (≤ 40 characters), L (41–80) or M (longer) so it stays within 4 lines on a phone.
  * §5.1/§5.3 — the announcement is **one line at every width** (the message truncates, the link
    never does) and **36 px** below 768; the phone header is 97 px (was up to 140).
  * §5.4 — the mega panel is **two panes**: "All products" and the groups as vertical tabs on the
    left (rows 32–40 px so every group fits), the active group's children in 2–3 balanced columns
    on the right; 1280 max wide, 440–520 px tall; replaces the 12-column, 8-children layout.
  * §5.5 — drawer order: search → the MAIN catalog → Services (lead forms) → a 2 × 2 utility
    grid → phone/WhatsApp → TOP_BAR links.
  * §5.7 — card v2: six rows shared through subgrid (image 1:1 at 14 px radius, eyebrow, two
    reserved name lines, one price line, one status line, one 20 px swatch row); density by the
    card's own width (< 168 px: no eyebrow or swatches; < 240 px: no compare-at); at most one
    badge, never one the price or status row repeats; swatches are dots, never text chips.
  * §6.3/§6.4 — the fallback hero is two columns (headline + CTAs | numbered selling points),
    replacing the separate "Why" section; New arrivals and Best sellers are one-row rails.
  * §12 — a category set without images renders compact text cards (name, count, arrow), never
    empty 4:5 frames.
* **Fix-up session, 2026-11-30 (DECISIONS D23–D26):**
  * §5.3 — primary nav labels **never wrap**; items that do not fit move, from the end, into a
    **More** disclosure at the end of the row (priority+, measured before first paint).
  * §5.6 — the image panel is the whole FOOTER banner: image (3:2), headline, subheadline and
    button, each only when set; with any text the image takes 7 of 12 columns and the text sits
    beside it (below it on phones) in the banner's colours when AA, else ink on oat. **Visit us**
    shows up to **3** stores, flagship first, then "+N more showrooms".
  * §5.17 — success shows a plain confirmation plus the shop phone and hours, **never** the
    receipt's `reference` (a database id).
* **Prompt 05, owner and lead decision, 2026-09-30 (built 2026-11-30, DECISIONS D27–D28):**
  * §1.4 — product, category and collection image frames and the listing header band use
    `--r-md` (14 px); chips, badges and swatches stay pill-shaped; inputs `--r-sm`.
  * §3.1 — on listing pages the category banner is a **band**, not a hero: ≤ 320 px tall on
    desktop, 200 px on phones (cover crop around the focal point, the mobile banner on phones),
    the h1 on an ink scrim; without a banner, the cream typographic band.
  * §5.7 — the listing grid reuses card v2 unchanged (subgrid rows, one badge, one status line).
  * §5.8 — pagination is a cumulative "Show N more · M left" link (pages 1…N rendered together
    on the server, the admin's page size); beyond the API's 100-item limit a page renders alone
    with "Show previous". Filters: one GET form, a sticky 264 px rail from 1024, a bottom sheet
    (`min(88dvh, 720px)`, `--r-md` top corners, sticky "Show N products") below.
