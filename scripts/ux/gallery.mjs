// 14A (Q1): the width matrix's gallery. Reads <UX_OUT>/data/<variant>/<state>/<width>.json
// (written by `npm run ux:matrix` with the same UX_OUT; .artifacts/ux-14a when unset) and writes
// <UX_OUT>/index.html, a page the owner can open from the disk: one grid per variant, states down,
// the twelve widths across, each cell the top of its full-page capture (click for the whole page)
// with its measured problems as badges. Also writes summary.json, every cell's problems in one file.
//   node scripts/ux/gallery.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const OUT = path.resolve(process.env.UX_OUT ?? path.join('.artifacts', 'ux-14a'));
const DATA = path.join(OUT, 'data');
const WIDTHS = [320, 375, 390, 412, 480, 768, 820, 1024, 1280, 1366, 1440, 1920];
const VARIANTS = [
  ['out', 'Signed out, with JavaScript'],
  ['in', 'Signed in, with JavaScript'],
  ['nojs', 'Without JavaScript'],
];

if (!existsSync(DATA)) {
  console.error('No captures yet: run `npm run ux:matrix` first.');
  process.exit(1);
}

const cells = [];
for (const variant of readdirSync(DATA)) {
  for (const state of readdirSync(path.join(DATA, variant))) {
    for (const file of readdirSync(path.join(DATA, variant, state))) {
      cells.push(JSON.parse(readFileSync(path.join(DATA, variant, state, file), 'utf8')));
    }
  }
}

/** What a cell's measurements say is wrong, as short badges. */
function problems(cell) {
  if (cell.failed) return [{ code: 'FAIL', text: cell.failed }];
  if (cell.skipped) return [];
  const found = [];
  if (cell.status >= 500 || (cell.status >= 400 && cell.state !== 'not-found'))
    found.push({ code: `HTTP ${cell.status}`, text: `status ${cell.status}` });
  if (cell.overflow > 0) found.push({ code: 'OVERFLOW', text: `${cell.overflow} px wider` });
  if (cell.covered?.length)
    found.push({
      code: 'COVERED',
      text: cell.covered.map((item) => `${item.control} under ${item.by}`).join('; '),
    });
  const cut = (cell.clipped ?? []).filter((item) => item.kind === 'cut');
  if (cut.length)
    found.push({
      code: 'CLIPPED',
      text: cut.map((item) => `"${item.text}" (${item.el})`).join('; '),
    });
  if (cell.axe?.length)
    found.push({
      code: `AXE ${cell.axe.length}`,
      text: cell.axe.map((item) => `${item.id} (${item.nodes})`).join('; '),
    });
  if (cell.errors?.length) found.push({ code: 'CONSOLE', text: cell.errors.join('; ') });
  if (cell.raw?.length) found.push({ code: 'RAW', text: cell.raw.join(', ') });
  if (cell.badPrices?.length || cell.currency?.length)
    found.push({ code: 'MONEY', text: [...cell.badPrices, ...cell.currency].join(', ') });
  const touch = (cell.small ?? []).filter((item) => cell.width <= 1024 || item.where !== 'footer');
  if (touch.length)
    found.push({
      code: `TARGET ${touch.length}`,
      text: touch.map((item) => `${item.text || item.tag} ${item.w}×${item.h}`).join('; '),
    });
  if (cell.tiny?.length)
    found.push({
      code: 'TINY',
      text: cell.tiny.map((item) => `${item.size}px "${item.text}"`).join('; '),
    });
  if ((cell.h1?.length ?? 1) !== 1)
    found.push({ code: `H1 ×${cell.h1?.length ?? 0}`, text: (cell.h1 ?? []).join(' | ') });
  if (typeof cell.cls === 'number' && cell.cls > 0.05)
    found.push({ code: 'CLS', text: cell.cls.toFixed(3) });
  if ((cell.textLength ?? 1) === 0) found.push({ code: 'BLANK', text: 'main has no text' });
  return found;
}

const escape = (value) =>
  String(value).replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  );

const byKey = new Map(cells.map((cell) => [`${cell.variant}|${cell.state}|${cell.width}`, cell]));
const states = [...new Map(cells.map((cell) => [cell.state, cell.route])).entries()].sort(
  ([a, routeA], [b, routeB]) => routeA.localeCompare(routeB) || a.localeCompare(b),
);

