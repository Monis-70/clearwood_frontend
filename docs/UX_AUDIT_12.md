# UX and design audit — Prompt 12A (2026-12-05)

A senior product designer's review of every page and state built in Prompts 01–11, on the fake
stack, before launch work starts. **P1** = fixed in 12A; **P2** = Prompt 14; **12B** = needs the
API (a backend gap gets a BC number in `docs/DECISIONS.md`).

## How it was done

* **Pages and states (33)**: home, a category, all products, a listing whose API fails, the
  collections index and a collection, a product in stock, out of stock and made to order, search
  results, zero results and the empty search, a CMS page, FAQ, the help centre and a help category,
  stores, a lead-form page, the 404, the empty wishlist, the cart empty, with lines and with issues,
  track an order, sign-in, register, checkout details, review and the assisted-order panel, and the
  account's home, addresses, orders and an order.
* **Widths (6)**: 320 × 568, 390 × 844 and 768 × 1024 with a phone's user agent (an iPad's is
  "mobile" too); 1024 × 768, 1440 × 900 and 1920 × 1080 desktop. **198 full-page captures** in
  `.artifacts/screens/12a/` (git-ignored) and contact sheets in `.artifacts/screens/12a/sheets/`.
* **Measured in the page, per capture** (`.artifacts/b12a/ux/audit.mjs`): horizontal overflow;
  every control's touch target (a `cw-hit` grown area counts); every text's font size against the
  type tokens resolved at that width; filled primary buttons in the first screen; one `h1`;
  images (stretched, alt); layout shift (CLS); every form field's `autocomplete`, `inputmode` and
  `maxlength`; every control's words (the glossary); the header's height and controls and the
  footer's links on every page; the floating WhatsApp button.
* **Probed** (`.artifacts/b12a/ux/a11y-probe.mjs`): keyboard focus on the first 40 stops of eight
  pages at 1440 and 390 (about 630 stops); reduced motion on the same pages; the floating button's
  overlap with every control at 1024, 1280, 1440 and 1920 (the e2e covers 320, 390 and 768, D67).
* **Seen**: two contact sheets (eight states at 390, six at 1440) and one diff crop: three image
  views.
* **Not measurable here**: image sharpness and the renditions' aspect ratios: the fake API's
  images are flat 16 px squares (12B, on the real stack).

## Summary

| Check | Before | After |
| --- | --- | --- |
| Horizontal overflow, 198 captures | none | none |
| Touch targets under 44 px at 320–768 | 11 kinds of control on every page (P1) | none |
| Touch targets under 44 px at 1024–1920 | footer links, utility bar | footer links only (P2) |
| One primary action per view | two on zero results (P1) | one everywhere |
| Type scale | 5 one-off sizes | 4 left: the provisional wordmark (allowed), a decorative placeholder letter, the cart badge digit and a home tile label (P2) |
| CLS above 0.001 | enquiry page 0.067 at 1024, 0.040 at 1440, 0.025 at 1920 (P1); 0.004 on several pages at 1024 | the 404 only, 0.004 at 1024 and 0.002 at 1440 (P2) |
| Images stretched or without `alt` | none | none |
| Console errors | the 404's own document | the same |
| Focus visible (keyboard) | every stop, 1440 and 390 | unchanged |
| Reduced motion | nothing runs | unchanged |
| Header, footer and mini cart | same height, controls and links on every page at each width | unchanged |
| Floating WhatsApp button | over checkout and account forms (Prompt 12 draft, item 7) | never there; covers no control at 320–1920 (D67) |

## Findings

