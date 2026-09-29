# PROMPT 04 — Design System + Brand Shell (header, mega menu, mobile nav, footer)

> **Status: MERGED into Prompt 03 (Part B) on 2026-09-29. Do not run this file.** It is kept only
> as history; `03-foundation.md` is the authoritative version.
> Paste this whole file as the first message of a **new** session opened in
> `C:\Users\mansuri.268\Desktop\frontend_clearwood`.
> Prerequisites: Prompt 03 is done. 02A is strongly recommended (banner and footer imagery).
> Keep the local stack running (RULES §9).

You are the storefront's lead UI engineer and design-system owner. This session builds the
cream-first design system and the brand shell every page sits in: announcement, header, mega
menu, mobile navigation, footer, WhatsApp button, enquiry dialog and system pages. **Everything
in it comes from the admin through the API.**

## 0. Read first (binding)

`docs/prompts/00-RULES.md`; `docs/design/DESIGN_LANGUAGE.md` (normative: implement it
literally); `docs/design/PAGE_BLUEPRINTS.md` (header and footer); `docs/design/MEDIA_BRIEF.md`;
`docs/STOREFRONT_MASTER_UNDERSTANDING.md` §13, §16, §17; blueprint §I, §J, §P, §U, §V;
`docs/DECISIONS.md` (the Prompt 03 spikes).

## Backend support for this scope (re-verify, then build)

| UI | Source | Notes |
| --- | --- | --- |
| Announcement | `GET /content/announcement` | user-agent device; dismissible |
| Utility bar | `GET /navigation/TOP_BAR` + settings phone/WhatsApp/hours | desktop ≥ 1024 |
| Primary navigation and mega menu | `GET /navigation/MAIN` | category links built from `categorySlug`; LEAD_FORM items have no URL |
| Mobile navigation | `GET /navigation/MOBILE` (404 today) → fall back to MAIN | |
| Footer columns | `GET /navigation/FOOTER_PRIMARY` (grouped or flat) + MAIN groups ("Shop") | fix the seeded URLs in the admin (Prompt 01 decision 4) |
| Footer legal row | `GET /navigation/FOOTER_SECONDARY` | |
| Contact, hours, socials, USP | `GET /settings/public` | prefer admin-editable keys (RULES §4) |
| Stores teaser | `GET /content/stores` | render only what exists |
| Footer image panel | `GET /content/banners?placement=FOOTER` → `media` (after BC-3) | the slot collapses when absent |
| Enquiry dialog | `POST /enquiries` (form keys from LEAD_FORM items) | honeypot `website`; no file upload |

## Tasks (commit after each once its gates pass)

### 1. Tokens

Implement `src/app/globals.css` (Tailwind 4 `@theme` + CSS variables) **exactly** from
`DESIGN_LANGUAGE.md`. Add a unit test that computes the WCAG ratio of every text/background pair
in the contrast table and fails below the documented value.

### 2. Fonts

Fraunces Variable + Inter Variable through `next/font/local` from `@fontsource-variable/*`.
Preload only the body and display regular faces; `display: swap`; metric-adjusted fallbacks; ₹
coverage per the 03 spike. The font budget is RULES §8.

### 3. Primitives (`src/components/ui`, each with component tests and axe)

* **Button**: primary, secondary, tertiary and icon variants; sizes; `loading`; `aria-disabled`.
* **Inputs and controls**: link styles, TextField, Select, Checkbox, Radio.
* **Display**: Chip, Badge (uses the API colour only when AA-safe, otherwise the fallback), Price
  (paise → ₹, compare-at, savings), Skeleton.
* **Overlays**: Dialog, and Drawer/BottomSheet (Radix, lazy-loaded; scroll lock without layout
  shift).
* **Structure and feedback**: Accordion (native `<details>`), Tabs, VisuallyHidden, LiveRegion,
  minimal Toast, Icon (lucide at 1.5 stroke).
* **`ResponsiveImage`**:
  * `<picture>` with AVIF/WebP sources from resolver candidates, and an `<img>` fallback;
  * intrinsic `width`/`height`, `sizes`, lazy by default;
  * a `priority` prop → `fetchpriority="high"` + eager;
  * LQIP or dominant-colour background; `object-position` from the focal point;
  * fade-in after `decode()`, removed under reduced motion.

### 4. Header (server shell with small client islands)

