# PAGE_BLUEPRINTS — ClearWood storefront

> Wireframes at **desktop 1440** and **mobile 390**. Every block is annotated with its data source
> (endpoint / CMS block type / field) and the admin screen that edits it. Tokens, sizes and states
> come from `DESIGN_LANGUAGE.md`; this file decides *what goes where*.
> `✓` = the backend serves it today · `BC-n` = it needs that backend change · `—` = not applicable.

---

## 1. Header

### 1.1 Desktop 1440

```
┌────────────────────────────────────────────────────────────────────────────── 1440 ──┐
│ ANNOUNCEMENT  40px  --cw-* from the record        text + link            [×] 44px     │  GET /content/announcement · Content › Announcements
├───────────────────────────────────────────────────────────────────────────────────────┤
│ UTILITY  40px  --cw-cream                                                             │
│  100% in-house manufacturing…   Talk to us [Mon–Sat 10–7]    ☎ +91 …  ⌾ WhatsApp  Track order │
│  └ GET /navigation/TOP_BAR (label, badgeText, isHighlighted)   └ GET /settings/public │  Content › Navigation · Content › Site settings
├───────────────────────────────────────────────────────────────────────────────────────┤
│ MAIN 72px  --cw-ivory                              ← container-wide 1440, gutter 40   │
│  ┌ ClearWood ┐    Furnitures ▾  New Arrivals[New]  Contract Based Work ▾              │
│  │ FURNITURES│    Home Interiors  Bulk Order  Become a Partner      🔍  ♡  ⌂  🛒       │
│  └ wordmark  ┘    └ GET /navigation/MAIN                          └ links, no counts  │  Content › Navigation
└───────────────────────────────────────────────────────────────────────────────────────┘
   sticky · condenses to 60px on scroll down · reveals on scroll up · --cw-shadow-1 when condensed
```

**Mega panel (Furnitures), opens below the main bar**

```
┌──────────────────────────────────────── 1440, --cw-porcelain, --r-md, max-h 620 ─────┐
│ ┌─ col 1 ─┐ │ col 2 … col 12  (12-column grid, each group placed by menuColumn 1–10) │
│ All        │  SOFAS            CHAIRS           TABLES           DINING              │
│ Products   │   Fabric Sofas     Accent Chairs    Coffee Tables    Dining Sets        │
│            │   Leather Sofas    Dining Chairs    Side Tables      Dining Chairs      │
│ [4:5 tile] │   … (max 8)        … (max 8)        … (max 8)        … (max 8)          │
│  BC-3      │   View all Sofas → View all Chairs→ View all …→      View all …→        │
│            │  └ group heading = root category link; children from GET /navigation/MAIN│
├────────────┴──────────────────────────────────────────────────────────────────────────┤
│  Can't find it? We build to order.                      [ Talk to our workshop ]      │  opens EnquiryForm('home-interiors')
└───────────────────────────────────────────────────────────────────────────────────────┘
   Category hrefs built from `categorySlug` → /{slug}. NEVER the item's `url` (/c/{slug}) until BC-4.
```

### 1.2 Mobile 390

```
┌──────────────── 390 ─────────────┐        drawer (88vw, max 400)
│ ANNOUNCEMENT 44px          [×]   │      ┌──────────────────────────┐
├──────────────────────────────────┤      │ [×]                      │
│ ☰   ClearWood FURNITURES   🔍 🛒 │      │ [ 🔍 Search furniture  ] │
└──────────────────────────────────┘      │ Track order              │
   60px, sticky                            │ Help · Account · Wishlist│
                                           │ ☎ Call   ⌾ WhatsApp     │
                                           ├──────────────────────────┤
                                           │ Furnitures            ›  │  drill-down,
                                           │ New Arrivals      [New]  │  52px rows,
                                           │ Contract Based Work   ›  │  back row +
                                           │ Home Interiors           │  "View all {name}"
                                           │ Bulk Order               │
                                           │ Become a Partner         │
                                           ├──────────────────────────┤
                                           │ TOP_BAR items as text    │
                                           └──────────────────────────┘
```

| Block | Data source | Admin screen | Appears after |
| --- | --- | --- | --- |
| Announcement | `GET /content/announcement` (text, link, colours, id) | `/content/announcements` | ≤ 60 s |
| Utility items | `GET /navigation/TOP_BAR` → `label`, `badgeText`, `isHighlighted`, `url` | `/content/navigation` | ≤ 300 s |
| Phone / WhatsApp / hours | `GET /settings/public` → `site.contact_phone`, `site.whatsapp_number`, `site.business_hours` | `/content/site-settings` | ≤ 300 s |
| Primary nav + mega panel | `GET /navigation/MAIN` → `label`, `type`, `categorySlug`, `leadFormKey`, `menuColumn`, `isHighlighted`, `badgeText`, `children[]` | `/content/navigation` | ≤ 300 s |
| Mega-panel feature tile | `GET /content/banners?placement=CATEGORY_TOP` → `media` | `/content/banners` | **after BC-3** |
| Mobile drawer | `GET /navigation/MOBILE` (404 today) → falls back to MAIN | `/content/navigation` | ≤ 300 s |
| Wordmark | provisional component (there is **no logo setting**) | — | n/a |
| Cart / wishlist counts | **not rendered until Prompts 09/10** | — | — |

