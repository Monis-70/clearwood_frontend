# ADMIN_CONTROL_MAP — "where do I change this?"

> One row per storefront element. **Storefront element · API endpoint and field · admin screen
> (route under `admin_clearwood/src/app/(app)`) and field · when it shows on the storefront.**
>
> Timings are the storefront's server cache TTL (RULES §8): settings / menus / tree / CMS **300 s**,
> listings and landings **60 s**, PDP and gallery **120 s**, cart / checkout / account **live**.
> "after BC-n" means the slot is built but stays empty until that backend change ships
> (`STOREFRONT_MASTER_UNDERSTANDING.md` §15). A developer can bypass any TTL with
> `POST /_cw/revalidate`.
>
> **Not editable in the admin** marks anything owned by environment variables or backend code.

---

## 1. Site chrome

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Announcement bar text, link, colours, dismissibility | `GET /content/announcement` → `id`, `message`, `linkUrl`, `linkLabel`, `backgroundHex`, `textHex` | `/content/announcements` → the announcement record | ≤ 60 s |
| Announcement bar on/off globally | `GET /settings/public` → `site.announcement_enabled` | `/content/site-settings` → **Show the announcement bar** | ≤ 300 s |
| Utility-bar items and badges | `GET /navigation/TOP_BAR` → `label`, `url`, `badgeText`, `badgeColor`, `isHighlighted`, `position` | `/content/navigation` → **Top bar** menu → item dialog (Label, Opens, Link, Badge, Badge colour, Order, Highlighted) | ≤ 300 s |
| Header phone number | `GET /settings/public` → `site.contact_phone` (falls back to `site.phone`) | `/content/site-settings` → **Phone** | ≤ 300 s |
| Header / FAB WhatsApp number | `GET /settings/public` → `site.whatsapp_number` (falls back to `site.whatsapp`) | `/content/site-settings` → **WhatsApp number** | ≤ 300 s |
| Business hours shown in the utility bar and footer | `GET /settings/public` → `site.business_hours` | `/content/site-settings` → **Business hours** | ≤ 300 s |
| Primary navigation, mega-menu groups and their order | `GET /navigation/MAIN` → `label`, `type`, `categorySlug`, `collectionSlug`, `url`, `leadFormKey`, `menuColumn`, `position`, `children[]` | `/content/navigation` → **Main navigation** → item dialog (Label, Opens, Category/Collection/Page/Form key/Link, Inside, Order, Column) | ≤ 300 s |
| "New Arrivals" highlight and its badge | `GET /navigation/MAIN` → `isHighlighted`, `badgeText`, `badgeColor` | `/content/navigation` → the item → **Highlighted**, **Badge** | ≤ 300 s |
| Lead-form menu items (Home Interiors, Bulk Order, Become a Partner) | `GET /navigation/MAIN` → items with `type: LEAD_FORM` and `leadFormKey` | `/content/navigation` → item dialog → **Opens = Lead form**, **Form key** | ≤ 300 s |
| Menu item icon | `GET /navigation/{key}` → `iconMediaId` | `/content/navigation` → item dialog → **Icon** (a media picker; it is settable today) | **after BC-3** (the DTO returns an ID only) |
| Mobile drawer contents | `GET /navigation/MOBILE` — **404 today**, so the storefront falls back to MAIN | `/content/navigation` (a MOBILE menu cannot be created in the admin; the seed does not create one) | ≤ 300 s |
| Logo / wordmark | **no endpoint and no setting exists** | — | **Not editable in the admin.** It is a storefront component (provisional typographic wordmark) |
| Cart / wishlist counts in the header | — | — | **Not rendered until Prompts 09/10** (never a fake count) |