| # | Page | Width | Issue | Severity | Fix | Commit |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | checkout, account, tracking | phones | the floating WhatsApp button rides over the forms' right edge (Prompt 12 draft, item 7) | P1 | one route list; never on these routes (D67) | `0a07633` |
| 2 | every page | 320–1920 | the announcement's link is 21 px tall | P1 | `cw-hit`: a 44 px hit area, nothing moves | `59098aa` |
| 3 | every page | 320–1920 | the wordmark link is 35 px tall (header and footer) | P1 | `cw-hit` | `59098aa` |
| 4 | every page | 320–768 | the footer's phone, WhatsApp and email links are 17 px tall, stacked 31 px apart | P1 | real 44 px rows below 1024 (grown areas would overlap) | `59098aa` |
| 5 | every page | 768 | the footer's links are 36 px tall | P1 | 44 px up to 1024 | `59098aa` |
| 6 | product, category, collection, help, CMS pages | all | breadcrumb links are 21 px tall | P1 | `cw-hit` | `59098aa` |
| 7 | listings, search, zero results, 404, FAQ | all | chips and the Filters button are 36 px tall | P1 | `cw-hit` on the chip size (chips wrap 8 px apart) | `59098aa` |
| 8 | cart | all | a line's product name link is 20 px tall | P1 | `cw-hit` | `59098aa` |
| 9 | account addresses | all | "Edit" is 25 px wide | P1 | `cw-hit` on the account's text actions (24 px apart) | `59098aa` |
| 10 | lead-form page | all | "Call …" and "WhatsApp us" are 20 px tall, stacked | P1 | real 44 px rows | `59098aa` |
| 11 | every page | 1024–1920 | the utility bar's links are 40 px tall | P1 | `cw-hit` | `59098aa` |
| 12 | listings, search results | 320–480 | the toolbar truncates the count to "Showing ..." | P1 | below 640 it is read out, not drawn (the count is above the toolbar) | `a526941` |
| 13 | zero results | all | two filled buttons in the first screen: Search and the enquiry | P1 | the enquiry is secondary | `d788410` |
| 14 | lead-form page | 1024–1920 | the form is 719–738 px in a 608 px box: the footer jumps when it arrives in view (CLS 0.067) | P1 | the box is the form's height | `ac37151` |
| 15 | lead-form page | all | fields re-checked on every keystroke after a submit | P1 | checked on blur, before and after a submit | `ac37151` |
| 16 | lead-form page | all | the pincode takes any length | P1 | six digits | `ac37151` |
| 17 | every page | 1024–1920 | the footer's links are 36 px tall, 40 px apart; its contact links 17 px, 31 px apart (fine pointers; WCAG 2.5.8 passes on spacing) | P2 | 44 px rows would move every desktop baseline: decide with the launch review | — |
| 18 | every page | all | the provisional wordmark's second line is 9 px | P2 | goes with the owner's logo (RULES §3.1 allows the provisional wordmark) | — |
| 19 | every page with a cart | all | the cart badge's digit is 11 px, off the scale (micro is 12) | 13A | **Fixed** (13A, D82): `--text-micro`; the 18 px pill holds two digits and "99+" | `2189ba2` |
| 20 | home | 1024–1920 | the category tiles' label is 17 px, off the scale | 13A | **Fixed** (13A, D82): `text-body-lg` on the text tiles (the home's and the CMS block's) | `73970b1`, `32cfc55` |
| 21 | everywhere | all | the same thing in different words: "WhatsApp", "WhatsApp us", "WhatsApp the workshop", "Talk to our workshop"; the lead form's "Phone" beside "Mobile number" everywhere else; "Create account" and "Create an account"; the heart's "Save …" beside the cart's "Save for later" (another list) | P2 | one glossary for Prompt 14's copy pass | — |
| 22 | sign-in, account, checkout | all | forms are checked when submitted (plain forms that work without JavaScript, D55, D58), not field by field on blur | P2 | blur checks with JavaScript as an enhancement | — |
| 23 | cart | phones | the floating button can sit over right-aligned words (the summary's amounts) while the page scrolls; never over a control | 13A | **Fixed** (13A, D82): below 1024 the button steps aside while the page has a summary, which has its own "WhatsApp us" (CSS only) | `be8b80b` |
| 24 | 404 | 1024, 1440 | CLS 0.004 and 0.002 (under the 0.05 budget) | 13A | **Fixed** (13A, D82): the late element was the header's icons, parsed after the navigation's long markup; from 1024 the bar's last track is their own width, so the navigation keeps its place (what is left is the fonts' swap, about 0.0004) | `7ef98af` |
| 25 | product, cart | all | the delivery estimate needs a pincode first: not readable at a glance on a first visit | 12B | **BC-38** (12B, D74): "Usually delivered in {min}–{max} days" from the public settings until a pincode gives the exact estimate | `fa8fdf8` |
| 26 | everywhere with images | all | sharpness and aspect ratios of real renditions not judged (fixture images) | 12B | **Re-run on the local stack** (12B, D77): 446 images at 390 (DPR 2.625) and 1440 (DPR 1 and 2), see below. 0 stretched; cards, listings, thumbnails and the product page at DPR 1 are never enlarged. 11 are enlarged past 1.1×, and the fixes are in the media, not the pages (**the renditions ask**, raised as "BC-42", not registered yet, D78) | — |
| 27 | product | 390 × 844 | the stock line ("In stock") sits at 935 px, just below the first screen; the sticky bar shows the name and the price only | 13A | **Fixed** (13A, D82): the stock word beside the price in the sticky bar (its lazy chunk; the page stays 149.6 KB) | `cd29505` |

