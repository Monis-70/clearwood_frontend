# Copy glossary — the storefront's words

One word for one thing, everywhere a shopper reads it. Written in Prompt 14A (D87) from every
customer-facing string in `src/` and the words the width matrix captured on every page. **What
the admin writes is content, not copy** (menu labels, CMS blocks, announcements, product and
page text): the admin owns it; this glossary covers what the storefront itself says.
`src/tests/copy-glossary.test.ts` keeps the known synonyms out of `src/`.

## Voice

* Plain, warm and short. "We" is ClearWood, "you" is the shopper. One idea per sentence.
* Sentence case for everything: headings, buttons, links, labels ("Add to cart", never "Add To
  Cart").
* A refusal says what happened, then what to do: "That code isn’t right or has expired. Please try
  again, or ask for a new code." Never blame, never a code or a raw message from the API.
* Typographic punctuation: ’ for apostrophes (we’ll, don’t, couldn’t), “ ” for quotes, – for
  ranges (5–7 days), · between facts on one line ("Walnut · Linen"), … for work in progress.
  A message the shopper sends (the WhatsApp text we pre-fill) is theirs and keeps plain quotes.
* British and Indian spellings: cancelled, colour, favourite, centre, catalogue, enquiry.

## Things and their names

| Say | Never | Where |
| --- | --- | --- |
| **Mobile number** (the shopper's; 10 digits) | phone number, phone, contact number | every field and sentence about the shopper's number (checkout, account, addresses, the enquiry form, password hints, closing an account) |
| **Phone** | — | only the shop's own number, in a list of ways to reach it ("Call +91 …", the enquiry receipt) |
| **Email** | email address, e-mail | labels ("Email") and sentences ("the email you ordered with") |
| **Pincode** | PIN code, pin code, postcode, ZIP | everywhere |
| **Sign in**, **Sign out** | log in, login, log out, sign up | buttons, links, headings |
| **Create an account** | Create account, Register, Sign up | the link, the page and its button |
| **Code** ("Send me a code", "a new code") | OTP, one-time password, verification code | sign-in, contact changes, closing an account; "one-time code" only where a code is first explained |
| **Wishlist** | favourites, saved items | the list; a heart's name is "Save {name} to your wishlist" (a toggle: pressed when saved) |
| **Save for later** | — | the cart's own list, never the wishlist |
| **Cart** ("Your cart", "Add to cart") | bag, basket | everywhere |
| **Cash on delivery** | COD, Cash on Delivery, pay on delivery | everywhere a shopper reads it (COD is an API value) |
| **Place order** | Place your order, Buy now | checkout's button |
| **Track an order** | Track order (as a link) | the page and every link to it (the header, the menu, checkout); **Track order** is only the form's button; **Track your order** only where it means the order just placed |
| **Track a shipment** | — | the courier's tracking number page (D80) |
| **Delivery** | shipping (as a charge), postage | the charge and the estimate ("Delivery", "Usually delivered in 5–7 days"); "shipped" and "ready to ship" describe the parcel |
| **Enquire now** | Talk to our workshop (as a button), Send a request, Send us an enquiry, Enquire | every button that opens the enquiry form (also the CMS lead-form block's default label, from the backend); the sentence beside it may speak of "our workshop"; **Send enquiry** is only the form's own button |
| **WhatsApp us** | WhatsApp the workshop, Chat on WhatsApp (as text), Message us | every link or button that opens WhatsApp; **WhatsApp** alone only as a channel's name in a list of ways to reach us (beside the phone and the email); the floating button's name is "Chat with {shop} on WhatsApp" (an icon needs the whole sentence) |

## Stock and lead times

| State | Panel and cart (the full words) | Card, sticky bar (short forms) |
| --- | --- | --- |
| In stock | In stock | In stock (the card says nothing) |
| Low stock | In stock: only a few left | Only a few left |
| Out of stock | Out of stock | Out of stock |
| Made to order | Made to order: ready to ship in about 3 weeks (cart: "Made to order · ready to ship in about 3 weeks") | Made to order · about 3 weeks |
| Pre-order | Pre-order: ships in about 10 days | Pre-order · about 10 days |

A lead time is always `leadTimeText` (`src/lib/product/display.ts`): whole weeks from 14 days
("about 3 weeks"), else days ("about 10 days"); never "~".

## Orders and delivery

* Order statuses: `ORDER_STATUS_WORDS` (`src/lib/account/words.ts`): Confirmed, Being prepared,
  Ready to ship, Shipped, Out for delivery, Delivered, Cancelled, Returned, Refunded, Partly
  refunded, Expired, Waiting for payment.
* Shipments (D62, D80): Expected (only while the parcel is on its way), Delivered, the courier's
  name, the events in the API's customer-visible words.
* An order number is shown whole: `CW/2026-27/000123`.

## Money

* `formatINR` / `formatPaise`: ₹ and Indian grouping (₹1,23,456), no decimals unless the API
  gives paise that matter. Never "Rs", "INR" or "/-".
* "incl. GST" and the breakdown's own words (Subtotal, Delivery, Discount, GST, Total).

## Dates and times

* India Standard Time always (`TIME_ZONE`, `src/lib/format/index.ts`), en-IN.
* In data (orders, shipments, sessions): **20 Nov 2026**; with a time: **20 Nov 2026, 3:04 pm**.
* In running text (an article's date): **1 March 2026**.

## Refusals and limits (the error matrix's words)

| When | Say |
| --- | --- |
| A limit (429) | That was a lot of tries in a minute. Please wait a moment and try again. (with the API's seconds: "Please wait 30 seconds and try again.") |
| Our side failed (5xx, the API down, an answer that is not ours) | Something went wrong on our side. It isn’t you. Please try again in a moment. |
| Too slow (a timeout, 504) | This is taking longer than usual. Please try again. |
| Too large (413, a form that sends text; the storefront sends no files) | That was too much to send at once. Please shorten it and try again. A 413 on a read is a proxy's failure: our side's words above. |
| An action that did not go through | We couldn’t do that just now. Please try again. |
| Offline | You’re offline. We’ll carry on as soon as your connection is back. |
| A field | Please enter your email. · Please check this email. · Please enter a 10-digit mobile number. · Please enter a 6-digit pincode. · Please fill this in. (`src/lib/forms/field-checks.ts`) |

### A page the API could not give its content (D88)

One pattern on every page, rendered on the server (so the same without JavaScript), inside the
shop's header and footer, with any failure (the API down, 429, 5xx, a proxy's 413, 502 or 504);
a page whose title comes from that content (a piece, a category, a collection, a CMS page, a help
topic or article, a form) is `noindex` while it fails (`UNAVAILABLE_METADATA`):

* **Public pages** (`LoadProblem`, `PageUnavailable` in `src/components/layout/page-message.tsx`):
  "We couldn’t load {what}" · "Please try again in a moment." · **Try again** (a link to the same
  address, its query kept). `{what}` names the content: these products, the results, the
  collections, the questions, the help centre, our showrooms, this piece, this page, this
  article, this help topic, this collection, this form, this list, the shop. Under the page's own
  heading when it is known; otherwise the sentence is the heading.
* **Personal pages** (cart, checkout, account, orders, wishlist): "We couldn’t load your {cart,
  checkout, account, wishlist} just now." with what is safe ("Your pieces are safe", "Your cart is
  safe", "Nothing is lost") and **Try again**.
* A page that can do without a piece of its content keeps going without it (the shell's menus,
  the home's rails, a product's gallery, price or questions); the home falls back to its own
  sections, and only says "We couldn’t load the shop" when none of them has anything to show.
* The error boundary ("Something went wrong on our side", with a reference) is for a bug, not for
  the API: a page never throws an API failure at it.

`describeError` (`src/lib/api/errors.ts`) holds the general words; each flow's own refusals live
in its `words.ts` (account, cart, checkout, tracking, shipments) and follow this table.
