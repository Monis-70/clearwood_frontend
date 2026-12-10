// 14C (B6): the width matrix's checks. Reads <UX_OUT>/data (written by `npm run ux:matrix` with
// the same UX_OUT) and fails on what a finished shop never shows: a missing or failed cell,
// horizontal overflow, an axe violation, a touch target under 44 px, a raw API value, CLS above
// 0.01, text under 12 px, and ux/layout.ts's alignment checks (edges, actions, holes, dead space
// between card rows, line length, photo fill). Every other kind the gallery badges may not be
// worse than the capture it is compared with (14A's record unless --against names another).
//   UX_OUT=.artifacts/ux-14c npm run ux:check [-- --against .artifacts/ux-14a]
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};

if (!process.env.UX_OUT) {
  console.error('Set UX_OUT to the capture to check (the folder `npm run ux:matrix` wrote).');
  process.exit(2);
}
const OUT = path.resolve(process.env.UX_OUT);
const AGAINST = path.resolve(option('--against') ?? path.join('.artifacts', 'ux-14a'));

function load(folder) {
  const data = path.join(folder, 'data');
  const cells = new Map();
  if (!existsSync(data)) return cells;
  for (const variant of readdirSync(data))
    for (const state of readdirSync(path.join(data, variant)))
      for (const file of readdirSync(path.join(data, variant, state))) {
        const cell = JSON.parse(readFileSync(path.join(data, variant, state, file), 'utf8'));
        cells.set(`${cell.variant}|${cell.state}|${cell.width}`, cell);
      }
  return cells;
}

const list = (items, show) => (items ?? []).slice(0, 3).map(show).join('; ');

/** Fails outright when any cell has it. Each returns a short description, or null. */
const HARD = {
  FAIL: (cell) => cell.failed ?? null,
  OVERFLOW: (cell) => (cell.overflow > 0 ? `${cell.overflow} px wider than the screen` : null),
  AXE: (cell) => (cell.axe?.length ? list(cell.axe, (item) => `${item.id} ×${item.nodes}`) : null),
  TARGET: (cell) =>
    cell.small?.length ? list(cell.small, (item) => `"${item.text}" ${item.w}×${item.h}`) : null,
  RAW: (cell) => (cell.raw?.length ? cell.raw.join(', ') : null),
  CLS: (cell) => (typeof cell.cls === 'number' && cell.cls > 0.01 ? cell.cls.toFixed(3) : null),
  TINY: (cell) =>
    cell.tiny?.length ? list(cell.tiny, (item) => `${item.size}px "${item.text}"`) : null,
  EDGES: (cell) =>
    (cell.layout?.lefts?.length ?? 0) > 1
      ? `sections start at ${cell.layout.lefts.join(' / ')} px: ${list(cell.layout.edges, (edge) => `${edge.section} ${edge.left}`)}`
      : null,
  ACTION: (cell) =>
    cell.layout?.actions?.length
      ? list(
          cell.layout.actions,
          (item) =>
            `${item.section}: "${item.action}" ends at ${item.end}, content at ${item.content}`,
        )
      : null,
  HOLE: (cell) =>
    cell.layout?.holes?.length
      ? list(
          cell.layout.holes,
          (item) =>
            `${item.set}: row ${item.row} of ${item.items} leaves ${item.empty * 100}% empty`,
        )
      : null,
  DEAD: (cell) =>
    cell.layout?.dead?.length
      ? list(
          cell.layout.dead,
          (item) => `${item.grid}: ${item.dead} px beyond the ${item.gap} px gap`,
        )
      : null,
  MEASURE: (cell) =>
    cell.layout?.measure?.length
      ? list(cell.layout.measure, (item) => `${item.chars} characters: "${item.text}"`)
      : null,
  FILL: (cell) =>
    cell.layout?.fill?.length
      ? list(cell.layout.fill, (item) => `"${item.alt}" fills ${item.share * 100}% of ${item.box}`)
      : null,
};