**Counts**: 16 P1 found and fixed (one of them Part B's), 9 P2 for Prompt 14, 2 for 12B (one of
them a backend gap, BC-38); both closed in 12B.

**Finding 26, the real renditions (12B).** `.artifacts/b12b/images.mjs` runs on the e2e:real build
(:3101) against the local API. It covers the home, `/products`, `/collections`, a root and a child
category, a product page and a search. For each visible image in `main` it checks:

* whether it is stretched (`object-fit: fill` at another ratio);
* how much the browser enlarges the file it chose: device pixels per file pixel, where
  `cover` counts the side it fills.

With a `w` srcset, `naturalWidth` is density-corrected, so the file's width is the chosen
candidate's descriptor.

The 11 enlarged images:

* the home's full-width blocks: 1425 CSS px wide on a desktop, built from LARGE (1024 px, the
  API's largest rendition, from a 1200 px original). 1.39× at DPR 1, 2.78× at DPR 2;
* on a phone, the hero's portrait crop of that landscape LARGE: 1.76×;
* the product page: on a phone the MOBILE rendition (750 px) at 1.44×, and at DPR 2 the 700 px
  main image from LARGE at 1.37×.

The pages' `sizes` already ask for enough; the browser takes the largest file there is. The asks
are **the renditions ask** (raised as "BC-42", not in the register yet, D78: a rendition of at
least 1920 px, ideally 2560, for full-bleed slots, and a larger MOBILE, about 1080 px) and, for
the admin, a portrait `mobileMediaId` on each hero slide.

BC-11's 4:5 tiles: no page on the local stack draws an imaged category or collection tile. One
root category has an image, but the home's CATEGORY_CIRCLES do not include it, and no collection
has one. So the check is by the numbers, with the API's tile renditions (SMALL 320, MEDIUM 640,
LARGE 1024 wide):

* `subTile`: 230 px at 1440 needs 230 device px at DPR 1 (SMALL, 0.72×) and 460 at DPR 2 (MEDIUM,
  0.72×); `calc(30vw - 14px)` on a 390 phone needs 270 (SMALL, 0.84×);
* `gridTile`: 322 px at 1440 needs MEDIUM at DPR 1 and LARGE at DPR 2 (0.63×); `calc(50vw - 26px)`
  on a phone needs 444 (MEDIUM, 0.69×).

None is enlarged.

## Baselines re-recorded (for findings 1, 4, 12 and 13 only)

24 phone baselines, each compared row by row with its old image first: the footer's contact rows
grew 45 px on all 24 (finding 4); `listing`, `listing-filtered`, `listing-zero` and
`search-results` lost the drawn count (12); `search-zero` has one primary button (13);
`checkout-details`, `-review`, `-placed` and `account-home`, `-login`, `-register`, `-order` no
longer show the floating button (1; within tolerance until the footer change). `home-cms-390` also
predated Prompt 07's fix-up `e9cf094` (the hero's call to action leaves the button's lane), a
difference the 1 % tolerance had hidden. All in `506d401`; no 1440 baseline changed.

## Checked and fine

* **Forms**: every field has `autocomplete` (`name`, `email`, `tel`, `postal-code`,
  `address-line1/2`, `address-level1/2`, `username`, `current-password`, `new-password`; `off` for
  the coupon and the order number); pincodes `inputmode="numeric"`, `maxlength="6"`; mobiles
  `type="tel"`, sent as ten digits (D61); rupees with lakh grouping (`₹1,23,456`, unit-tested).
* **States**: empty (cart, wishlist, search, listing), error with retry (a failed listing, the
  account and checkout "Try again"), success (notices, the confirmation), loading (results dim
  while a new address renders; personal pages render on the server).
* **Colour is never the only signal**: stock says "In stock", "Only a few left", "Out of stock",
  "Made to order"; problems are words in an alert; swatches carry their names.
* **Price at a glance**: the product page's first screen at 390 shows the price with GST, the
  options and the sticky Add to cart (stock just below it: finding 27); the cart shows each line's
  price, quantity and issues and the summary's money.