---

## 2. Footer

### 2.1 Desktop 1440

```
┌──────────────────────── image panel, 3:2, full width ────────────────────────┐  /content/banners?placement=FOOTER → media   [BC-3; row collapses today]
└──────────────────────────────────────────────────────────────────────────────┘
┌──────────────────────── --cw-cream band, container-wide 1440, 12 cols ───────┐
│ BRAND (3)        │ SHOP (2)      │ CUSTOMER CARE(2)│ VISIT US (2) │ CONTACT (3)│
│ ClearWood        │ Sofas         │ Help Center     │ ClearWood    │ ☎ +91 …    │
│ FURNITURES       │ Chairs        │ FAQ             │ Peenya       │ ⌾ WhatsApp │
│                  │ Seating       │ Track Order     │ Bengaluru    │ ✉ care@…   │
│ • Made in our    │ Tables        │ Contact Us      │ Hours →      │ Address…   │
│   own workshop   │ Dining        │ About Us        │              │ Mon–Sat …  │
│ • Built to order │ Mattresses    │                 │ ClearWood    │ GSTIN …    │
│ • …              │ …             │ └ FOOTER_PRIMARY│ Indiranagar  │            │
│   site.usp_lines │ All Products  │   (flat today → │ Bengaluru    │ ig fb yt   │
│                  │ New Arrivals  │    one column)  │ Hours →      │ pin li     │
│ one sentence of  │ └ MAIN groups │                 │ └/content/   │ └ settings │
│ story (about-us) │               │                 │    stores    │            │
├──────────────────────────────────────────────────────────────────────────────┤
│ --cw-ink strip: © 2026 ClearWood Furnitures · Shipping & Delivery · Cancellation · Warranty · Privacy Policy · Terms · GSTIN │
│                                             └ GET /navigation/FOOTER_SECONDARY │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 2.2 Mobile 390

```
│ ClearWood FURNITURES                    │  brand block stays open
│ • Made in our own workshop  • …         │
│ one sentence of story                   │
├─────────────────────────────────────────┤
│ Shop                                 ▾  │  each column = native <details>
│ Customer care                        ▾  │
│ Visit us                             ▾  │
├─────────────────────────────────────────┤
│ ☎ +91 …   ⌾ WhatsApp   ✉ care@…         │  contact + socials stay open
│ Address · Mon–Sat 10–7 · GSTIN          │
│ ig  fb  yt  pin  li                     │
├─────────────────────────────────────────┤
│ © 2026 ClearWood · Shipping · Cancellation · Warranty · Privacy · Terms │
```

| Column | Data source | Admin screen | Appears after |
| --- | --- | --- | --- |
| Brand USP lines | `GET /settings/public` → `site.usp_lines` | **not editable in the admin** (`site-settings-form.tsx:193-205` shows a read-only preview) | ≤ 300 s |
| Brand story | `GET /content/pages/about-us` first paragraph, else `seo.default_description` | `/content/pages` | ≤ 300 s |
| Shop | `GET /navigation/MAIN` → "Furnitures" children | `/content/navigation` | ≤ 300 s |
| Customer care columns | `GET /navigation/FOOTER_PRIMARY` (top-level items **with children** become columns; a flat menu becomes one column titled with the menu `name`) | `/content/navigation` | ≤ 300 s |
| Visit us | `GET /content/stores` → `name`, `city`, `hours`, `mapsUrl` | `/content/stores` | ≤ 300 s |
| Store photos | store `images` | `/content/stores` ("Photo IDs" field) | **after BC-3** |
| Contact + socials + GSTIN | `GET /settings/public` → `site.contact_phone`, `site.whatsapp_number`, `site.support_email`, `site.address`, `site.business_hours`, `site.gstin_display`, `site.social.*` | `/content/site-settings` | ≤ 300 s |
| Image panel | `GET /content/banners?placement=FOOTER` → `media` | `/content/banners` | **after BC-3** |
| Legal row | `GET /navigation/FOOTER_SECONDARY` | `/content/navigation` | ≤ 300 s |
| Newsletter | **not rendered** — no endpoint | — | never |
| Payment logos | **not rendered** — online payment on hold | — | — |

---

## 3. Home — CMS composition (when `/content/home` returns blocks)

> **14C (2026-12-09), where this drawing is out of date:** every section starts on the header's edge (the 1440 container, D101); every set (categories, promises, badges, quotes, showrooms, social tiles, brands) fills its rows at any count (`cw-set`, D102); a category tile is always a frame with its name below; promise icons show only when every item has one; the slider's controls sit in a pill on the picture from 768 (a phone keeps the bar); the FAQ is two columns from 1024; the block the admin marks `band-dark` sits on the espresso band (D104).

```
 1440                                                          390
┌───────── HERO_SLIDER 16:9 max 640 ──────────┐   ┌─── HERO 4:5 ───┐
│ scrim ≥0.62   EYEBROW                        │   │                │
│               Display headline               │   │  image         │
│               sub                            │   ├────────────────┤
│               [Primary CTA] [Secondary]      │   │ EYEBROW        │
└──────────────────────────────────────────────┘   │ Headline       │
   slides[].mediaId ✓ / mobileMediaId ✓             │ [CTA full]     │
                                                    │ [CTA full]     │
