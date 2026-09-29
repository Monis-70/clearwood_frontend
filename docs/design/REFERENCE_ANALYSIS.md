# REFERENCE_ANALYSIS — what four live furniture sites taught ClearWood

> Produced by Prompt 01. Every observation names the capture it came from; raw notes and numbers
> are in `.research/NOTES.md` (git-ignored, never published). No asset, image, icon, font, colour
> value or sentence of copy is taken from any reference: only principles.
>
> Method: exact-viewport Playwright captures (Edge channel) + a DOM geometry dump per page, so
> every pixel figure below is read from the live DOM, not estimated. Image viewing was budgeted
> (2 contact sheets) — see `.research/NOTES.md` "Image-view budget".

## 1. Pages visited and access status

| Site | Page | URL | Widths | Status |
| --- | --- | --- | --- | --- |
| Globus (PRIMARY) | Home | `https://globus-china.com/` | 1440, 820, 390 | 200 |
| Globus | Store index | `/store` | 1440, 820, 390 | 200 |
| Globus | Category | `/store/armchairs-and-sofas` | 1440, 820, 390 | 200 |
| Globus | Product | `/products/104140` | 1440, 390 | 200 |
| Globus | Service | `/services/furniture-tour` | 1440, 390 | 200 |
| Globus | Service | `/services/kitchens` | 1440, 390 | 200 |
| Globus | Lookbook | `/interiors` | 1440, 390 | 200 |
| Globus | About | `/about-us` | 1440, 390 | 200 |
| Globus | Delivery | `/work-conditions/delivery` | 1440, 390 | 200 |
| Globus | Contact | `/contact-us` | 1440, 390 | 200 |
| Globus | Catalog mega panel, Services menu, footer, mobile menu, scrolled header | interaction captures | 1440, 390 | 200 |
| West Elm | Home | `https://www.westelm.com/` | 1440, 820, 390 | 200 |
| West Elm | Furniture mega menu, mobile drawer | interaction captures | 1440, 390 | 200 |
| West Elm | `/shop/furniture/` and every category / product page | — | 1440, 820, 390 | **403 "Restricted Access"** |
| Castlery | All products | `/us/all-products` | 1440, 820, 390 | 200 |
| Castlery | Category | `/us/sofas` | 1440, 390 | 200 |
| Castlery | PDP | `/us/products/owen-ii-sofa` | 1440, 390 | 200 |
| Goodee | Collection | `/collections/furniture` | 1440, 820, 390 | 200 |
| Goodee | PDP | `/collections/furniture/products/skagerak-cutter-bench` | 1440, 390 | 200 |

**BLOCKED**: West Elm's category, listing and product pages answer **403 "Restricted Access"** from
this machine (geo restriction; the home page and the mega menu render normally, and an in-session
click-through from the home page still returned 403). The card-hover, swatch, options and PDP
lessons therefore come from **Castlery and Goodee**, both of which loaded completely. No page was
described that was not observed.

**Overlays seen** (recorded because they hid content in the captures): West Elm showed an India
geo-redirect prompt *and* an email-signup modal over its hero; Goodee showed a 10 %-off teaser;
Castlery showed a dismissible teaser and, at 390, a subscriber modal that survived dismissal.

## 2. REFERENCE · WHAT WE LEARNED · WHAT WE WILL ADAPT · WHAT WE WILL NOT COPY

