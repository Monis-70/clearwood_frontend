// 14C (B3, B6): the owner's galleries, pages to open from the disk (no server). Reads the captures
// of `UX_SET=design` (ux/capture.ts) and writes:
// - .artifacts/design-14c/directions/index.html: directions A, B and C side by side, per state and
//   width (captures in directions/<A|B|C>/);
// - .artifacts/design-14c/index.html: before (design-14c/before) and after (the folder named by
//   --after, default design-14c/directions/A) side by side, and a link to the directions.
// Every checkout and order capture carries the brief's note on the payment step.
//   node scripts/ux/design-gallery.mjs [--after <capture folder>]
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.artifacts', 'design-14c');
const args = process.argv.slice(2);
const after = path.resolve(
  args.includes('--after') ? args[args.indexOf('--after') + 1] : path.join(ROOT, 'directions', 'A'),
);

const STATES = [
  ['home-cms', 'out', 'Home (the admin’s blocks)'],
  ['home', 'out', 'Home (before any block is added)'],
  ['category', 'out', 'A category listing'],
  ['pdp-made-to-order', 'out', 'A product made to order'],
  ['cart-lines', 'out', 'The cart'],
  ['checkout-review', 'out', 'Checkout: review'],
  ['account-order-confirmed', 'in', 'An order'],
  ['account-home', 'in', 'The account'],
  ['help-article', 'out', 'A help article'],
  ['not-found', 'out', 'A page that does not exist'],
];
const WIDTHS = [390, 1440];
const PAYMENT_NOTE =
  'The payment step still shows the old cash-on-delivery words; Prompt 15 replaces them with online payment.';
const NOTED = new Set(['checkout-review', 'account-order-confirmed']);

const escape = (value) =>
  String(value).replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  );

/** One capture as a figure linking the full page, or a note when it is missing. */
function figure(folder, state, variant, width, caption, from) {
  const shot = path.join(folder, 'shots', variant, state, `${width}.jpg`);
  if (!existsSync(shot))
    return `<figure class="missing"><figcaption>${escape(caption)}: not captured</figcaption></figure>`;
  const href = path.relative(from, shot).split(path.sep).join('/');
  return `<figure><a href="${href}"><img src="${href}" alt="${escape(caption)}" loading="lazy"></a><figcaption>${escape(caption)}</figcaption></figure>`;
}

const STYLE = `<style>
body{font:15px/1.5 system-ui,sans-serif;margin:24px;color:#1e1a16;background:#faf7f2}
h1{font-size:24px;margin:0 0 8px}h2{font-size:18px;margin:36px 0 6px}p{max-width:72ch}
.row{display:grid;gap:12px;align-items:start}.row.w390{grid-template-columns:repeat(var(--n),minmax(0,240px))}
.row.w1440{grid-template-columns:repeat(var(--n),minmax(0,1fr))}
figure{margin:0}figure img{display:block;width:100%;height:auto;max-height:900px;object-fit:cover;object-position:top;border:1px solid #e3dace;background:#fff}
figcaption{font-size:13px;color:#6b6058;margin-top:4px}.note{background:#f2ece3;border-left:3px solid #8a5a3b;padding:6px 10px;font-size:13px;margin:6px 0}
.missing{padding:24px;border:1px dashed #8f847a}nav a{margin-right:14px}
</style>`;

function page(title, intro, sections) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title>${STYLE}</head><body><h1>${escape(title)}</h1>${intro}${sections.join('')}</body></html>`;
}

// Directions.
const directions = path.join(ROOT, 'directions');
mkdirSync(directions, { recursive: true });
const dirSections = [];
for (const [state, variant, label] of STATES) {
  for (const width of WIDTHS) {
    const figures = ['A', 'B', 'C'].map((name) =>
      figure(path.join(directions, name), state, variant, width, `Direction ${name}`, directions),
    );
    dirSections.push(
      `<h2>${escape(label)} · ${width} px</h2>${NOTED.has(state) ? `<p class="note">${escape(PAYMENT_NOTE)}</p>` : ''}<div class="row w${width}" style="--n:3">${figures.join('')}</div>`,
    );
  }
}
writeFileSync(
  path.join(directions, 'index.html'),
  page(
    'ClearWood — three colour directions',
    `<p>The same ten pages in each direction, on the shop's test data. <b>A</b> (ClearWood refined) is what the shop uses today; <b>B</b> (Forest and brass) and <b>C</b> (Indigo and teak) are previews. Only the colours change. Click a picture for the whole page. To choose, tell the developer A, B or C: the change is one file. Details: docs/design/DIRECTIONS.md.</p><p><a href="../index.html">Before and after →</a></p>`,
    dirSections,
  ),
);

// Before and after.
const before = path.join(ROOT, 'before');
const sections = [];
for (const [state, variant, label] of STATES) {
  for (const width of WIDTHS) {
    sections.push(
      `<h2>${escape(label)} · ${width} px</h2>${NOTED.has(state) ? `<p class="note">${escape(PAYMENT_NOTE)}</p>` : ''}<div class="row w${width}" style="--n:2">${figure(before, state, variant, width, 'Before (after Part A)', ROOT)}${figure(after, state, variant, width, 'After (14C)', ROOT)}</div>`,
    );
  }
}
writeFileSync(
  path.join(ROOT, 'index.html'),
  page(
    'ClearWood — the design pass, before and after',
    `<p>Ten pages of the shop at a phone's width (390 px) and a desktop's (1440 px), on the shop's test data: before the design pass and after it. Click a picture for the whole page.</p><nav><a href="directions/index.html">The three colour directions →</a></nav>`,
    sections,
  ),
);
console.log(`Wrote ${path.join(directions, 'index.html')} and ${path.join(ROOT, 'index.html')}.`);