┌──── CATEGORY_CIRCLES / tile rail (4:5) ─────┐    └────────────────┘
│  ○ Sofas  ○ Chairs  ○ Tables  ○ Dining  →   │   rail, 1.6 tiles visible
│  categoryIds → tree; icon BC-3               │
└──────────────────────────────────────────────┘
┌──── USP_STRIP  --cw-cream  4-up ─────────────┐   2×2 grid
│  ◇ Made in our workshop   ◇ Built to order   │
│  ◇ Solid wood             ◇ 3-yr warranty    │   items[].iconMediaId ✓
└──────────────────────────────────────────────┘
┌──── PRODUCT_CAROUSEL "New arrivals" ─────────┐   rail, 1.6 cards
│ [card][card][card][card]  → View all         │   4 whole cards min @1440
└──────────────────────────────────────────────┘
┌──── IMAGE_WITH_TEXT 3:2  "The workshop" ─────┐   image then text
│ [image 3:2]  │ h2 + body + CTA               │
└──────────────────────────────────────────────┘
┌──── LEAD_FORM_CTA + BANNER_SPLIT "Services" ─┐   stacked
│ [Contract Based Work] [Complete Interiors]   │
└──────────────────────────────────────────────┘
┌──── PRODUCT_GRID / FEATURED_COLLECTION ──────┐   2-col grid
│ [card][card][card][card]                     │
└──────────────────────────────────────────────┘
┌──── TRUST_BADGES / RICH_TEXT "Made to order" ┐
┌──── VIDEO_EMBED 16:9 (facade) ───────────────┐   only if a video exists
┌──── TESTIMONIALS  --cw-cream ────────────────┐   rail
┌──── STORE_LOCATOR "Visit the workshop" ──────┐
┌──── FAQ_ACCORDION ───────────────────────────┐
┌──── LEAD_FORM_CTA  --cw-cream  close ────────┐
```

| Block | Data source | Admin screen | Appears after |
| --- | --- | --- | --- |
| Every block | `GET /content/home` → `blocks[{type, config, data}]`, `?device=DESKTOP\|MOBILE` | `/content/pages` (the HOME page's builder) | ≤ 300 s |
| Hero slide media | `HERO_SLIDER` `slides[].mediaId`, `slides[].mobileMediaId` | `/content/pages` block config → media picker | ≤ 300 s (per-rendition URLs **after BC-1**) |
| Category circles | `CATEGORY_CIRCLES` `categoryIds` → hydrated categories | `/content/pages`; the categories themselves at `/catalog/categories` | ≤ 300 s; icons **after BC-3** *and* a new admin field |
| Product blocks | `PRODUCT_GRID` / `PRODUCT_CAROUSEL` / `FEATURED_COLLECTION` / `COUNTDOWN_DEAL` → `ProductCardDto[]` | `/content/pages`; products at `/catalog/products`; merchandising at `/catalog/merchandising` | ≤ 300 s |
| USP / trust | `USP_STRIP`, `TRUST_BADGES` `items[]` | `/content/pages` | ≤ 300 s |
| Story | `IMAGE_WITH_TEXT`, `BANNER_FULL`, `BANNER_SPLIT`, `RICH_TEXT` | `/content/pages` | ≤ 300 s |
| Video | `VIDEO_EMBED` `url` (YouTube/Vimeo allow-list) + `posterMediaId` | `/content/pages`; hosts at `/content/site-settings` | ≤ 300 s |
| Testimonials | `TESTIMONIALS` block, `GET /content/testimonials` | `/content/testimonials` | ≤ 300 s |
| Stores | `STORE_LOCATOR` block, `GET /content/stores` | `/content/stores` | ≤ 300 s |
| FAQs | `FAQ_ACCORDION` block, `GET /content/faqs` | `/content/faqs` | ≤ 300 s |
| Enquiry CTA | `LEAD_FORM_CTA` `leadFormKey` → `POST /enquiries` | `/content/pages`; replies at `/enquiries` | ≤ 300 s |
| `NEWSLETTER_SIGNUP` | — | — | **renders nothing** |

## 3b. Home — fallback (production today: HOME is published with zero blocks)

> **14C:** the categories are one designed set (image tiles with a quiet panel where a picture is missing, or compact text cards), filling their rows at any count.

> **Amended by the design-QA pass, 2026-10-07 (DESIGN_LANGUAGE §15, DECISIONS D21):** the hero is
> two columns (headline + CTAs | the `site.usp_lines` as a numbered list; a 2 × 2 grid on phones),
> which replaces the "Why ClearWood" strip; "Shop by category" lists the shelf roots (not
> NEW_ARRIVALS or SERVICE) as compact text cards until one has an image (then 4:5 tiles, each
> without an image keeping its typographic tile: DECISIONS D22, 2026-11-12); New arrivals and
> Best sellers are one-row rails (4 / 3 / 2.2 visible).

```
┌──── typographic hero, --cw-cream, no image ──────────────────────────────────┐
│  MADE IN OUR OWN WORKSHOP                    ← first site.usp_lines entry     │
│  Solid wood furniture made in our own        ← /content/home seo.description  │
│  Bengaluru workshop.                                                          │
│  [ Shop all furniture ]  [ Talk to our workshop ]                             │
└───────────────────────────────────────────────────────────────────────────────┘
┌──── Shop by category — 4:5 typographic tiles from /catalog/categories/tree ───┐
┌──── Why ClearWood — site.usp_lines as a 4-up strip ──────────────────────────┐
┌──── New arrivals — /catalog/new-arrivals (hidden when empty) ────────────────┐
┌──── Best sellers — /catalog/best-sellers (hidden when empty) ────────────────┐
┌──── Services — Contract Based Work + Complete Interior Solutions, from tree ─┐
┌──── Questions — /content/faqs?visibility=GLOBAL ─────────────────────────────┐
┌──── Enquiry close — EnquiryForm('home-interiors') ───────────────────────────┐
```

Testimonials and stores are **omitted from the fallback** until the owner confirms they are real.
Every rail hides itself when its endpoint returns zero items. Nothing is invented.

---

## 4. Category / listing — `/{categorySlug}`

> **14C, where this drawing is out of date:** the header is one band (D105): the banner, when there is one, above a cream panel holding the eyebrow, the h1 with its count, the description (clamped behind "Read more" past 180 characters) and the sub-categories as chips at every width (no tile rail; the h1 is no longer on a scrim). Card rows carry no reserved blank line. The price histogram draws only from four buckets. "Related categories" is a section heading over compact category cards in a designed set.

> **Amended by Prompt 05 (owner and lead decision, 2026-09-30; built 2026-11-30, DECISIONS
> D27–D28):** below 768 px (and at every width when no sub-category has an image) the
> sub-categories are a compact, scroll-snapped chip rail (a 40 px round thumbnail when an image
> exists, the name and the count), never empty 4:5 frames; the category description is **plain
> text** (an admin textarea), rendered as paragraphs, collapsed after about six lines.

### 4.1 Desktop 1440

```
Home › Sofas                                                   ← breadcrumbs (tree)
┌──────────── banner 24:7 (BC-3) or a --cw-cream band ─────────────────────────┐
│  SOFAS                                     ← h1, Fraunces --t-h1             │
│  category.description (≤68ch)                                                 │
└───────────────────────────────────────────────────────────────────────────────┘
┌── sub-category tiles 4:5 rail (landing.children) ────────────────────────────┐
│ [Fabric][Leather][Sectional][Sofa cum bed] →                                  │
└───────────────────────────────────────────────────────────────────────────────┘
┌ 264 rail ┬──────────────────── grid area ──────────────────────────────────┐
│ Hide     │ [Hide filters]      Showing 24 of 132      [Sort: Newest ⌄] 56px │
│ filters  │ ⓧ Colour: Walnut   ⓧ ₹20k–₹60k   Clear all                       │
│          ├───────────────────────────────────────────────────────────────── │
│ Colour ▾ │ ┌322──┐ ┌322──┐ ┌322──┐ ┌322──┐    ← 4 cols, gap 24, image 1:1   │
│ ● ● ● ●  │ │     │ │     │ │     │ │     │                                   │
│ Wood ▾   │ └─────┘ └─────┘ └─────┘ └─────┘                                   │
│ ☐ Teak 12│ ┌─────┐ ┌─────┐ ┌ promo┐ ┌─────┐  ← one-slot promo tile (BC-3)   │
│ ☐ Oak  8 │ │     │ │     │ │ tile │ │     │     or an enquiry card           │
│ Price ▾  │ └─────┘ └─────┘ └──────┘ └─────┘                                  │
│ ▁▃▅▇▅▃▁  │                    [ Show more ]                                  │
│ ₹__ ₹__  │                                                                   │
│ Avail. ▾ │                                                                   │
│ Flags ▾  │                                                                   │
└──────────┴───────────────────────────────────────────────────────────────────┘
┌──── category description (plain text from the API, collapsed after ~6 lines) ┐
┌──── FAQ accordion — /content/faqs?categorySlug= ─────────────────────────────┐
┌──── sibling categories as text links (internal linking) ─────────────────────┐
```

### 4.2 Mobile 390

```
Home › Sofas
┌─ banner 4:5 or cream band ─┐
│  SOFAS                     │
│  description               │
└────────────────────────────┘
[Fabric][Leather][Sect…] →      4:5 tile rail
┌────────────────────────────┐
│ [Filters (2)]  132  [Sort ⌄]│  toolbar 56px, sticky
│ ⓧ Walnut  ⓧ ₹20k–60k  Clear │
├─────────────┬──────────────┤
│ ┌171──┐     │ ┌171──┐      │  2 cols, gap 16
│ │     │     │ │     │      │
│ └─────┘     │ └─────┘      │
└─────────────┴──────────────┘
         [ Show more ]
                                 filter bottom sheet:
                                 ┌──── min(88dvh,720) ────┐
                                 │ ═══ Filters   Clear all │
                                 │ Colour            ▾     │
                                 │ Wood type         ▾     │
                                 │ Price             ▾     │
                                 │ Availability      ▾     │
                                 ├─────────────────────────┤
                                 │ [ Show 132 products ]   │
                                 └─────────────────────────┘
