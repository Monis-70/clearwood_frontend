# UX audit 14 — Prompt 14A: the shop that runs today

The storefront as a shopper meets it before online payment (Prompt 15) and Shiprocket (Prompt
16): cash on delivery and manual shipping. Run on the fake API (the STACK GATE was not opened:
the real-API runs stay owed to 13B's Step 0). Started at `7d965bd` (origin/main), backend pinned
at `a143814`. Decisions: DECISIONS D84 – D91. Words: [COPY_GLOSSARY.md](COPY_GLOSSARY.md).

## How it was looked at (Q1)

* **The width matrix** (`ux/`, `playwright.ux.config.ts`; `npm run ux:matrix`, then
  `npm run ux:gallery`): **74 states on 39 routes** (every route of the shop and the branded
  404) at the **12 widths** of RULES (320, 375, 390, 412, 480, 768, 820, 1024, 1280, 1366, 1440,
  1920), **signed out, signed in, and without JavaScript** where a page is meant to work without
  it: **1,869 captures** (746 signed out, 307 signed in, 816 without JavaScript). The states
  include the empty cart, out of stock, made to order, a very long name (the fake's unlisted
  `fixture-long-name`), many items, filters applied and none matching, every account and
  checkout step, the order states, and each form's refusal.
* **Each capture is measured, not only photographed** (`ux/capture.ts`): horizontal overflow,
  text clipped or cut by its box, controls covered by another element, touch targets under
  44 px (RULES §8), type under 12 px, raw API values (`MADE_TO_ORDER`, `undefined`, ISO dates,
  `[object …]`), money not in ₹ with Indian grouping, dates not in IST, layout shift during load
  (CLS > 0.01), a blank `main`, the heading order, and axe (WCAG 2.2 AA) on every capture with
  JavaScript.
* **The gallery** the owner can open: `.artifacts/ux-14a/index.html` (route × width, each cell
  linking its screenshot and its problems; `summary.json` beside it). Git-ignored: regenerate
  with `npm run ux:matrix && npm run ux:gallery` on the fake stack (`UX_REDO=.` re-captures what
  exists).
* **Re-captured after the fixes**, on 14A's final code (all 1,869 again): `.artifacts/ux-14a/` is
  the shop as it is now; the audit's own captures are kept in `.artifacts/ux-14a-before/`.
  Captures with each signal, before → after: touch targets under 44 px 245 → 0, covered
  controls 9 → 2, console errors 60 → 36, HTTP errors 24 → 0. What is left is known: F9's 9 px
  wordmark line (1,813), the rail's Apply button hidden until focused from 1024 (70 clipped, 2
  covered at 1920 without JavaScript), dialog states with the page's `h1` behind the dialog (56:
  the menu, the mini cart, the search, and now the filter sheet, which F1 made a modal), and the
  branded 404's own status (36). The 24 HTTP errors were the long-name piece before the fake
  could answer it (D85).

What the matrix found **nothing** of, at any width or state: horizontal overflow, an axe
violation, a raw API value, money or a date in the wrong form, a layout shift above 0.01, a
blank page. What it found is below. Some of its signals were the tool's own and were not filed:
two fixed in the tool (`5cc73b5`: 44 × 44 targets measured at 43.98 px; the fake answering 404
for the long-name piece), two read for what they are (the rail's Apply button, hidden until it
has focus, measured as clipped or covered; a dialog state, whose page `h1` is behind the
dialog).

## Findings

P1 = a shopper can be misled, blocked or lose an order, or an accessibility failure. P2 =
consistency and polish. Every fix has a test that fails without it (named in its commit).