| Reference | What we learned | What we will adapt | What we will NOT copy |
| --- | --- | --- | --- |
| **Globus — footer** (`home-footer-1440.json`: x24 y8000 w1392 h308, 5 columns at pitch 285 px, 21 links, 5 social icons, address + opening hours) | A complete footer is a **map of the company**, not a link dump: four *themed* groups ("What to Explore", "How It Works", "Find Furniture", "Contacts") plus a brand/contact column, all visible at once on desktop. | The same shape, entirely data-driven: FOOTER_PRIMARY groups + a "Shop" column from the MAIN groups + a contact column from `/settings/public` + a stores teaser + socials + a legal row from FOOTER_SECONDARY. Mobile collapses each group into an accordion, exactly as Globus does. | Their group names and links (they describe a sourcing agency, not a manufacturer). "Reviews" and "Brands" have no ClearWood equivalent. |
| **Globus — home sequence** (H2s at y74, 948, 1620, 3377, 6327; sections 670–950 px apart) | The page argues in order: **hook → where do I start → why trust us → what we do → proof → conversion**, with a wide rhythm (≈ 140 px section padding) that keeps a long page calm. | The same argument, retold as a manufacturer: hero → shop by category → made in our workshop → services & rooms → new arrivals/best sellers → proof → enquiry. | Their "274 manufacturers / brand replicas" story. ClearWood makes everything itself; the equivalent claim is "one workshop, every piece" and it must come from CMS copy, never from code. |
| **Globus — category tiles** (332×408, ratio **0.811 ≈ 4:5**, pitch 354 at 1440; 232×288 same ratio at 390 with 1.6 tiles showing) | A **portrait** tile suits a *room or category* picture, and showing 1.6 tiles on mobile is what tells the user the rail scrolls. | 4:5 portrait tiles for category discovery, with a deliberate partial tile on mobile. Labels below the image, never over it. | Their `object-fit: fill` (it distorts). We use `cover` + focal point. |
| **Globus — catalog mega panel** (1440 wide, 3646 px tall, a horizontal root rail at y152 then grouped 8-column link rows at y312/y356, y571/y615, ending in "Request quote" + "Ask a Question") | With ~300 links a **grouped, scrollable panel** beats a 4-column mega menu — and ending the panel with a *conversation* CTA converts browsers who cannot find their piece. | A grouped panel laid out by `menuColumn`, with a "Talk to our workshop" enquiry CTA at its foot. | Their unbounded height (3646 px) and their duplicate root rail. ClearWood truncates each group to 8 children + "View all". |
| **Globus — listing** (H1 "Luxury Sofas & Armchairs **5417 products**"; sticky 260 px rail with counted facets; 4-col grid, 256² cards; an in-grid 1116×352 "personal manager" banner; a per-category FAQ accordion) | Counted facets, a sticky rail and an **in-grid human CTA** make a very large catalogue feel handled rather than dumped. A per-category FAQ turns a listing into a page that can rank. | Sticky left rail with counted facets; an in-grid enquiry card; a category FAQ from `/content/faqs`. | Putting the product count inside the `h1` (it ruins the heading for SEO and screen readers). ClearWood puts `meta.total` in the toolbar. |
| **Globus — PDP** (sticky 940 px gallery, 824² main image, 100² thumbnail rail, H1 only **24 px**; "Customize this product" button; mobile sticky bar with price + "Add to order") | Let the **photograph** be the page and keep the title quiet. A visible *customise* route is essential when much of the range is made to order. | A restrained PDP title, a large gallery, a persistent "Customise / talk to the workshop" action driven by `allowCustomization`, and a mobile sticky buy bar. | A 24 px `h1` (too quiet for SEO and hierarchy — we use 28–32 px) and their "Similar" visual-search pill (no such endpoint). |
| **Globus — enquiry** (the same 4-field form on every page: name, contact, optional message, **file attachment**, consent line under the button) | Repeating **one** short lead form everywhere, with a consent line, is the highest-value conversion element on a made-to-order site. | One `EnquiryForm` reused by the menu lead forms, SERVICE categories, LEAD_FORM_CTA blocks and the contact page. | The **file attachment** — `POST /enquiries` has no upload field, so the control would be a lie (RULES §3.3). |
| **West Elm — home header** (static header **177 px** tall: sister-brand bar → search + centred wordmark + 5 icons → a **17-item** category row) | A very tall permanent header buys discoverability but costs the fold; 17 top-level items is past the point where anyone reads them. | A **utility bar + main bar** (≈ 40 + 72 px), with the catalogue behind **one** "Furnitures" trigger instead of 17 items. | The height, the sister-brand bar, and the two modals that covered their own hero. |
| **West Elm — mobile drawer** (~320 px, icon shortcuts for Favorites / Registry / Track Order / My Store, then an uppercase category list with chevrons that drills down) | Put the **tasks** (track order, store, wishlist) at the top of the drawer and the **taxonomy** below it, as a drill-down rather than nested accordions. | Exactly this order in the mobile drawer: search → account/track order/help/phone/WhatsApp → drill-down categories. | Uppercase link lists (hurts readability) and a Registry (no such feature). |
| **Castlery — palette** (page background **cream `#FBF9F4`**, text a deep warm plum `#3C101E`, one orange accent, a brown footer band; no card borders, no shadows) | A **cream page with warm dark text and a single accent** reads as premium, not as beige wallpaper — provided nothing else is tinted. | Direct confirmation of ClearWood's fixed palette (RULES §7). Cards get **no border and no shadow**; only the image panel is tinted. | Their hues. Ours are fixed by RULES §7. |
| **Castlery — section headings** (14 px uppercase, letter-spacing 2.8 px ≈ 0.2 em, with an 18 px serif line beneath) | An **eyebrow used as the section heading** keeps a long commercial page quiet while still marking structure. | An eyebrow + display-serif pair for every section heading. | 14 px as the only heading (it is too small to be the accessible heading; ours is an eyebrow *above* a real `h2`). |
| **Castlery — listing** (sticky 224 px rail with a "HIDE FILTERS" toggle and ~18 facet groups; 4-col grid, card image **264×264, 1:1, `object-fit: contain`**, pitch 280; squircle swatches 32 px on the card; toolbar = filters left, sort right) | A **1:1 card frame with the product letter-boxed onto a tinted panel** copes with a sofa and a wardrobe in the same grid. A collapsible rail lets a deep facet set exist without dominating. | 1:1 card frame on an oat panel; a collapsible desktop rail; swatches on the card; a one-line toolbar. | Their "QUICKSHIP TO 90024" postcode-in-the-rail (our serviceability check belongs on the PDP and cart), and per-card postcode logic. |
| **Castlery — PDP options** (each group is a label + **"6 configurations available"** on the same line + the current value + **its dimensions** + chips/thumbnails; "Material" adds a per-option **"Estimate arrival: Oct 12 – Oct 19"**, "View fabric details" and "Get free swatches") | Telling the shopper **how many options exist**, **what the current one measures** and **when it would arrive** removes the three questions that otherwise become a support email. | The same three facts, all of which ClearWood already returns: `options.attributes[].values.length`, `dimensions`, and `leadTimeDays` / `delivery.message`. `values[].description` becomes the helper text. | "Get free swatches" (no such fulfilment) and the Affirm/instalment row (no such payment). |
| **Castlery — PDP structure** (two sticky columns 880 / 480 px; stacked gallery grid 880×704 then 432×346 pairs; accordions under the CTA; a fixed in-page tab bar; then editorial features and three product rails) | A **stacked gallery grid** shows more of a large object than a thumbnail rail, and moving the detail into accordions below the CTA keeps the buy decision above the fold. | A hybrid gallery (stacked grid on desktop, swipe on mobile) and accordions under the purchase panel. | The fixed in-page tab bar (a second sticky element fights the header) and the reviews tab (no review system). |
| **Goodee — toolbar** ("Filter ⌄" · **"124 products"** · "Sort ⌄" on one line under the banner) | Putting the **result count between the two controls** answers "did my filter work?" in the place the eye already is. | The same three-part toolbar, with the count from `meta.total`. | Their off-canvas-only filter at desktop width (a drawer wastes the 1440 px we have). |
| **Goodee — facets** (a 303 px panel: Brand · Price · Product Type · Exclusively at GOODEE · Reviews · Causes · Country of Origin · Continent of Origin · Sort by; **every value carries a count**) | Facets that mix **attributes, flags and provenance** work as long as each value shows its count. | Our `FACET_KINDS` (ATTRIBUTE, BRAND, PRICE, AVAILABILITY, RATING, FLAG) map one-for-one, and `FacetValueDto.count` / `.disabled` already exist. | Reviews and "Causes" facets (no data), and folding **sort** into the filter panel (it hides sort from keyboard users on desktop). |
| **Goodee — card** (436×436 1:1 `contain`, in-situ photography, heart top-right, badges top-left, then **maker → name → price → rating → swatches**, with prev/next arrows on the image) | Naming the **maker first** frames the product as authored. A very large card is affordable when the catalogue is small. | The eyebrow line above the name (for ClearWood it is the primary category; `manufacturedInHouse` supplies the "made by us" claim). | Per-card image carousels (they cost a fetch per card and break the request budget), the rating row (`ratingCount` is always 0) and 3-up card sizing (it exceeds the 640 px MEDIUM rendition — see DECISIONS D1). |
| **Goodee — in-grid promo tile** (a flat mustard "Decor 20 % off — Limited time · SHOP DECOR" panel occupying one normal card slot) | Merchandising can sit **inside** the grid without breaking rhythm if it takes exactly one card slot. | A one-slot promo tile driven by the `CATEGORY_TOP` banner placement (after BC-3), or an enquiry card when no banner exists. | Discount-code copy (no coupon campaign is decided) and mid-grid full-width banners (they break the grid). |
| **Goodee — PDP made-to-order block** (a yellow notice: *"Production Time: Estimated 3–5 weeks. These are estimates and may vary…"*, then a plain line: *"as this product is made to order, it is not eligible for returns"*) | The single most transferable pattern found. Stating the **lead time** and its **consequence** turns a weakness into evidence of craft. | A first-class "Made to order" notice built from `isMadeToOrder`, `leadTimeDays` and `manufacturingNote`, with the cancellation/returns position taken from the CMS policy pages. | Their exact wording, and any promise about returns — ClearWood's returns are frozen, so the storefront links the published cancellation policy instead of inventing terms. |
| **All four — interruption** (West Elm geo + email modals, Goodee 10 % teaser, Castlery teaser; each covered its own hero in our captures) | Every one of them damaged its own first impression. | Nothing. | **No interstitial of any kind.** The dismissible announcement bar is ClearWood's only interruption, and it never overlays content. |

