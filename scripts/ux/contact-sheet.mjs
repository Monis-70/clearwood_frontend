// 14C (B1 – B3, B6): a contact sheet, many captures tiled into one image, so a design review
// spends one image view on what would take dozens (RULES §10's budget). Each tile is the top of
// its capture (at most --crop source pixels), scaled to the tile width, under its label.
//   node scripts/ux/contact-sheet.mjs --design <capture folder> --width <390|1440> --out <file.jpg>
//     the ten states of UX_SET=design, in the order of the audit
//   node scripts/ux/contact-sheet.mjs --spec <file.json>
//     { "out": "...", "tiles": [{ "label": "...", "file": "..." }], "tile": 280, "crop": 2400,
//       "columns": 5, "title": "..." }
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import sharp from 'sharp';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

/** The ten states of 14C, each with the variant UX_SET=design captures (ux/capture.ts). */
const DESIGN = [
  ['home-cms', 'out', 'Home (CMS)'],
  ['home', 'out', 'Home (fallback)'],
  ['category', 'out', 'Listing'],
  ['pdp-made-to-order', 'out', 'Product, made to order'],
  ['cart-lines', 'out', 'Cart'],
  ['checkout-review', 'out', 'Checkout review'],
  ['account-order-confirmed', 'in', 'Order page'],
  ['account-home', 'in', 'Account'],
  ['help-article', 'out', 'Help article'],
  ['not-found', 'out', '404'],
];

let spec;
if (option('--spec')) {
  spec = JSON.parse(readFileSync(option('--spec'), 'utf8'));
} else if (option('--design')) {
  const dir = option('--design');
  const width = Number(option('--width') ?? 390);
  spec = {
    out: option('--out') ?? path.join(dir, `sheet-${width}.jpg`),
    title: `${path.basename(dir)} at ${width}`,
    tile: width > 820 ? 300 : 200,
    crop: Number(option('--crop') ?? (width > 820 ? 3600 : 2600)),
    columns: 5,
    tiles: DESIGN.map(([state, variant, label]) => ({
      label,
      file: path.join(dir, 'shots', variant, state, `${width}.jpg`),
    })),
  };
} else {
  console.error('usage: contact-sheet.mjs --design <folder> --width <px> [--out f] | --spec f');
  process.exit(2);
}

const TILE = spec.tile ?? 280;
const CROP = spec.crop ?? 2400;
const COLUMNS = spec.columns ?? 5;
const LABEL = 22;
const GAP = 8;
const TITLE = spec.title ? 30 : 0;
const escape = (value) =>
  String(value).replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  );

const tiles = [];
for (const { label, file } of spec.tiles) {
  if (!existsSync(file)) {
    tiles.push({ label: `${label} (missing)`, image: null, height: 60 });
    continue;
  }
  const meta = await sharp(file).metadata();
  const height = Math.min(meta.height ?? CROP, CROP);
  const image = await sharp(file)
    .extract({ left: 0, top: 0, width: meta.width ?? TILE, height })
    .resize({ width: TILE })
    .jpeg({ quality: 80 })
    .toBuffer();
  const { height: scaled } = await sharp(image).metadata();
  tiles.push({ label, image, height: scaled ?? 0 });
}

const rows = [];
for (let index = 0; index < tiles.length; index += COLUMNS)
  rows.push(tiles.slice(index, index + COLUMNS));
const rowHeights = rows.map((row) => LABEL + Math.max(...row.map((tile) => tile.height)));
const width = COLUMNS * TILE + (COLUMNS + 1) * GAP;
const height = TITLE + rowHeights.reduce((sum, value) => sum + value + GAP, GAP);

const layers = [];
let top = TITLE + GAP;
for (const [rowIndex, row] of rows.entries()) {
  for (const [columnIndex, tile] of row.entries()) {
    const left = GAP + columnIndex * (TILE + GAP);
    layers.push({
      input: Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${LABEL}"><text x="2" y="16" font-family="Arial" font-size="14" fill="#1e1a16">${escape(tile.label)}</text></svg>`,
      ),
      left,
      top,
    });
    if (tile.image) layers.push({ input: tile.image, left, top: top + LABEL });
  }
  top += (rowHeights[rowIndex] ?? 0) + GAP;
}
if (TITLE)
  layers.push({
    input: Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${TITLE}"><text x="${GAP}" y="21" font-family="Arial" font-size="16" font-weight="bold" fill="#1e1a16">${escape(spec.title)}</text></svg>`,
    ),
    left: 0,
    top: 0,
  });

await sharp({ create: { width, height, channels: 3, background: '#d9d4cc' } })
  .composite(layers)
  .jpeg({ quality: 82 })
  .toFile(spec.out);
console.log(`${spec.out}: ${width}×${height}, ${tiles.length} tiles`);