## 2. Footer

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Footer **Brand** column — selling-point lines | `GET /settings/public` → `site.usp_lines` (JSON array) | `/content/site-settings` → **Selling-point lines** — **read-only preview** (`site-settings-form.tsx:193-205`: "this API accepts only single values, so the list cannot be changed here yet") | ≤ 300 s, but **not editable in the admin today** — see BC-10 |
| Footer **Brand** column — story sentence | `GET /content/pages/about-us` → first paragraph, falling back to `GET /settings/public` → `seo.default_description` | `/content/pages` → **About us**; `/content/site-settings` → **Default description** | ≤ 300 s |
| Footer **Shop** column | `GET /navigation/MAIN` → the "Furnitures" item's `children[]` | `/content/navigation` → Main navigation | ≤ 300 s |
| Footer **customer-care** column(s) — headings and links | `GET /navigation/FOOTER_PRIMARY` → top-level items; an item **with children** becomes a column heading, a flat menu becomes **one** column headed by the menu `name` | `/content/navigation` → **Footer — Customer care** (add a parent item, then drag items under it to create columns) | ≤ 300 s |
| Footer **legal row** | `GET /navigation/FOOTER_SECONDARY` | `/content/navigation` → **Footer — Policies** | ≤ 300 s |
| Footer **Visit us** (stores teaser) | `GET /content/stores` → `name`, `city`, `hours`, `mapsUrl`, `isFlagship` | `/content/stores` → store dialog | ≤ 300 s |
| Footer **Contact** — email | `GET /settings/public` → `site.support_email` (falls back to `site.email`) | `/content/site-settings` → **Support email** | ≤ 300 s |
| Footer **Contact** — postal address | `GET /settings/public` → `site.address` | `/content/site-settings` → **Address** | ≤ 300 s |
| Footer **Contact** — GSTIN | `GET /settings/public` → `site.gstin_display` | `/content/site-settings` → **GSTIN shown in the footer** | ≤ 300 s |
| Footer **social** icons | `GET /settings/public` → `site.social.instagram`, `.facebook`, `.youtube`, `.pinterest`, `.linkedin` (only the ones that are set are rendered) | `/content/site-settings` → **Social links** | ≤ 300 s |
| Footer **image panel** | `GET /content/banners?placement=FOOTER` → `media` | `/content/banners` → placement **FOOTER** → Image | **after BC-3** |
| Footer copyright name | `GET /settings/public` → `site.name` | `/content/site-settings` (site name; seeded) | ≤ 300 s |
| Footer newsletter | — | `site.newsletter_enabled` exists and is **ignored** | **Never** — there is no subscribe endpoint |
| Footer payment logos | — | — | **Never while online payment is on hold** |