| Id | Route | Width | State | What is wrong | P | Fix | Owner | Commit |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | listings, search, collections | 320 – 820 | filter sheet open | Focus leaves the open filter sheet (Shift+Tab reaches the page behind it); the sheet is no dialog and the page behind is not inert (WCAG 2.4.3, 2.4.11) | P1 | while open: `role=dialog`, `aria-modal`, everything outside inert, Tab wraps inside | STOREFRONT | `12bd1b1` |
| F2 | filtered listings, search | all | filters applied | Applied-filter chips and "Clear all" 36 px tall; "Clear all filters" in the zero state 17 px | P1 | 44 px hit areas (`cw-hit`) | STOREFRONT | `45b18fd` |
| F3 | mini cart | all | open | A line's name link 26 px tall (the cart page's was fixed in 12A) | P1 | `cw-hit` | STOREFRONT | `766a67c` |
| F4 | every page | 1024 – 1920 | — | UX_AUDIT_12 row 17: footer links 36 px, contact links 17 px from 1024 | P2 | 44 px rows at every width | STOREFRONT | `4cf4240` |
| F5 | product page | 320 | sticky bar | The stock word is cut ("Only a few l…", "Made to ord…") | P2 | the word never shrinks; the name gives way below 360 | STOREFRONT | `a9cfbde` |
| F6 | product cards | 320 – 480 | made to order, pre-order | The lead time is cut ("ships in ~2…") and says "~21 days" where the cart says "about 21 days" | P2 | "Made to order · about 3 weeks" (`leadTimeText`), up to two lines | STOREFRONT | `870edd8` |
| F7 | every page | 320 | an announcement | The announcement is cut to one line | P2 | wraps to two lines on phones | STOREFRONT | `c1038e8` |
| F8 | listings, search, collections | all | — | Heading order: the cards' `h3` straight under the page `h1` | P2 | a visually hidden `h2` "Products" over the results | STOREFRONT | `26b3edc` |
| F9 | every page | all | — | UX_AUDIT_12 row 18: the provisional wordmark's 9 px line | P2 | **left**: waits for the owner's logo (RULES §3.1) | STOREFRONT | — |
| F10 | CMS hero | 320 – 767 | 2 – 4 slides | Slide dots are 32 px targets; 44 px dots do not fit at 320 | P2 | below 768 the bar says "1 / 3" (previous and next do the dots' work); dots from 768 at 44 px | STOREFRONT | `c8d6edd` |
| F11 | a CMS page | all | the admin's rich text | The content skips a heading level (an `h3` under the page `h1`) | P2 | **left**: content guidance (start at `h2`); the storefront renders the admin's headings | ADMIN | — |
| F12 | the product page | phones | the first tap on "Check delivery to your pincode" | The field the shopper taps is replaced while its live check loads, so the keyboard falls to the page (a phone's keyboard closes) and what was typed meanwhile is lost (8 in 8 on a Pixel 7; WCAG 3.2.1). Found by a gate pass; its first fix held most of the time, and the final gate's third pass found why not: right after load the sticky bar's render made React drop the boundary's server HTML (field included) and render it afresh | P1 | the delivery check is memoised, so on a direct load the field stays the server's and the island hydrates it in place (as on the desktop); where the island does replace a form (a visit from a listing), its own field takes over the keyboard and what was typed in the same task (`restoreTouchedFocus` in a layout effect) | STOREFRONT | `2b7e456`, `7466fd3` |
| R22 | sign-in, register, codes, account forms, checkout details, tracking | all | typing | UX_AUDIT_12 row 22: fields are checked only on submit, by the browser's own bubbles | P2 | `FieldChecks`: each field checked as the shopper leaves it, in the glossary's words; a submit with problems says them all and focuses the first; without JavaScript nothing changes | STOREFRONT | `3ee14e9`, `d970a96` |
| C1 | every page | all | — | UX_AUDIT_12 row 21: one thing in several words (WhatsApp ×4, the enquiry button ×4, phone / mobile number, email address, Create account, Track order…) | P2 | the glossary; a unit test keeps the synonyms out of `src/` | STOREFRONT | `bf7e763` |
| C2 | every refusal | all | a failure | "It isn’t you" and "It isn't you"; 14 straight apostrophes in visible copy | P2 | ’ everywhere a shopper reads | STOREFRONT | `bf7e763` |
| C3 | cards, cart, product page | all | made to order, pre-order | One lead time said three ways ("~21 days", "about 21 days", "about 3 weeks") | P2 | `leadTimeText` everywhere | STOREFRONT | `870edd8` |
| C4 | mini cart, enquiry, every flow with a limit | all | 429 | A limit said three ways | P2 | one sentence through `describeError` (BC-32's words) | STOREFRONT | `bf7e763` |
| C5 | checkout details | all | a pincode not served | "Talk to us and we’ll find a way." beside every other "Please contact us and we’ll help." | P2 | the glossary's sentence | STOREFRONT | `bf7e763` |
| E1 | `/`, `/collections`, `/help` (static pages) | all | the API fails while the page regenerates | A plain-text "Internal Server Error" (500, 21 bytes), with and without JavaScript: an error thrown inside `'use cache'` fails the whole regeneration even when the page catches it | P1 | D88: a failed cached read is a short-lived value, thrown only outside the cache | STOREFRONT | `f6e1bc3` |
| E2 | product, search, FAQ, help, CMS pages, collection, shared wishlist | all | the page's own read fails | Next's error document: the error boundary with JavaScript, **a blank page without it** (no header, no footer) | P1 | D88: the page says what it could not load (`LoadProblem`, `PageUnavailable`) on the server, with Try again; noindex where its title comes from that content | STOREFRONT | `f6e1bc3` |
| E3 | `/collections`, `/stores` | all | the read fails | A failure read as an empty shop ("New collections are on their way", "No showrooms are listed right now") | P1 | the failure is said; an empty answer keeps its empty state | STOREFRONT | `f6e1bc3` |
| E4 | every page that reads settings | all | settings fail | The page threw for want of settings the shell already did without | P1 | `getSettings` answers "no settings" (every switch off) on a failure | STOREFRONT | `f6e1bc3` |
| E5 | `/` | all | the whole API down, no last answer | An empty `h1` in an empty band | P1 | "We couldn’t load the shop" when no section has anything to show | STOREFRONT | `f6e1bc3` |
| E6 | `/enquiry/{form}` | all | the sources that offer forms fail | "We couldn’t find that page" for a form a failed source may offer | P2 | unknown only when every source answered | STOREFRONT | `f6e1bc3` |
| E7 | `/track-order/shipment` | all | a proxy's 413 | "That file is too large. Please choose a smaller file." (the shop sends no files) | P2 | a read's 413 is our side's failure; a form's 413 has words without "file" | STOREFRONT | `bf7e763` (words), `f6e1bc3` |
| E8 | the fake API | — | a live CMS page | The fake's resolver answered NOT_FOUND for live pages (the backend answers PAGE since BC-19), so the e2e reached a check the real stack never does | P2 | the fake answers PAGE (`redirect.service.ts` `findEntity`) | STOREFRONT (tests) | `f6e1bc3` |
| N1 | listings | 390 | opening Filters (phone, 4× CPU) | INP 216 ms (RULES: 200 ms): F1's inert page in the same task as the tap | P2 | the page turns inert one frame after the sheet paints | STOREFRONT | `12bd1b1` (with F1) |
| S1 | every public page | — | a link shared (WhatsApp) or crawled | Open Graph was the shop's name and description on every page, no `og:url`; a CMS page without an OG image had no Open Graph; a lead form without an intro no description | P2 | each page's own Open Graph (`pageOpenGraph`); the description falls back to the shop's | STOREFRONT | `f6e1bc3` (with E1 – E8) |

**Counts.** **28 findings**: **9 P1** (F1, F2, F3, F12, E1, E2, E3, E4, E5) and **19 P2**. By
owner: **27 STOREFRONT** (E8 in its tests), **1 ADMIN** (F11), **0 BACKEND**. **26 fixed**, **2
left**: F9 waits for the owner's logo, F11 is the admin's content.

Accepted as designed (not findings): a card's category eyebrow is one line and ends in "…" for
a long category name (the full name is on the product page and in the breadcrumb); the sticky
bar is 69 px with its 1 px border where the page reserves 68 px (no overlap measured).

## The glossary (Q2)

[COPY_GLOSSARY.md](COPY_GLOSSARY.md): the things and their names (Mobile number, Email, Pincode,
Sign in, Create an account, Code, Wishlist, Save for later, Cart, Cash on delivery, Place order,
Track an order, Track a shipment, Delivery, Enquire now, WhatsApp us), stock and lead times,
orders and delivery, money (₹, Indian grouping), dates in IST, the refusals and limits, and the
one pattern for a page the API could not give its content (D88).
`src/tests/copy-glossary.test.ts` fails on any known synonym in `src/` (comments and the
shopper's own pre-filled WhatsApp message excepted).

## Accessibility (Q3)

* **axe (WCAG 2.2 AA)** on every capture with JavaScript in the matrix — every route at all 12
  widths (390 and 1440 included), signed out and signed in: **0 violations**.
* **Keyboard alone** (`e2e/keyboard.spec.ts`, 1440): browse → a piece → the cart (the drawer
  gives focus back); the cart → checkout (cash on delivery) → the order page; an order page →
  cancel; sign in, create an account, sign in with a code; each account page from its
  navigation; search from the header (the dialog gives focus back) → a result; track an order
  and a shipment. **At every one of the stops on the way, focus shows** (the global
  `:focus-visible` ring, or a radio's dot); none was unreachable.
* Dialogs and drawers return focus (the mini cart, the search dialog, the filter sheet — F1 —,
  the enquiry dialog and the account's confirmations, each in its spec); reduced motion is
  respected (the hero stops, `cms.spec.ts`, `cms-home.spec.ts`).
* Touch targets: F2, F3, F4 and F10 fixed; the matrix measures every control at every width.
* Row 22 (`FieldChecks`): a field's problem is said at the field as the shopper leaves it
  (`aria-invalid`, `aria-describedby`), never while they are still pressing a button of the form.
* F12, found by a gate pass and measured on a Pixel 7: the first tap on the product page's
  delivery field could lose the keyboard and the first digits, because the field was replaced
  while its live check loaded (right after load, the sticky bar's render made React drop the
  boundary's server HTML). The field now stays the server's until the island hydrates it in
  place; where a form is replaced (a visit from a listing), the island's own field takes over in
  the same task. Two phone tests read where the keyboard is at the moment of any replacement.

## Performance (Q4)

Lighthouse 13.7.0 (a dev dependency, D86) on the fake stack's production build, medians of 3;
phone = 390 with Lighthouse's mobile throttling, desktop = 1440; INP from real taps (Event
Timing) with the CPU slowed 4× on the phone (`scripts/perf/lighthouse.mjs`,
`.artifacts/perf-14a/summary.json`). The final run, on 14A's last code (the machine shared with
the backend's Phase 3 and the admin's pass; INP's first run, before N1's fix, in brackets):

| Page | LCP phone / desktop | CLS | TBT phone | INP phone / desktop | Score phone |
| --- | --- | --- | --- | --- | --- |
| Home | 1,217 / 589 ms | 0 | 65 ms | 64 (40) / 24 ms | 100 |
| Listing | 933 / 587 ms | 0 | 126 ms | 176 (**216**) / 24 ms | 99 |
| Product | 949 / 599 ms | 0 | 103 ms | 240 under load, 136 re-measured (96) / 48 ms | 99 |
| Cart | 859 / 545 ms | 0 | 101 ms | under 16 / under 16 ms | 99 |
| Checkout review | 775 / 577 ms | 0 | 217 ms | 80 (64) / under 16 ms | 96 |
| Account | 759 / 649 ms | 0 | 129 ms | 64 (32) / 32 ms | 99 |
| Shipment page | 859 / 652 ms | 0 | 107 ms | 64 (40) / 32 ms | 99 |

All inside RULES (LCP ≤ 2.5 s, target 2.0 s; CLS ≤ 0.05; INP ≤ 200 ms). The listing's
"Filters" tap on a phone was over (216 ms): F1 made the page behind the sheet inert in the same
task; it now waits one frame (N1, D86: 152 ms over seven taps, 176 in the final run). The product
page's 240 ms is the busy machine's (its "Add to cart" path is unchanged; seven taps right after:
136 ms median); 14B re-measures on a free machine. The cost of the enlarged full-width images
until the renditions ask lands is named in D86: the fake's 16 px images can't show it; on
Lighthouse's mobile throttling a 200 KB hero photo enlarged 1.76× arrives about 0.8 s later —
inside 2.5 s, not the 2.0 s target.

## SEO (Q5)

A production-like build (its own site URL, no preview tools) read as a crawler
(`scripts/seo/check.mjs`, `.artifacts/seo-14a/report.json`): **38 routes, 0 problems** after the
fixes.

| Routes | Robots | Title, description, canonical | Open Graph | Structured data |
| --- | --- | --- | --- | --- |
| 17 public (home, 2 categories, all products, collections, a collection, 4 pieces, a CMS page, FAQ, help, a help topic, an article, showrooms, a lead form) | index, follow | unique title; a description; absolute canonical | the page's own title, description, `og:url`, site name; a piece its image | Product + Offer (price and stock as shown), BreadcrumbList (as shown), CollectionPage, FAQPage (as shown), Organization, WebSite + SearchAction |
| 6 states (a filter, a sort, page 2, search) | noindex, follow | canonical to the clean page | — | as the page |
| 14 private (cart, checkout, wishlist, tracking, account) | noindex, nofollow | — | — | Organization, WebSite |
| the 404 | noindex | — | — | — |

Found and fixed (D90): every page shared the shop's name and description as its Open Graph (a
piece shared on WhatsApp showed the shop's name), no page had `og:url`, a CMS page without an OG
image had none at all, a lead-form page without an intro had no description. Robots and the
sitemaps are the backend's, rewritten to it; the backend's `SITEMAP_BASE_URL` must be the
storefront's origin in production (an ask for the lead, 14B's deploy checklist).

## The error matrix (Q6)

Every page type × the API down, 429, 500, 503, and a proxy's 413 (HTML), 502 (HTML) and 504
(empty), with and without JavaScript (`.artifacts/b14a/error-probe.mjs`: 238 rows on `7d965bd`'s
code, 336 after the fix with the whole API down on seven more page types; after it, every row
answers 200 with an `h1`, the shop's header and no raw text). The representative rows are
`e2e/errors.spec.ts`, its own last project.

| Page | Before (any failure, JS / no JS) | After (both) |
| --- | --- | --- |
| Home | 500 plain text / same | its own sections (the fallback home) from the reads that answered; with nothing to show, "We couldn’t load the shop" + Try again |
| A listing | "We couldn’t load these products" + Try again | unchanged (the pattern, now shared) |
| A category whose landing fails | error document / blank | "We couldn’t load this page" + Try again |
| A product | error boundary / **blank** | "We couldn’t load this piece" + Try again (its `?variant=` kept), noindex |
| Search | error boundary / **blank** | "Results for “…”" + "We couldn’t load the results" + Try again (the query kept) |
| Collections | 500 plain text / same | "Collections" + "We couldn’t load the collections" |
| FAQ | error boundary / **blank** | "Frequently asked questions" + "We couldn’t load the questions" |
| Help centre | 500 plain text / same | "Help centre" + "We couldn’t load the help centre" |
| A help topic, an article | error document / blank | "We couldn’t load this help topic / this article", noindex |
| A CMS page | 404 "We couldn’t find that page" on the fake (E8); error document on the real stack | "We couldn’t load this page", noindex |
| Showrooms | "No showrooms are listed right now" | "We couldn’t load our showrooms" |
| A lead-form page | (renders from cached reads) | "We couldn’t load this form" only when its sources failed |
| Wishlist (a session) | "We couldn’t load your wishlist just now…" | unchanged |
| Shared wishlist | error document / blank | "We couldn’t load this list" |
| Cart, checkout, account, orders | their own calm states | unchanged |
| Shipment | describeError's words; a 413 spoke of a file | the same words; a 413 is our side's failure |
| The whole API down | 500 plain text | each page as above, inside the shop's header and footer; a page whose data this server has seen within the hour shows it as it was |

No row answers 500, a blank page, Next's error document or a raw message any more.