const summary = cells
  .map((cell) => ({
    variant: cell.variant,
    state: cell.state,
    route: cell.route,
    width: cell.width,
    problems: problems(cell),
  }))
  .sort(
    (a, b) =>
      a.state.localeCompare(b.state) || a.variant.localeCompare(b.variant) || a.width - b.width,
  );
writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));

const counts = {};
for (const row of summary)
  for (const problem of row.problems) {
    const code = problem.code.split(' ')[0];
    counts[code] = (counts[code] ?? 0) + 1;
  }

let html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ClearWood storefront — width matrix (${path.basename(OUT)})</title>
<style>
body{font:14px/1.4 system-ui,sans-serif;margin:24px;color:#2b2522;background:#faf8f5}
h1{font-size:22px;margin:0 0 4px}h2{font-size:18px;margin:32px 0 8px}
table{border-collapse:collapse}th,td{border:1px solid #ddd5ca;padding:4px;vertical-align:top}
th{background:#f0ebe4;position:sticky;top:0;z-index:1}
td.state{white-space:nowrap;font-weight:600}td.state small{display:block;font-weight:400;color:#6b625b}
.cell img{display:block;width:104px;height:150px;object-fit:cover;object-position:top;border:1px solid #ccc;background:#fff}
.cell a{text-decoration:none}.badges{display:flex;flex-wrap:wrap;gap:2px;max-width:104px;margin-top:2px}
.b{font-size:10px;padding:0 3px;border-radius:3px;background:#b3261e;color:#fff}.b.TARGET,.b.TINY{background:#8a6d00}
.none{color:#9a918a;font-size:11px}nav a{margin-right:12px}
</style></head><body>
<h1>ClearWood storefront — width matrix</h1>
<p>${escape(path.basename(OUT))}, on the fake API. ${cells.length} captures: ${states.length} states × their variants × RULES §8's twelve widths (320–1920). Each image is the top of a full-page capture: click it for the whole page. Badges are measured problems (hover for details); a dialog's or drawer's capture is the screen only.</p>
<p>Problems by kind: ${
  Object.entries(counts)
    .sort()
    .map(([code, count]) => `${code} ${count}`)
    .join(' · ') || 'none'
}.</p>
<nav>${VARIANTS.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>`;

for (const [variant, label] of VARIANTS) {
  const rows = states.filter(([state]) =>
    WIDTHS.some((width) => byKey.has(`${variant}|${state}|${width}`)),
  );
  if (!rows.length) continue;
  html += `<h2 id="${variant}">${label}</h2><table><tr><th>State</th>${WIDTHS.map((width) => `<th>${width}</th>`).join('')}</tr>`;
  for (const [state, route] of rows) {
    html += `<tr><td class="state">${escape(state)}<small>${escape(route)}</small></td>`;
    for (const width of WIDTHS) {
      const cell = byKey.get(`${variant}|${state}|${width}`);
      if (!cell) {
        html += '<td></td>';
        continue;
      }
      if (cell.skipped || cell.failed) {
        html += `<td class="cell"><span class="none">${cell.skipped ? 'not at this width' : `failed: ${escape(cell.failed).slice(0, 80)}`}</span></td>`;
        continue;
      }
      const shot = `shots/${variant}/${state}/${width}.jpg`;
      const badges = problems(cell)
        .map(
          (problem) =>
            `<span class="b ${problem.code.split(' ')[0]}" title="${escape(problem.text)}">${escape(problem.code)}</span>`,
        )
        .join('');
      html += `<td class="cell"><a href="${shot}" target="_blank"><img src="${shot}" loading="lazy" alt="${escape(state)} at ${width}"></a><div class="badges">${badges}</div></td>`;
    }
    html += '</tr>';
  }
  html += '</table>';
}
html += '</body></html>';
writeFileSync(path.join(OUT, 'index.html'), html);
console.log(
  `Gallery: ${path.join(OUT, 'index.html')} (${cells.length} captures, ${states.length} states)`,
);
console.log(`Problems by kind: ${JSON.stringify(counts)}`);
