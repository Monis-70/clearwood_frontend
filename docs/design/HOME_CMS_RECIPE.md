# HOME_CMS_RECIPE — building the ClearWood homepage in the admin

> A step-by-step recipe the owner can follow in **Content › Pages → Home**, using only block types
> that exist today (`shared/src/cms/blockRegistry.ts`, 22 types). It produces the composition in
> `PAGE_BLUEPRINTS.md` §3. Nothing here requires a storefront code change.

---

## 0. Before you start

* **What production looks like right now**: the HOME page is **published with zero blocks**.
  Until a block is added, the storefront renders its **fallback composition** (§6) — a typographic
  hero from `seo.default_description` and `site.usp_lines`, a category index from the category
  tree, product rails that hide themselves when empty, the services tiles, global FAQs, and an
  enquiry close. It is deliberately honest: no invented product, testimonial, statistic or image.
  Adding **any** block replaces the whole fallback with the CMS composition, so add the hero first
  and then work down — never publish a page that has only a middle block.
* **Registry limits** (the admin enforces them):

  | Block | Limit per page |
  | --- | --- |
  | `Hero slider` | **1** |
  | `Countdown deal` | **2** |
  | `Newsletter signup` | 2 (but **the storefront renders nothing** — do not use it) |
  | `Custom HTML` | **5** |
  | everything else | unlimited |

* **Publish rules**: each block has a stricter *publish* schema than its draft schema. A block that
  fails it blocks the page with `PAGE_NOT_PUBLISHABLE`. The ones that bite: `Hero slider` needs
  **at least one slide with an image and a headline**; `Split banner` needs **exactly two** panels,
  each with an image and a headline; `Full-width banner` and `Image with text` need an image (and
  `Image with text` a headline); `Category circles` needs at least one category; `Product grid` and
  `Product carousel` need products **or** a collection **or** a category; `Countdown deal` needs a
  collection, a headline and an end date; `Lead form` needs a form key and a headline; `USP strip`,
  `Trust badges` and `Instagram grid` need at least one item.
* **Device**: the page is rendered per device class (`?device=DESKTOP|MOBILE`, otherwise from the
  user-agent) and cached for 300 s. Changes appear on the storefront within **5 minutes**.
* **Images**: upload them first in **Media** (or from the picker inside the block). Shapes and
  minimum sizes are in `MEDIA_BRIEF.md`. A block whose image is missing is either unpublishable or
  renders nothing — never a broken frame.

---

## 1. The recipe, in order

### 1 · Hero slider  *(`Hero slider`, max 1)*

| Setting | What to enter |
| --- | --- |
| Slides | **3** is right; 8 is the maximum. Fewer is better than repetitive |
| Image | 16 : 9, ≥ 1920 × 1080 (recommend 3200 × 1800). Keep the **left 46 %** visually calm |
| Mobile image | 4 : 5, ≥ 1080 × 1350. Keep the **bottom 40 %** calm |
| Alt text | describe the room, not the brand |
| Headline | ≤ 8 words. It is the page's display type |
| Subheadline | one sentence, ≤ 20 words |
| CTA label / URL | e.g. "Shop sofas" → `/sofas`. Use a **real category or page path**, never `/c/...` |
| Text colour | leave it light for dark photographs, dark for pale ones. The storefront applies a scrim that guarantees legibility and **will override a colour that cannot reach 4.5 : 1** |
| Autoplay | **6000 ms**, or **0 to disable**. A pause control is always shown either way |
| Show dots | on |

> Only the **first** slide is treated as the LCP image. Put the strongest photograph first.

### 2 · Shop by category  *(`Category circles`)*