* **Announcement**: rendered on the server. Dismissal is stored in `localStorage` by announcement id
  and applied by a tiny pre-paint inline script, so dismissing causes **no layout shift**.
* **Utility bar**: TOP_BAR items with badges, plus phone and WhatsApp from settings.
* **Main bar**:
  * a **provisional wordmark** component (the single swap point for the real logo);
  * primary navigation from MAIN;
  * a search trigger that links to `/search` (the typeahead arrives in 08);
  * wishlist, account and cart as plain links (**no badges** until 09/10; never fake counts).
* **Sticky behaviour**: condenses on scroll down and reveals on scroll up, using transform only.
* **Mega menu** (WAI-ARIA disclosure navigation, not `role="menu"`):
  * opens on click or hover intent (150 ms in, 300 ms grace out), and closes on Esc with focus
    returned;
  * lays out the 14 groups by `menuColumn`, each showing its first N children (N from
    `DESIGN_LANGUAGE`) plus "View all";
  * includes "All Products", the New Arrivals highlight and Contract Based Work;
  * LEAD_FORM items open the enquiry dialog.

### 5. Mobile navigation

A drawer with drill-down panels from MAIN (MOBILE falls back to MAIN): search entry, account,
track order, help, phone and WhatsApp. Focus trap, back buttons, safe areas.

### 6. Footer (Globus-level completeness, entirely data-driven)

Follow `PAGE_BLUEPRINTS.md`:

* **Brand block**: wordmark, the USP lines, a short story from settings or CMS.
* **FOOTER_PRIMARY columns**: top-level items with children become headings; a flat menu becomes
  one column titled from the menu name.
* **"Shop" column** from the MAIN groups.
* **Contact**: phone, WhatsApp, email, address, hours, GSTIN display.
* **Stores teaser**, and **socials** (configured ones only).
* **Image panel** from the FOOTER banner once its media resolves; it collapses cleanly otherwise.
* **Legal row** from FOOTER_SECONDARY, plus © year and `site.name`.
* **Mobile**: columns become accordions.

### 7. WhatsApp button

Built from `site.whatsapp_number` (falling back to `site.whatsapp`). Hidden when no number is set;
respects safe areas; has an accessible name.

### 8. Enquiry form and dialog

* A reusable `EnquiryForm(formKey, context?)`: name; email or phone (one required); pincode; city;
  message; the hidden honeypot `website`; and a consent line linking `/privacy-policy`.
* Success shows the `reference`; 422 errors map to fields; 429 gets a friendly message.
* The dialog is used by the MAIN lead-form items. It is reused by SERVICE categories (05) and the
  LEAD_FORM_CTA block (07).

### 9. System pages

* **not-found**: search box, popular categories from the tree roots, contact.
* **error / global-error**: calm copy, a retry, and the traceId as a reference.
* An **offline banner**.

### 10. SEO base

* Root metadata: the title template from `seo.default_title_template`, the default description,
  `metadataBase` from `NEXT_PUBLIC_SITE_URL`, robots per environment (`noindex` outside
  production).
* Organization + WebSite (with SearchAction) JSON-LD built from settings (no logo URL until a real
  logo exists).

### 11. `/_cw/design`

Development and preview only (404 in production): every token, the type scale, every primitive
and state, and the header/footer variants, for visual review.

### 12. Admin-connection proof (local stack; RULES §11)

Through the local admin (UI at `:3000` or its API):

* change the TOP_BAR text;
* restructure FOOTER_PRIMARY into two groups with correct page links;
* change `site.contact_phone`;
* add a menu child under Sofas.

Show each on the storefront after the TTL or `/_cw/revalidate`, with before/after screenshots.

### 13. Visual review (Playwright; save to `.artifacts/screens/04/`)

* **Viewports**: 1366×900, 1440×900, 1920×1080, 412×915, 390×844 and 375×812, plus overflow checks
  at 320 and 480.
* **Screens**: `/_cw/design`, the header (mega menu open), the mobile drawer (two levels deep), the
  full footer, 404.
* **Judge**: premium feel, cream dominance, spacing rhythm, type hierarchy, alignment, focus
  visibility, no template feel. Fix genuine issues and list them.

## Definition of done

* `verify` green.
* e2e: keyboard through the mega menu, drawer and skip link; axe clean on the shell; no horizontal
  overflow at any target width.
* The admin-connection proof is shown.
* Screenshots are listed, and `PROGRESS.md` is updated.
* End with the RULES §14 handoff.
