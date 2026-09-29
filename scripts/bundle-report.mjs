// bundle:report — the JS and CSS each prerendered page downloads on first load (gzip), checked
// against the budgets in Prompt 03 A12 / DESIGN_LANGUAGE §11:
//   storefront pages (catalog and CMS, everything under app/[device]): JS ≤ 150 KB, CSS ≤ 35 KB.
// `/_cw/*` diagnostics are reported but not budgeted.   npm run build && npm run bundle:report
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NEXT = path.join(ROOT, '.next');
const APP = path.join(NEXT, 'server', 'app');
const JS_BUDGET_KB = 150;
const CSS_BUDGET_KB = 35;

if (!fs.existsSync(APP)) {
  console.error('No .next/server/app: run `npm run build` first.');
  process.exit(1);
}

const sizes = new Map();
function gzipKb(asset) {
  if (!sizes.has(asset)) {
    const file = path.join(NEXT, asset.replace(/^\/_next\//, ''));
    if (!fs.existsSync(file)) throw new Error(`Referenced asset missing: ${asset}`);
    sizes.set(asset, gzipSync(fs.readFileSync(file), { level: 9 }).length / 1024);
  }
  return sizes.get(asset);
}

function htmlFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name.endsWith('.segments') ? [] : htmlFiles(full);
    return entry.name.endsWith('.html') ? [full] : [];
  });
}

/** `desktop.html` → `/ (desktop)`, `mobile/sofas.html` → `/sofas (mobile)`, `_cw/status.html`. */
function routeOf(file) {
  const relative = path
    .relative(APP, file)
    .split(path.sep)
    .join('/')
    .replace(/\.html$/, '');
  const match = /^(desktop|mobile)(?:\/(.*))?$/.exec(relative);
  if (match) return { route: `/${match[2] ?? ''} (${match[1]})`, budgeted: true };
  return { route: `/${relative}`, budgeted: false };
}

const pages = htmlFiles(APP)
  .filter((file) => fs.statSync(file).size > 0)
  // Error shells and the catch-all 404 are not pages anyone lands on first.
  .filter((file) => !/(_global-error|_not-found|\[\.\.\.rest\])\.html$/.test(file))
  .map((file) => {
    const html = fs.readFileSync(file, 'utf8');
    const scripts = [...html.matchAll(/<script\b[^>]*\bsrc="(\/_next\/static\/[^"]+\.js)"[^>]*>/g)]
      .filter((match) => !/\bnoModule\b/i.test(match[0]))
      .map((match) => match[1]);
    const styles = [
      ...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/_next\/static\/[^"]+\.css)"/g),
    ].map((match) => match[1]);
    return {
      ...routeOf(file),
      js: new Set(scripts),
      css: new Set(styles),
      htmlKb: gzipSync(html).length / 1024,
    };
  })
  .sort((a, b) => a.route.localeCompare(b.route));

if (pages.length === 0) {
  console.error('No prerendered pages found.');
  process.exit(1);
}

const sum = (assets) => [...assets].reduce((total, asset) => total + gzipKb(asset), 0);
const pad = (text, width) => String(text).padEnd(width);
console.log(
  `${pad('Route', 30)}${pad('JS gzip', 12)}${pad('CSS gzip', 12)}${pad('HTML gzip', 12)}Scripts`,
);
const rows = pages.map((page) => {
  const jsKb = sum(page.js);
  const cssKb = sum(page.css);
  console.log(
    `${pad(page.route, 30)}${pad(`${jsKb.toFixed(1)} KB`, 12)}${pad(`${cssKb.toFixed(1)} KB`, 12)}${pad(`${page.htmlKb.toFixed(1)} KB`, 12)}${page.js.size}${page.budgeted ? '' : '  (not budgeted)'}`,
  );
  return { ...page, jsKb, cssKb };
});

const largest = [...sizes.entries()]
  .filter(([asset]) => asset.endsWith('.js'))
  .sort((a, b) => b[1] - a[1])
  .slice(0, 6);
console.log('\nLargest initial chunks (gzip):');
for (const [asset, kb] of largest) console.log(`  ${kb.toFixed(1).padStart(6)} KB  ${asset}`);

const over = rows.filter(
  (row) => row.budgeted && (row.jsKb > JS_BUDGET_KB || row.cssKb > CSS_BUDGET_KB),
);
if (over.length > 0) {
  console.error(
    `\nBudget exceeded (JS ${JS_BUDGET_KB} KB, CSS ${CSS_BUDGET_KB} KB gzip per page): ${over.map((row) => row.route).join(', ')}`,
  );
  process.exit(1);
}
console.log(
  `\nAll storefront pages within budget (JS ≤ ${JS_BUDGET_KB} KB, CSS ≤ ${CSS_BUDGET_KB} KB gzip).`,
);