```

| Block | Data source | Admin screen | Appears after |
| --- | --- | --- | --- |
| Breadcrumbs, name, description, SEO | `GET /catalog/categories/{slug}/landing` | `/catalog/categories` | ≤ 60 s |
| Banner | landing `bannerMedia` / `mobileBannerMedia`, or `GET /content/banners?placement=CATEGORY_TOP` | `/content/banners`; **no category media field exists in the admin today** | **after BC-3** (+ a new admin field) |
| Sub-category tiles | landing `children[]` | `/catalog/categories` | ≤ 60 s |
| Products, facets, sorts, count | `GET /catalog/products?categorySlug=…` → `items`, `facets`, `appliedFilters`, `availableSorts`, `meta.total` | `/catalog/products`, `/catalog/attributes` (which attributes are filterable), `/catalog/inventory` | ≤ 60 s |
| Curated order | `sort=CURATED` | `/catalog/categories` → Products tab | ≤ 60 s |
| Merchandising flags / badges | card `badges`, `isNewArrival`, `isFeatured`, `isBestSeller` | `/catalog/merchandising`, `/catalog/products` | ≤ 60 s |
| Price and savings | card `pricePaise`, `compareAtPricePaise`, `savings*`, `priceNote` | `/pricing/price-rules`, `/pricing/discount-rules`, `/pricing/tax` | ≤ 60 s |
| In-grid promo tile | `GET /content/banners?placement=CATEGORY_TOP` → `media` | `/content/banners` | **after BC-3** |
| Category FAQ | `GET /content/faqs?categorySlug=` | `/content/faqs` | ≤ 300 s |

**Category kinds** (`kind` on the landing):

| Kind | Page |
| --- | --- |
| `SERVICE` (Contract Based Work) | **no grid**: banner, description, children as service tiles, then `EnquiryForm(leadFormKey)` and contact options |
| `INTERIOR_SOLUTION` (rooms) | grid + an enquiry panel when `leadFormKey` is set |
| `MAKE_YOUR_OWN` | grid + a "want it your way?" panel (WhatsApp + phone from settings) |
| `STANDARD`, `ALL`, `NEW_ARRIVALS`, `SPECIAL_COLLECTION` | the ordinary listing above |

---

## 5. PDP — `/products/{slug}`

> **14C, where this drawing is out of date:** the gallery's frames take the piece's own proportions (its first photo's, held 4:5 … 3:2), not 4:3; the assurance block (workshop, warranty, assembly, each from its field) sits right under "Add to cart", before the delivery check; the made-to-order notice says "Made to your order"; the dimension drawing sits beside the measurements at 24 rem.

### 5.1 Desktop 1440

```
Home › Sofas › Fabric Sofas › Kabir 3-Seater          ← breadcrumbs[] (link the LAST segment)
┌──── gallery 58% (sticky) ─────────┬──── purchase panel 38% (sticky) ────────┐
│ ┌──┐ ┌──────────────────────────┐ │ [New] [Bestseller]                      │
│ │▣ │ │                          │ │ Kabir 3-Seater Sofa      ← h1 Fraunces  │
│ ├──┤ │      4:3  `contain`      │ │ Slim-arm fabric sofa in solid teak      │
│ │▢ │ │      on --cw-oat         │ │                                          │
│ ├──┤ │      cursor: zoom-in     │ │ ₹45,999   ₹54,999   16% off              │
│ │▢ │ └──────────────────────────┘ │ Inclusive of all taxes · priceNote       │
│ ├──┤ ┌──────────┐┌──────────┐     │                                          │
│ │▢ │ │  4:3     ││  4:3     │     │ Colour            4 options              │
│ └──┘ └──────────┘└──────────┘     │ Walnut  ● ● ● ○                          │
│  thumbs (≥1280)                   │ Warm mid-brown, oil finish ← description │
│                                   │                                          │
│                                   │ Fabric            3 options              │
│                                   │ [Linen] [Chenille] [Velvet +₹2,000]      │
│                                   │                                          │
│                                   │ ┃ Made in our workshop, to your order    │
│                                   │ ┃ Ready to ship in about 21 days.        │
│                                   │ ┃ manufacturingNote · Cancellation →     │
│                                   │                                          │
│                                   │ Qty [ − 1 + ]                            │
│                                   │ [      Add to cart      ]  [ ♡ ]         │
│                                   │ Pincode [______] Check → ETA, ₹, message │
│                                   │ ── Want it different? Talk to our        │
│                                   │    workshop → WhatsApp · Call            │
│                                   │ 3-year warranty · Made in-house · Assembly│
└───────────────────────────────────┴──────────────────────────────────────────┘
┌──── accordions (native <details>), container 1280 ───────────────────────────┐
│ ▾ Description          plain text → paragraphs, NEVER HTML                    │
│ ▸ Specifications       specs[{groupName, items[{label,value,unit}]}]          │
│ ▾ Dimensions           mm → cm + inches, seat height, weight, DIMENSION_SHEET │
│ ▸ Materials & care     careInstructions (plain text)                          │
│ ▸ Made in our workshop manufacturingNote (plain text)                         │
│ ▸ Delivery & warranty  warrantyMonths, delivery.message, cancellation link    │
│ ▸ Questions            /content/faqs?productSlug=                             │
└───────────────────────────────────────────────────────────────────────────────┘
┌──── Complete the look · Similar · You may also like (lazy rails) ────────────┐
┌──── Recently viewed ─────────────────────────────────────────────────────────┐
```

### 5.2 Mobile 390

```
┌──────── 390 full-bleed gallery ────────┐
│  ◀ swipe · scroll-snap · 4:3      3/8  │
└────────────────────────────────────────┘
 [New]
 Kabir 3-Seater Sofa
 ₹45,999  ₹54,999  16% off
 Colour  4 options   ● ● ● ○
 Fabric  3 options   [Linen][Chenille][Velvet]
 ┃ Made in our workshop, to your order
 ┃ Ready to ship in about 21 days.
 Qty [ − 1 + ]
 [        Add to cart        ]
 Pincode [______] [Check]
 ▾ Description  ▸ Specifications  ▾ Dimensions …
 rails…