* Title: "Shop by room" or "Shop by category".
* Categories: pick **4 or 8** root categories (four fill a desktop row, two a phone's) in the
  order you want them read; any count still fills its rows (14C: one, two and three widen to fill,
  five ends three and two), but do not add all 14.
* Show labels: **on**. The names hide only when **every** category has a picture; a category
  without one gets a quiet panel with its initial and its name below, like the others (14C).
* Note: the circles use each category's **icon image**, which **cannot be set in the admin today**
  and needs **BC-3** to render at all. Until then the storefront renders typographic tiles with the
  category name — which is why the labels matter.

### 3 · Why ClearWood  *(`USP strip`)*

* **4 items** (the block allows 8; four fits one row at every width).
* Title ≤ 5 words, subtitle ≤ 12 words each.
* Icon: a simple 1 : 1 line mark, 1.5 px stroke, ≥ 160 px — **for every item or for none**: the
  strip shows icons only when all of them have one (14C), otherwise a walnut line above each.
* Say only what is true and checkable: in-house manufacturing, made to order, solid wood, warranty
  period. **Do not restate the seeded "25,000+ homes furnished since 2009" line unless it is
  verified** — it came from the seed, not from the business.

### 4 · New arrivals  *(`Product carousel`)*

* Title "New arrivals"; Subtitle optional.
* Source: choose the **`new-arrivals` collection** (or the New Arrivals category). Leave
  `productIds` empty so the rail stays current on its own.
* Limit **12**; Show view all **on**.
* Do not hand-pick products here — the whole point is that the rail maintains itself.

### 5 · The workshop story  *(`Image with text`)*

* Image: 3 : 2, a real workshop or material photograph (this is the block that proves "made in our
  own workshop").
* Image position: **Left**.
* Headline: the promise in ≤ 8 words. Body: ≤ 120 words — the storefront caps the measure at 68
  characters, so long paragraphs simply become tall.
* CTA: "How we build" → `/about-us` (**the slug is `about-us`, not `/about`**).
* **The espresso band (14C)**: in the block's settings, set **CSS class** to `band-dark`. The block
  is then drawn on the deep espresso band, light words on dark, the one dark band the page may have
  (if two blocks ask for it, the first wins). Use it for this story block only. It also works on
  `Rich text`, `Testimonials`, `USP strip` and `Split banner`.

### 6 · Services and rooms  *(`Split banner`, then `Lead form`)*

* `Split banner` — **exactly two** panels, both with an image (3 : 2) and a headline:
  * "Contract based work" → `/contract-based-work`
  * "Complete interior solutions" → `/complete-interior-solutions`
* Then a `Lead form` block:
  * Form key **`home-interiors`** (the other valid keys are `bulk-order`, `become-a-partner` and
    `contract-work`; a key that no form serves produces an enquiry nobody routes);
  * Headline "Planning a whole home?"; Button "Start an enquiry";
  * Image optional.

### 7 · Best sellers  *(`Product grid`)* — or `Featured collection`

* `Product grid`: title "Best sellers", source = the `best-sellers` collection, limit **8**,
  columns **4**. The storefront honours 2 / 3 / 4 columns; **4 is the maximum it will render** at
  1440 because a wider card exceeds the 640 px MEDIUM rendition (DECISIONS D1). Choosing 5 or 6
  will simply render as 4.
* Or `Featured collection` when you want the collection's own banner and a "View all" link.

### 8 · Made to order, explained  *(`Trust badges`)*

* Three items, each a label + caption: "Designed and cut in our workshop", "Built to your order",
  "Delivered and installed". Icons optional.
* This is the block that turns a long lead time into a selling point. Keep the numbers in the
  product data (lead times per product), not in this copy.

### 9 · Film  *(`Video`)* — **only if ClearWood has a video**

* URL must be YouTube or Vimeo (the allow-list lives in Content › Site settings → *Allowed video
  hosts*).
* Add a **poster image** (16 : 9) — the storefront shows a click-to-load facade, so the poster is
  what visitors see.
* Autoplay: **off**.
* If there is no video, **omit the block**. Do not add an unrelated clip.

### 10 · Testimonials  *(`Testimonials`)*

* Title "What our customers say"; Featured only **on**; Limit **3 or 6** (three to a desktop row;
  any count fills its rows since 14C, a single quote spans the row).
* **Only publish testimonials the owner can stand behind.** The 8 seeded ones were written for the
  demo; confirm or replace them in Content › Testimonials first.

### 11 · Visit the workshop  *(`Store locator`)*

* Title "Visit us"; pick the stores; Show map on.
* Only confirmed, real stores. Three are seeded (Peenya, Indiranagar, Chennai); confirm each.

### 12 · Questions  *(`FAQ accordion`)*

* Title "Common questions"; Visibility **GLOBAL**; Limit **6**.
* Leave `faqIds` empty so it follows the FAQ library.

### 13 · Close with an enquiry  *(`Lead form`)*

* Form key `home-interiors` (or `bulk-order` if the business prefers volume leads).
* Headline "Tell us what you're building"; Button "Send enquiry".

### Optional · `Countdown deal` (max 2)

Only during a real, dated campaign. It needs a collection, a headline and an end date. The
storefront shows the countdown visually but announces the **end time** to assistive technology —
so write a headline that still makes sense without the ticking numbers.

### Rich text and content pages: headings (F11)

The page already has its title as its one main heading. Start the words you write with
**Heading 2**, then Heading 3 under it, never skipping a level (UX_AUDIT_14 F11).

### Do not use

| Block | Why |
| --- | --- |
| `Newsletter signup` | there is **no subscribe endpoint**. The storefront renders nothing at all for it, so it is dead weight in the page and in the cache |
| `Brand strip` | ClearWood is a single brand; a row of one logo says nothing |
| `Custom HTML` | only for something no other block can do. It is sanitised on save and **re-sanitised on the server** before rendering, so scripts, styles and event handlers are stripped. Max 5 |
| `Spacer` | the storefront already applies the section rhythm from `DESIGN_LANGUAGE.md`; a manual spacer breaks it. Use it only to separate two blocks of the same background |

---

## 2. Ordering rules the storefront relies on

1. **The hero is first.** If the first block is not `Hero slider`, `Banner full` or
   `Image with text`, the page starts with a heading against the header and looks unfinished.
2. **Discovery second** — `Category circles` (or a `Product carousel`). Never a trust block second.
3. **Never two product blocks in a row.** Put a story, a USP strip or a banner between them.
4. **At most one cream band in any three sections.** The storefront alternates backgrounds
   automatically; six commerce blocks in a row defeat it.
5. **End with an enquiry.** Made-to-order furniture converts through conversation.
6. Keep the page to **11–14 blocks**. Beyond that, the payload and the scroll both suffer.

---

## 3. After you publish

* The storefront picks the change up within **5 minutes** (CMS cache 300 s). To see it at once, the
  developer can call `POST /_cw/revalidate`.
* Check it at a phone width too: the page is cached **per device class**, and `Hero slider` and
  `Full-width banner` use their *mobile* image there.
* Check that every CTA URL resolves. Category links must use the **flat** slug (`/sofas`), page
  links the **real page slug** (`/about-us`, `/contact-us`, `/shipping-policy`,
  `/cancellation-policy`, `/warranty-policy`, `/privacy-policy`, `/terms-and-conditions`).

---

## 4. What the storefront shows while the home page has zero blocks

Exactly this, and nothing more (see `PAGE_BLUEPRINTS.md` §3b):

1. a **typographic hero** on cream: the first `site.usp_lines` entry as an eyebrow, the home page's
   `seo.description` as the headline, and two buttons — "Shop all furniture" and "Talk to our
   workshop";
2. **Shop by category** — the root categories from `/catalog/categories/tree` as typographic 4 : 5
   tiles;
3. **Why ClearWood** — `site.usp_lines` as a strip;
4. **New arrivals** — `/catalog/new-arrivals`, hidden entirely when empty;
5. **Best sellers** — `/catalog/best-sellers`, hidden entirely when empty;
6. **Services** — Contract Based Work and the Complete Interior Solutions children, from the tree;
7. **Common questions** — `/content/faqs?visibility=GLOBAL`;
8. an **enquiry form** (`home-interiors`).

Testimonials and stores are **not** in the fallback until the owner confirms they are real.
In production today, with no products, steps 4 and 5 render nothing — so the page is short and
honest rather than padded.

---

## 5. Colours for the announcement bar and banners (14C)

The announcement bar and the banners take a background and a text colour typed in the admin. Pick
**only these pairs**: they are the shop's own palette (direction A, `docs/design/DIRECTIONS.md`)
and each passes WCAG AA for its words. A colour outside them (14A's capture showed a navy bar)
makes the shop look like two shops; the storefront will still refuse a text colour that cannot be
read, but it cannot make a foreign colour belong.

| Use | Background | Text | Contrast |
| --- | --- | --- | --- |
| The quiet default (most announcements) | `#F2ECE3` cream | `#1E1A16` ink | 14.7 : 1 |
| A firm notice (holidays, delivery changes) | `#1E1A16` ink | `#FAF7F2` ivory | 16.2 : 1 |
| The workshop's voice (stories, launches) | `#2A211B` espresso | `#F5EFE6` | 13.8 : 1 |
| An offer or a call to act (sparingly) | `#8F4A2B` clay | `#FFFFFF` white | 6.6 : 1 |
| A warm aside | `#8A5A3B` walnut | `#FFFFFF` white | 5.8 : 1 |

Ask (for the admin, 14C L17): the colour pickers should offer exactly these as presets.