## 3. Homepage and CMS pages

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| The whole homepage composition | `GET /content/home` → `blocks[{type, config, data}]`, `seo`, `heroMedia` | `/content/pages` → **Home** → the block builder | ≤ 300 s |
| Hero slides (image, mobile image, headline, sub, CTA, text colour, autoplay, dots) | `HERO_SLIDER` → `slides[].mediaId`, `slides[].mobileMediaId`, `altText`, `headline`, `subheadline`, `ctaLabel`, `ctaUrl`, `textHex`, `autoplayMs`, `showDots` | `/content/pages` → Home → **Hero slider** | ≤ 300 s; per-rendition URLs **after BC-1** |
| Category shortcuts | `CATEGORY_CIRCLES` → `title`, `categoryIds`, `showLabels` | `/content/pages` → **Category circles**; the categories themselves at `/catalog/categories` | ≤ 300 s |
| Category-circle icon image | block `data` → the category's `iconMediaId` | **No field exists** — the category editor has no media picker | **after BC-3 *and* a new admin field** |
| Product rail / grid on the home page | `PRODUCT_CAROUSEL`, `PRODUCT_GRID` → `title`, `subtitle`, `productIds`, `collectionId`, `categoryId`, `limit`, `columns`, `showViewAll` | `/content/pages` → the block | ≤ 300 s |
| Featured collection block | `FEATURED_COLLECTION` → `collectionId`, `title`, `limit`, `showViewAll` | `/content/pages` → **Featured collection**; the collection at `/catalog/collections` | ≤ 300 s |
| Countdown deal | `COUNTDOWN_DEAL` → `collectionId`, `headline`, `subheadline`, `endsAt`, `limit` (max 2 per page) | `/content/pages` → **Countdown deal** | ≤ 300 s |
| Workshop story block | `IMAGE_WITH_TEXT` → `mediaId`, `imagePosition`, `headline`, `body`, `ctaLabel`, `ctaUrl` | `/content/pages` → **Image with text** | ≤ 300 s |
| Full-width and split banners | `BANNER_FULL` → `mediaId`, `mobileMediaId`, `headline`, `subheadline`, `ctaLabel`, `ctaUrl`; `BANNER_SPLIT` → `panels[]` (exactly 2 to publish) | `/content/pages` → the block | ≤ 300 s |
| "Why ClearWood" strip | `USP_STRIP` → `items[{iconMediaId, title, subtitle}]` (max 8) | `/content/pages` → **USP strip** | ≤ 300 s |
| Trust / "how we build" strip | `TRUST_BADGES` → `items[{mediaId, label, caption}]` (max 10) | `/content/pages` → **Trust badges** | ≤ 300 s |
| Free-form copy | `RICH_TEXT` → `html`, `align`, `maxWidthPx` (sanitised on save **and** re-sanitised on the storefront server) | `/content/pages` → **Rich text** | ≤ 300 s |
| Film | `VIDEO_EMBED` → `url`, `posterMediaId`, `caption`, `autoplay` | `/content/pages` → **Video** | ≤ 300 s |
| Allowed video hosts | `cms.whitelisted_iframe_hosts` (private setting) | `/content/site-settings` → **Allowed video hosts** | ≤ 300 s |
| Testimonials block | `TESTIMONIALS` → `title`, `testimonialIds`, `featuredOnly`, `limit`; `GET /content/testimonials` | `/content/testimonials` → testimonial dialog (quote, author, role, rating, **Avatar**, featured) | ≤ 300 s |
| Store locator block | `STORE_LOCATOR` → `title`, `storeIds`, `showMap`; `GET /content/stores` | `/content/stores` | ≤ 300 s |
| Store photographs | `GET /content/stores` → store media | `/content/stores` → **Photo IDs** (raw media IDs) | **after BC-3** |
| Instagram-style grid | `INSTAGRAM_GRID` → `handle`, `title`, `items[{mediaId, linkUrl}]` (max 12) | `/content/pages` → **Instagram grid** | ≤ 300 s |
| FAQ block on any page | `FAQ_ACCORDION` → `title`, `faqIds`, `visibility`, `limit` | `/content/pages` → **FAQ accordion**; the FAQs at `/content/faqs` | ≤ 300 s |
| Enquiry call-to-action block | `LEAD_FORM_CTA` → `leadFormKey`, `headline`, `subheadline`, `buttonLabel`, `mediaId` | `/content/pages` → **Lead form** | ≤ 300 s |
| Vertical spacing block | `SPACER` → `heightPx`, `showDivider` | `/content/pages` → **Spacer** | ≤ 300 s |
| Raw markup | `CUSTOM_HTML` → `html` (max 5 per page) | `/content/pages` → **Custom HTML** | ≤ 300 s |
| Brand logo row | `BRAND_STRIP` → `title`, `brandIds` | `/content/pages`; brands at `/catalog/brands` | ≤ 300 s (omitted for a single-brand catalogue) |
| Newsletter block | `NEWSLETTER_SIGNUP` | `/content/pages` (do not use) | **Renders nothing** — no endpoint |
| Content pages (about, contact, policies, care guide, landing pages) | `GET /content/pages/{slug}` → `blocks`, `seo`, `noIndex` | `/content/pages` → the page → blocks + page settings | ≤ 300 s |
| A page's social sharing image | page `seo.ogMedia` | `/content/pages` → page settings → **Social image** | ≤ 300 s (per-rendition URLs after BC-1) |