┌────────────────────────────────────────┐
│ ₹45,999        [   Add to cart   ]     │  sticky bottom bar, 68px + safe area
└────────────────────────────────────────┘   WhatsApp FAB sits above it
```

| Block | Data source | Admin screen | Appears after |
| --- | --- | --- | --- |
| Everything textual | `GET /catalog/products/{slug}` | `/catalog/products` → General / Fulfilment / SEO tabs | ≤ 120 s |
| Gallery with roles, variant scoping | `GET /catalog/products/{slug}/gallery` | `/catalog/products` → Media tab (roles PRIMARY, HOVER, GALLERY, LIFESTYLE, DIMENSION_SHEET, THREE_SIXTY, VIDEO) | ≤ 120 s |
| Options and availability | `GET /catalog/products/{slug}/options`, PDP `options.combinations` | `/catalog/products` → Variants; `/catalog/attributes` | ≤ 120 s |
| Live price for a selection | `GET /catalog/products/{slug}/price` | `/pricing/*` | live |
| Wood-finish swatch images | option `swatchImage` | **no admin field exists** (attribute values can set `colorHex` only) | **after BC-3 + a new admin field** |
| Delivery ETA | `GET /shipping/serviceability/{pincode}` | `/pricing/delivery` | live |
| Product FAQs | `GET /content/faqs?productSlug=` | `/content/faqs` | ≤ 300 s |
| Related rails | PDP `related`, `relationGroups` | `/catalog/products` → Relations | ≤ 120 s |
| View beacon | `POST /catalog/products/{slug}/view` (`sendBeacon`, once, 429 ignored) | `/search/insights` | — |
| JSON-LD | PDP `jsonLd` (relative URLs made absolute) | — | ≤ 120 s |
| PDP promo | `GET /content/banners?placement=PDP_SIDEBAR` | `/content/banners` | **after BC-3** |

---

## 6. Search — `/search?q=`

```
1440                                                   390
┌── Results for "teak dining table" ──────────────┐   ┌────────────────────┐
│ Also showing results for: teakwood ← expandedTerms│  │ ← [teak dining…]   │ full-screen
│ [Dining ›] [Tables ›] [Teak Collection ›]       │   │ Suggestions grouped│ overlay
│  ← matched categories / collections as chips    │   │ by type            │
├── 264 rail ──┬──────────────────────────────────┤   └────────────────────┘
│ same facets  │ Showing 18 of 18   [Sort ⌄]      │
│              │ [card][card][card][card]         │   2-col grid
└──────────────┴──────────────────────────────────┘
zero results → spelling hint · root categories as chips · enquiry CTA · WhatsApp
```

`GET /search`, `GET /search/suggest` (typeahead: combobox, `aria-activedescendant`, 200 ms debounce,
≥ 2 characters, stale requests aborted, grouped by `type`), `POST /search/click`.
Admin: `/search/synonyms`, `/search/insights`, `/search/index`. **`noindex, follow`**; never
prefetched and never rendered for bots (`/search` logs `req.ip`).

---

## 7. Cart — `/cart`

```
1440                                                     390
┌── Your cart (3 items) ─────────┬── Summary (sticky) ──┐  lines stacked,
│ ⚠ Issues: 1 item's price changed│ Subtotal    ₹1,23,997│  summary last,
│   [ Update cart ]  ← validate?autoFix                  │  sticky
│ ┌1:1┐ Kabir 3-Seater Sofa       │ Discount     −₹4,000 │  [Checkout] bar
│ │   │ Walnut · Linen            │ Delivery      ₹1,200 │
│ └───┘ Made to order · ~21 days  │ Tax        included  │
│       [−1+]  ₹45,999  Save ♡ ✕  │ ───────────────────  │
│ ┌1:1┐ …                         │ Total     ₹1,21,197  │
│                                 │ Coupon [______][Apply]│
│ Saved for later                 │ Pincode [_____][Check]│
│                                 │ [   Checkout   ]      │
└─────────────────────────────────┴───────────────────────┘
┌── CART_PROMO banner (BC-3) ─────────────────────────────┐
```

`GET /cart`, `POST /cart/items` (Idempotency-Key), `PATCH|DELETE /cart/items/{lineId}`,
`POST /cart/validate?autoFix`, `POST|DELETE /cart/coupon`, `PUT /cart/pincode`,
`POST /cart/items/{lineId}/save-for-later` · `/move-to-wishlist`, `GET /cart/summary`,
`POST /cart/merge`. The summary is rendered **only** from `breakdown`; the storefront never adds up
a total. Admin: `/pricing/coupons`, `/pricing/delivery`, `/carts`.

---

## 8. Checkout — `/checkout` (high level)

```
┌─ 1 Contact ────────────────────────────────┬── Order summary (sticky) ──┐
│ email / phone, or sign in                  │ lines (compact, 1:1 thumbs)│
├─ 2 Delivery address ───────────────────────┤ breakdown, verbatim        │
│ saved addresses (≤20) · new · pincode auto │ Total                      │
├─ 3 Review ─────────────────────────────────┤ [ Place order ]            │
│ items, lead times, notes, gift message     │                            │
├─ 4 Payment ────────────────────────────────┤                            │
│ ONLY session.methods[] with isAvailable    │                            │
│ · today: Cash on delivery                  │                            │
│ · over the COD cap → NO method available:  │                            │
│   "We'll complete this order with you."    │                            │
│   [ WhatsApp ] [ Call ] [ Bulk-order form ]│                            │
└────────────────────────────────────────────┴────────────────────────────┘
```

`POST /checkout/init` → `GET|PATCH /checkout/{sessionId}` → `POST /checkout/{sessionId}/place`
(Idempotency-Key, **no amount in the body**) → `/checkout/confirmation?order=`.
`POST /checkout/verify` is called **only** when the session advertises RAZORPAY as available.
409 `PRICE_CHANGED` returns the shopper to Review with the new breakdown. Admin: `/orders`,
`/pricing/delivery`. The COD cap is an **environment value** — not editable in the admin.

> **As built (Prompt 11, DECISIONS D58–D61)**: two pages and a confirmation, each with its own
> address so every step works without JavaScript: `/checkout` (contact, delivery, billing, note),
> `/checkout/{sessionId}` (review, payment, Place order) and
> `/checkout/{sessionId}/placed?order=` (BC-30); tracking at `/track-order`. Details always call
> init (never PATCH, BC-33); RAZORPAY is never rendered; the bulk-order form waits for BC-35.

---

## 9. Account — `/account/*` (high level)

> **14C:** an order's progress is a timeline: a hairline, a dot for each step, the latest step's dot in walnut and its words at body size.

```
┌ sidebar (≥1024) ──┬──────────────────────────────────────┐
│ Profile           │ Orders                               │
│ Orders            │ ┌ CW/2026-27/000001  ·  12 Oct  ·  ₹… │
│ Addresses         │ │ [1:1][1:1]  Processing   [ View ]  │
│ Wishlist          │ └────────────────────────────────────┘
│ Security          │ detail → timeline · shipments ·      │
│ Sign out          │ invoice · cancel (409 handled)       │
└───────────────────┴──────────────────────────────────────┘
mobile: the sidebar becomes a list page at /account
```

`/auth/*`, `/me/addresses*`, `/me/orders*` (order numbers contain `/` → `%2F` in API paths, a
catch-all route in the app). OTP and forgot-password appear **only** when `GET /version`
`drivers.otp` / `drivers.mail` are not `log`. Returns routes are frozen and are never called.
Admin: `/orders`, `/orders/shipments`, `/system/users`.

---

## 10. Content pages, FAQ, help, stores, lead forms

| Route | Rendering | Data | Admin | Notes |
| --- | --- | --- | --- | --- |
| `/{pageSlug}` | server, 300 s | `GET /content/pages/{slug}` → blocks + SEO | `/content/pages` | RICH_TEXT and CUSTOM_HTML are **re-sanitised on the server** with the backend allow-list |
| `/faq` | server, 300 s | `GET /content/faqs`, `GET /content/faq-categories` | `/content/faqs` | native `<details>`; `POST /content/faqs/{id}/helpful` |
| `/help`, `/help/{categorySlug}`, `/help/articles/{slug}` | server, 300 s | `GET /content/help*` | `/content/help-centre` | article bodies drop iframes; sticky sub-nav (Globus pattern) |
| `/stores` | server, 300 s | `GET /content/stores` | `/content/stores` | rendered **only** once the owner confirms the 3 seeded stores are real |
| `/collections`, `/collections/{slug}` | server, 300/60 s | `GET /catalog/collections*` | `/catalog/collections` | list is typographic until BC-3 |
| `/track-order` | shell + client | `POST /orders/track`, `GET /track/shipments/{awb}` | `/orders/shipments` | city-level data only for guests |
| lead-form pages | dialog / inline | `POST /enquiries` | `/enquiries`, `/enquiries/contract-work` | honeypot `website`; **no file upload** |

---

## 11. Final Section Support Matrix

Changes from the pre-filled matrix are marked **(changed)** with the evidence.

| Section | Backend support | Owner can set it in the admin? | Data source | Image source |
| --- | --- | --- | --- | --- |
| Announcement bar | YES | YES — `/content/announcements` | `GET /content/announcement` | — |
| Utility bar | YES | YES — `/content/navigation`, `/content/site-settings` | `GET /navigation/TOP_BAR` + `GET /settings/public` | — |
| Mega menu | YES | YES — `/content/navigation` | `GET /navigation/MAIN` | nav item `iconMediaId` **is settable** (`menu-item-dialog.tsx:200`) but the public DTO returns an **ID only** → renders **after BC-3** **(changed)** |
| Hero | YES (`HERO_SLIDER`) / typographic fallback | YES — `/content/pages` | `GET /content/home` | slide media ✓ (per-rendition URLs **after BC-1**) |
| Category discovery | YES (`CATEGORY_CIRCLES`; fallback: tree roots) | Block: YES. **Category icon: NO** — the category editor has no media field **(changed)** | block `data` / `GET /catalog/categories/tree` | block-hydrated icons need BC-3 *and* a new admin field |
| New / featured / best sellers / deals | YES | YES — `/content/pages`, `/catalog/merchandising` | `PRODUCT_CAROUSEL`, `PRODUCT_GRID`, `FEATURED_COLLECTION`; `GET /catalog/new-arrivals`, `/catalog/featured`, `/catalog/best-sellers`, `/catalog/deals` **(changed: `/catalog/deals` exists too)** | card PRIMARY ✓; hover **after BC-2** |
| Editorial / workshop story | YES | YES — `/content/pages` | `IMAGE_WITH_TEXT`, `BANNER_FULL`, `BANNER_SPLIT`, `RICH_TEXT` | ✓ |
| Collections | YES | List and detail pages: YES — `/catalog/collections`. **Collection image and banner: NO** — no media field in the collection form **(changed)** | `FEATURED_COLLECTION`; `GET /catalog/collections` | **after BC-3 + a new admin field** |
| Why ClearWood | YES | Block: YES. **`site.usp_lines`: NO** — read-only preview in `/content/site-settings` **(changed)** | `USP_STRIP`, `TRUST_BADGES`, `site.usp_lines` | icons ✓ |
| Services / consultation | YES | YES — `/content/pages`, `/content/navigation`, `/catalog/categories` (`leadFormKey`) | `LEAD_FORM_CTA`, MAIN lead-form items, SERVICE category, `POST /enquiries` | block media ✓ |
| Shop by room | YES | YES — `/catalog/categories` | Complete Interior Solutions children (tree) | **after BC-3 + a new admin field** |
| Video | YES (only if ClearWood has videos) | YES — `/content/pages` | `VIDEO_EMBED` | poster ✓ |
| Testimonials | YES (**8 seeded**, owner must confirm they are real) | YES — `/content/testimonials` | `TESTIMONIALS`, `GET /content/testimonials` | avatar ✓ (MediaField in the dialog; hydrated inside the block) |
| Instagram-style grid | YES | YES — `/content/pages` | `INSTAGRAM_GRID` | ✓ |
| Stores | YES (**3 seeded**, not 2 **(changed)**) | YES — `/content/stores` (photos via a raw "Photo IDs" field) | `STORE_LOCATOR`, `GET /content/stores` | **after BC-3** |
| FAQ / help centre | YES | YES — `/content/faqs`, `/content/help-centre` | `FAQ_ACCORDION`, `GET /content/faqs`, `/content/faq-categories`, `/content/help*` | — |
| Footer image panel | AFTER BC-3 | YES — `/content/banners` | `GET /content/banners?placement=FOOTER` | banner media |
| Category hero banner | AFTER BC-3 | **Partly**: `/content/banners` (`CATEGORY_TOP`) YES; the category's own `bannerMedia` NO **(changed)** | landing `bannerMedia`, `CATEGORY_TOP` banners | — |
| PDP promo / cart promo | AFTER BC-3 | YES — `/content/banners` | `PDP_SIDEBAR` / `CART_PROMO` placements | — |
| Wood-finish swatch images | AFTER BC-3 | **NO** — attribute values can set `colorHex` only **(changed, new row)** | option/facet `swatchMediaId` | — |
| Made-to-order notice | YES **(new row)** | YES — `/catalog/products` (Fulfilment tab: `isMadeToOrder`, `leadTimeDays`, `manufacturingNote`) | PDP + `ProductCardDto` | — |
| Default OG image | AFTER BC-3 | YES — `/content/site-settings` ("Default sharing image") **(changed: it IS settable)** | `seo.og_default_media_id` | — |
| Newsletter | **NO** | (`site.newsletter_enabled` exists and is ignored) | — | — |
| Reviews / ratings | **NO** (`ratingCount` is 0 in production) | — | — | — |
| Brand wall | not applicable (single brand) | `/catalog/brands` | `BRAND_STRIP` exists; omitted unless the owner asks | — |
| Payment logos | **NO** — online payment on hold | — | — | — |
| Returns UI | **NO** — routes frozen (404) | — | — | — |
| File upload on enquiries | **NO** — no field in `enquiryCreateSchema` | — | — | — |