/** May not be worse than the other capture (the gallery's other badges). */
const SOFT = {
  HTTP: (cell) =>
    cell.status >= 500 || (cell.status >= 400 && cell.state !== 'not-found')
      ? `status ${cell.status}`
      : null,
  COVERED: (cell) => (cell.covered?.length ? list(cell.covered, (item) => item.control) : null),
  CLIPPED: (cell) => {
    const cut = (cell.clipped ?? []).filter((item) => item.kind === 'cut');
    return cut.length ? list(cut, (item) => `"${item.text}"`) : null;
  },
  CONSOLE: (cell) => (cell.errors?.length ? list(cell.errors, (item) => item) : null),
  MONEY: (cell) =>
    cell.badPrices?.length || cell.currency?.length
      ? [...(cell.badPrices ?? []), ...(cell.currency ?? [])].join(', ')
      : null,
  // A page under an open dialog has its h1 behind inert content: the dialog's cells are not counted.
  H1: (cell) =>
    !cell.opened && (cell.h1?.length ?? 1) !== 1 ? `${cell.h1?.length ?? 0} h1` : null,
  BLANK: (cell) => ((cell.textLength ?? 1) === 0 ? 'main has no text' : null),
};

function count(cells, rules) {
  const found = Object.fromEntries(Object.keys(rules).map((code) => [code, []]));
  for (const [key, cell] of cells) {
    if (cell.skipped) continue;
    for (const [code, rule] of Object.entries(rules)) {
      if (cell.failed && code !== 'FAIL') continue;
      const text = rule(cell);
      if (text) found[code].push(`${key}: ${text}`);
    }
  }
  return found;
}

const cells = load(OUT);
const against = load(AGAINST);
if (cells.size === 0) {
  console.error(`No captures in ${OUT}: run \`npm run ux:matrix\` with UX_OUT set first.`);
  process.exit(2);
}

const missing = [...against.keys()].filter((key) => !cells.has(key));
const hard = { MISSING: missing, ...count(cells, HARD) };
const soft = count(cells, SOFT);
const before = { ...count(against, HARD), ...count(against, SOFT) };

const rows = [];
let failed = false;
for (const [code, found] of Object.entries(hard)) {
  const bad = found.length > 0;
  failed ||= bad;
  rows.push([
    code,
    found.length,
    code === 'MISSING' ? '' : before[code].length,
    bad ? 'FAIL' : 'ok',
  ]);
}
for (const [code, found] of Object.entries(soft)) {
  const bad = found.length > before[code].length;
  failed ||= bad;
  rows.push([code, found.length, before[code].length, bad ? 'WORSE' : 'ok']);
}

console.log(
  `ux:check ${path.relative(process.cwd(), OUT)} (${cells.size} cells) against ${path.relative(process.cwd(), AGAINST)} (${against.size} cells)`,
);
console.log('kind      this  other  verdict');
for (const [code, now, then, verdict] of rows)
  console.log(
    `${code.padEnd(9)} ${String(now).padStart(4)}  ${String(then).padStart(5)}  ${verdict}`,
  );
for (const [code, found] of [...Object.entries(hard), ...Object.entries(soft)]) {
  const verdict = rows.find((row) => row[0] === code)?.[3];
  if (verdict === 'ok' || found.length === 0) continue;
  console.log(`\n${code} (${found.length}):`);
  for (const line of found.slice(0, 12)) console.log(`  ${line}`);
  if (found.length > 12) console.log(`  … and ${found.length - 12} more`);
}
// Information only (no verdict): what the floating WhatsApp button covers on the first screen.
const fab = [...cells].filter(([, cell]) => cell.layout?.fab?.length);
const fabControls = fab.filter(([, cell]) =>
  cell.layout.fab.some((item) => /^(a|button|input|select|textarea)$/.test(item.tag)),
);
console.log(
  `\nFAB (information): the WhatsApp button covers words in ${fab.length} cells, a control in ${fabControls.length}.`,
);
for (const [key, cell] of fabControls.slice(0, 12))
  console.log(`  ${key}: ${list(cell.layout.fab, (item) => `${item.tag} "${item.text}"`)}`);
process.exit(failed ? 1 : 0);