## 4. Catalogue: category, listing, collections

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Category name, URL, description, SEO | `GET /catalog/categories/{slug}/landing` → `name`, `slug`, `shortDescription`, `description`, `seo`; `GET /catalog/categories/tree` | `/catalog/categories` → the category editor → Basics, Description, SEO | ≤ 60 s (tree 300 s) |
| Whether a category appears in menus, is featured, and its mega-menu column | tree / navigation → `showInMenu`, `isFeatured`, `menuColumn` | `/catalog/categories` → **In the menu**, **Featured**, **Menu column** (1–12) | ≤ 300 s |
| Category page *kind* (grid vs enquiry) | landing → `kind` (`STANDARD`, `ALL`, `SPECIAL_COLLECTION`, `MAKE_YOUR_OWN`, `NEW_ARRIVALS`, `INTERIOR_SOLUTION`, `SERVICE`) | `/catalog/categories` → **Kind** | ≤ 60 s |
| Which enquiry form a SERVICE / room category opens | landing → `leadFormKey` | `/catalog/categories` → **Enquiry form** | ≤ 60 s |
| Category hero banner | landing → `bannerMedia`, `mobileBannerMedia` | **No field exists** in the category editor | **after BC-3 *and* a new admin field** |
| Category top banner (alternative) | `GET /content/banners?placement=CATEGORY_TOP` → `media`, `mobileMedia` | `/content/banners` → placement **CATEGORY_TOP** | **after BC-3** |
| Sub-category tiles on a landing page | landing → `children[]` | `/catalog/categories` (position in the tree) | ≤ 60 s |
| Curated product order in a category | `GET /catalog/products?categorySlug=…&sort=CURATED` | `/catalog/categories` → the category → **Products** tab | ≤ 60 s |
| Which attributes appear as filters, and their labels and order | `GET /catalog/products` → `facets[]`; `GET /catalog/filters`; `GET /catalog/attributes` | `/catalog/attributes` → **Storefront filter**, **Show as swatch**, Order; `/catalog/categories` → **Attributes** tab | ≤ 60 s |
| Colour swatch colour on cards, facets and the PDP | facet / option value → `colorHex` | `/catalog/attributes` → the value → **Colour** | ≤ 60 s |
| Wood-finish **swatch image** | facet / option value → `swatchMediaId` | **No field exists** — attribute values can set `colorHex` only (`attribute-editor.tsx:466-468`) | **after BC-3 *and* a new admin field** |
| Sort options offered | listing → `availableSorts[]` | not directly editable; derived from the catalogue | ≤ 60 s |
| Default page size | `GET /settings/public` → `catalog.default_page_size` (24) | `/catalog/settings` | ≤ 300 s |
| Whether out-of-stock products are listed | `catalog.show_out_of_stock` | `/catalog/settings` | ≤ 300 s |
| How long a product counts as "new" | `catalog.new_arrival_days` | `/catalog/settings` | ≤ 300 s |
| New arrivals / featured / best sellers / deals rails | `GET /catalog/new-arrivals`, `/catalog/featured`, `/catalog/best-sellers`, `/catalog/deals` | `/catalog/merchandising`; `/catalog/products` → merchandising flags | ≤ 60 s |
| Collections list and detail | `GET /catalog/collections`, `GET /catalog/collections/{slug}` | `/catalog/collections` → Details / Rules / Products tabs | ≤ 300 s / ≤ 60 s |
| Collection image and banners | collection → `image`, `banner`, `mobileBanner` | **No field exists** in the collection form | **after BC-3 *and* a new admin field** |
| In-grid promo tile on a listing | `GET /content/banners?placement=CATEGORY_TOP` → `media` | `/content/banners` | **after BC-3** |
| Category FAQ accordion | `GET /content/faqs?categorySlug=` | `/content/faqs` → the FAQ → visibility / category targeting | ≤ 300 s |
| Slug renames and their redirects | `GET /catalog/resolve?path=` → `redirectTo`, `statusCode` | `/catalog/categories` → the category → **Redirects** tab | ≤ 60 s |