## 3. Principle statements per reference

### Globus (primary)

1. **The footer is the site map.** Four themed link groups plus contact, address, hours and socials
   — every route to the company visible without scrolling back up.
2. **A long home page is allowed if its rhythm is wide.** 670–950 px between section starts,
   ~140 px padding, ~84 px from heading to content.
3. **Discovery before persuasion.** The category rail is the *second* thing on the page, before any
   trust or service argument.
4. **One short lead form, everywhere.** Four fields, a consent line, no account required.
5. **Counted facets in a sticky rail** make a 5,417-product category feel navigable.
6. **The photograph is the product page.** An 824 px image beside a 24 px title.
7. **Mobile turns grids into rails with a visible partial tile.** The page gets *shorter*
   (5,987 px vs 8,484 px), not longer.
8. **Service pages are sales pages**: hero, benefits, diagram, editorial proof, then the same form.
9. **A help hub needs a sticky sub-navigation** (their "work conditions" family) plus a named human.

### West Elm

1. **Header height is a budget.** 177 px of chrome is 20 % of a 900 px fold.
2. **Seventeen top-level categories is past the readable limit**; group them behind one trigger.
3. **The mobile drawer leads with tasks, not taxonomy.**
4. **Drill-down beats nested accordions** for a deep tree on a small screen.
5. **Modals on arrival destroy the hero** — measurable, not theoretical: both of theirs did.