## 5. Product card and PDP

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Product name, subtitle, short description | card / PDP → `name`, `subtitle`, `shortDescription` | `/catalog/products` → the product → **General** | ≤ 60 s / ≤ 120 s |
| Card eyebrow (primary category) | card → `primaryCategoryName`, `primaryCategorySlug` | `/catalog/products` → **Categories** | ≤ 60 s |
| Card and PDP main image | card `image`, PDP `gallery`, `GET /catalog/products/{slug}/gallery` | `/catalog/products` → **Media** tab → role **Primary** | ≤ 60 s / ≤ 120 s |
| Card hover image | card `hoverImage` | `/catalog/products` → **Media** tab → role **Hover** (settable today) | **after BC-2** |
| Gallery order, roles, alt text, device target, variant/colour scope | `/gallery` → `role`, `position`, `alt`, `deviceTarget`, `variantId`, `attributeValueId` | `/catalog/products` → **Media** tab | ≤ 120 s |
| Focal point and alt text on any image | media → `focalPoint`, `alt` | `/media` → the asset; and the product Media tab for the per-product alt override | ≤ 120 s |
| Merchandising badges and their colours | card / PDP → `badges[{code, label, color}]` | `/catalog/merchandising`; `/catalog/products` → merchandising flags | ≤ 60 s |
| New / featured / best-seller flags | `isNewArrival`, `isFeatured`, `isBestSeller` | `/catalog/products` → merchandising; `/catalog/settings` → new-arrival window | ≤ 60 s |
| Price, compare-at price, savings | `pricePaise`, `compareAtPricePaise`, `savingsPaise`, `savingsPercentBp` | `/pricing/price-rules`, `/pricing/discount-rules`, `/pricing/price-lists`, `/pricing/customer-groups`; base price at `/catalog/products` | ≤ 60 s (cart and checkout are live) |
| Whether the savings badge shows | `GET /settings/public` → `pricing.show_savings_badge`; PDP `showSavingsBadge` | `/pricing/tax` (pricing settings) | ≤ 300 s |
| "Inclusive of all taxes" line | `pricing.prices_include_tax` | `/pricing/tax` | ≤ 300 s |
| **Price note** under the price | card / PDP → `priceNote` | **Not editable in the admin** — it is produced by the pricing engine, not a product field | ≤ 60 s |
| Availability wording source | `inStock`, `stockStatus` (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`, `PREORDER`, `MADE_TO_ORDER`) | `/catalog/inventory` (the ledger) | ≤ 60 s |
| **Made-to-order notice** (card, PDP, cart) | `isMadeToOrder`, `leadTimeDays`, `manufacturingNote`, `manufacturedInHouse` | `/catalog/products` → **Fulfilment** tab | ≤ 60 s / ≤ 120 s |
| Colour / fabric / finish options and their helper text | PDP `options.attributes[].values[]` → `label`, `description`, `colorHex`, `priceDeltaPaise`, `isAvailable`, `isInStock` | `/catalog/attributes` (values and descriptions); `/catalog/products` → **Variants** | ≤ 120 s |
| Which combinations are buyable | `options.combinations[]`, `GET /catalog/products/{slug}/options` | `/catalog/products` → **Variants** matrix; `/catalog/inventory` | ≤ 120 s |
| Quantity limits | `minOrderQty`, `maxOrderQty` | `/catalog/products` → Fulfilment | ≤ 120 s |
| Description, care instructions, manufacturing note | PDP `description`, `careInstructions`, `manufacturingNote` — **plain text**, rendered as paragraphs, never as HTML | `/catalog/products` → **General** (Description) and **Fulfilment** (care, manufacturing note) | ≤ 120 s |
| Specifications table | PDP `specs[{groupName, items[{label, value, unit}]}]` | `/catalog/products` → **Specifications** tab | ≤ 120 s |
| Dimensions and weight | PDP `dimensions{lengthMm, widthMm, heightMm, seatHeightMm, weightGrams}` | `/catalog/products` → Specifications / Fulfilment | ≤ 120 s |
| Warranty and assembly | `warrantyMonths`, `assemblyRequired` | `/catalog/products` → Fulfilment | ≤ 120 s |
| "Customise this" panel | `allowCustomization` (+ `site.whatsapp_number`, `site.contact_phone`) | `/catalog/products` → Fulfilment; `/content/site-settings` | ≤ 120 s |
| **Delivery message and ETA** | `GET /shipping/serviceability/{pincode}` → `isServiceable`, `zoneName`, `etaMinDays`, `etaMaxDays`, `chargePaise`, `message`; PDP `delivery` | `/pricing/delivery` → zones and rates | live |
| Free-shipping threshold shown in the cart | `GET /settings/public` → `pricing.free_shipping_threshold_paise` | `/pricing/delivery` / `/pricing/tax` | ≤ 300 s |
| Related rails | PDP `related`, `relationGroups`, `frequentlyBoughtTogether`; `GET /catalog/products/{slug}/related` | `/catalog/products` → **Relations** | ≤ 120 s |
| Product FAQs | `GET /content/faqs?productSlug=` | `/content/faqs` → product targeting | ≤ 300 s |
| PDP sidebar promo | `GET /content/banners?placement=PDP_SIDEBAR` → `media` | `/content/banners` | **after BC-3** |
| Ratings | `ratingAvgBp`, `ratingCount` | — | **Never rendered** — there is no review system and `ratingCount` is 0 |
| Wishlist heart on cards | — | — | **Not rendered until Prompt 09** |

## 6. Search

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Search results, expanded terms, matched categories/collections | `GET /search` | `/search/synonyms` (term expansion), `/search/index` (re-index) | live |
| Typeahead suggestions | `GET /search/suggest` → `SuggestionDto` (`type`, `label`, `imageUrl`) | `/search/synonyms` | 60 s (backend) |
| Which products are searchable | product visibility (`PUBLIC`, `SEARCH_ONLY`) | `/catalog/products` → visibility | ≤ 60 s |
| Which attributes are searchable | attribute `isSearchable` | `/catalog/attributes` → **Searchable** | ≤ 60 s |
| Click analytics | `POST /search/click` | `/search/insights` | live |

## 7. Cart, checkout, orders

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Cart lines, issues, totals | `GET /cart`, `POST /cart/validate` → `breakdown`, `issues`, `priceChanges` | `/carts` (read-only operations view) | live |
| Coupon field and its result | `POST /cart/coupon`, `POST /pricing/validate-coupon` | `/pricing/coupons` | live |
| Delivery charge and pincode result in the cart | `PUT /cart/pincode`, `GET /addresses/pincode/{pincode}` | `/pricing/delivery` | live |
| Minimum order value | `GET /settings/public` → `pricing.min_order_value_paise` | `/pricing/tax` | ≤ 300 s |
| Cart promo banner | `GET /content/banners?placement=CART_PROMO` → `media` | `/content/banners` | **after BC-3** |
| Which payment methods are offered | `GET /checkout/{sessionId}` → `methods[{code, isAvailable, unavailableReason}]` | — | **Not editable in the admin.** `payment.cod.*` settings exist and are **ignored** by checkout (G14); the environment wins |
| **COD maximum order value** | reflected only through `methods[].isAvailable` | — | **Not editable in the admin** — `COD_MAX_ORDER_PAISE` env (default ₹50,000) |
| Order confirmation and tracking | `POST /checkout/{sessionId}/place`, `POST /orders/track`, `GET /track/shipments/{awb}` | `/orders`, `/orders/shipments`, `/orders/notifications` | live |
| Order cancellation window | `GET /settings/public` → `order.cancellation_window_hours` (display hint only) | `/catalog/settings` / `/pricing/tax` (order settings) | ≤ 300 s |
| Returns | `/me/orders/{orderNumber}/returns*` answer **404** | — | **Never rendered** — customer returns are frozen |

## 8. Enquiries, help and policy content

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Enquiry form submissions | `POST /enquiries` → `formKey`, `name`, `email`, `phone`, `pincode`, `city`, `companyName`, `message`, `quantity`, `budgetPaise`, `categorySlug`, `productSlug`, honeypot `website` | `/enquiries`; contract-work leads at `/enquiries/contract-work` | live |
| Which lead forms exist | MAIN menu `leadFormKey`, category `leadFormKey`, `LEAD_FORM_CTA` `leadFormKey` | `/content/navigation`, `/catalog/categories`, `/content/pages` | ≤ 300 s |
| Enquiry **file upload** | — | — | **Never** — `enquiryCreateSchema` has no file field |
| FAQ questions, answers, grouping, targeting | `GET /content/faqs`, `GET /content/faq-categories`, `POST /content/faqs/{id}/helpful` | `/content/faqs` | ≤ 300 s |
| Help centre tree and articles | `GET /content/help`, `/content/help/{categorySlug}`, `/content/help/articles/{slug}`, `POST /content/help/articles/{id}/helpful` | `/content/help-centre` | ≤ 300 s |
| Policy pages (shipping, cancellation, warranty, privacy, terms, care guide) | `GET /content/pages/{slug}` | `/content/pages` (these are **system pages**: they cannot be deleted or re-slugged) | ≤ 300 s |
| Stores page | `GET /content/stores` | `/content/stores` | ≤ 300 s |
| Banner impressions and clicks | `POST /content/banners/{id}/impression`, `POST /content/banners/{id}/click` | `/content/banners` (reporting) | live |

## 9. SEO and site-wide

| Storefront element | API endpoint and field | Admin screen and field | When it shows |
| --- | --- | --- | --- |
| Page title template | `GET /settings/public` → `seo.default_title_template` | `/content/site-settings` → **Title template** | ≤ 300 s |
| Default meta description | `seo.default_description` | `/content/site-settings` → **Default description** | ≤ 300 s |
| Default social sharing image | `seo.og_default_media_id` | `/content/site-settings` → **Default sharing image** | **after BC-3** |
| Google site verification | `seo.google_site_verification` (private) | `/content/site-settings` | ≤ 300 s |
| Extra robots.txt lines | `seo.robots_extra` (private) | `/content/site-settings` → **Extra robots.txt lines** | via `GET /robots.txt` |
| `robots.txt` and sitemaps | `GET /robots.txt`, `GET /sitemap.xml`, `GET /sitemap-{section}.xml` (proxied by the storefront host) | `/content/site-settings` → the sitemap rebuild card | on rebuild |
| Per-entity SEO title and description | product / category / collection / page `seo` | `/catalog/products` → SEO; `/catalog/categories` → SEO; `/catalog/collections`; `/content/pages` → page settings | ≤ 60–300 s |
| Currency and GST display | `site.currency`, `site.gst_percent` | seeded; `/pricing/tax` for the engine's rates | ≤ 300 s |
| Feature availability (OTP login, forgot password, payment) | `GET /version` → `drivers{db, cache, storage, mail, payment, otp}` | — | **Not editable in the admin** — environment drivers |
| Rate limits (10/min named, 120/min global) | — | — | **Not editable in the admin** — backend configuration |
| Media rendition sizes | — | — | **Not editable in the admin** — `RENDITION_PRESETS` in code |
| Minimum product image size | 422 `IMAGE_TOO_SMALL` | — | **Not editable in the admin** — `MIN_PRODUCT_IMAGE_DIMENSION` env (default 1024) |

---

## 10. Things the owner cannot change anywhere (and what to do instead)

| Item | Why | What to do |
| --- | --- | --- |
| `site.usp_lines` | the settings API accepts single values only; the admin shows a read-only preview | Use a `USP strip` block on the pages that need selling points, and ask for **BC-10** (make the JSON list editable) |
| Category icon / banner / mobile banner | the backend admin API accepts them but the admin UI has no field | Raise it with the admin owner; until then use `CATEGORY_TOP` banners and typographic tiles |
| Collection image / banner / mobile banner | same | Use the `Featured collection` block's own banner, or a `Full-width banner` |
| Wood-finish (`SWATCH_IMAGE`) value images | the attribute-value dialog offers `colorHex` only | Use labelled chips; raise a new admin field with BC-3 |
| A MOBILE navigation menu | menus are created by the seed; the admin cannot create one | Keep MAIN correct; the storefront falls back to it |
| The logo | there is no logo setting | Supply the SVG to the developer; it is one component swap |
| Payment methods and the COD cap | checkout reads the environment, not `payment.cod.*` | Decide with the developer; a changed setting has no effect |
| `priceNote` on a product | produced by the pricing engine | Change the pricing rule that produces it (`/pricing/price-rules`) |
| Returns UI | the routes are frozen and answer 404 | Publish the cancellation policy page instead |