### Castlery

1. **Cream + warm dark text + one accent = premium.** No borders, no shadows, no grey cards.
2. **A 1:1 card frame with a `contain` fit on a tinted panel** normalises wildly different objects.
3. **An eyebrow can carry the section heading**; the serif line beneath carries the meaning.
4. **State the option count, the current dimensions and the arrival date** next to every choice.
5. **A collapsible filter rail** lets a deep facet set exist without dominating the page.
6. **Detail belongs in accordions under the CTA**, not in tabs above it.
7. **Swatches belong on the card**, because colour is the first filter people apply by eye.

### Goodee

1. **Filter · count · sort on one line** answers the only question a filter raises.
2. **Every facet value shows its count**, and zero-count values stay visible but disabled.
3. **Name the maker before the product.**
4. **Merchandising fits inside the grid** when it occupies exactly one card slot.
5. **Made-to-order is a selling point when you publish the lead time and its consequences.**
6. **One editorial serif + one neutral UI face** is enough type for an entire commerce site.

## 4. The 10 principles ClearWood adopts

1. **Cream first, photography second, chrome last.** Ivory page, cream bands, oat image panels,
   one clay accent. No borders or shadows on content — only on overlays. (Castlery palette;
   RULES §7.)
2. **One square media frame.** Every product card, everywhere, is 1:1 with the product letter-boxed
   onto an oat panel. It is the only ratio that survives a wardrobe and a dining set in one grid.
   (Castlery 264², Goodee 436², Globus 256².)
3. **Portrait 4:5 for places, square for things.** Category, room and collection tiles are 4:5;
   products are 1:1. (Globus category tiles 0.811.)
4. **Discovery is the second block on every page.** After the hero comes "where do I start",
   never a trust badge. (Globus section order.)
5. **The footer is the company map**, built from menus and settings, with themed groups, contact,
   hours, stores and socials — and it collapses to accordions on mobile. (Globus footer.)
6. **Say the number.** Result counts, facet counts, option counts, dimensions, lead times.
   ClearWood's API returns every one of them; leaving them out is the only way to look thin.
   (Globus counts, Castlery "6 configurations available", Goodee "124 products".)
7. **Made to order is the headline, not the small print.** A lead-time notice on the card, the PDP
   and the cart, sourced from `isMadeToOrder` / `leadTimeDays` / `manufacturingNote`.
   (Goodee production-time notice.)
8. **One short enquiry form, reachable from everywhere** — menu, SERVICE category, CMS block, PDP
   customise, empty state, 404. No file upload, because the API has none. (Globus consultation.)
9. **Never interrupt.** No interstitial, no newsletter modal, no geo prompt. The announcement bar
   is the only banner, it is dismissible, and dismissing it causes no layout shift.
   (All four references failed this.)
10. **Quiet, physical motion, and nothing that cannot be turned off.** Transform and opacity only,
    120–420 ms, removed entirely under `prefers-reduced-motion`. No custom cursor, no parallax.
    (RULES §7; none of the references needed motion to read as premium.)
