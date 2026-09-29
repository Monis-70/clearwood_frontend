// Refreshes scripts/gates/demo-slugs.json from the LOCAL API (the demo seed at the pinned backend
// commit). Gate G-A fails when app source contains one of these slugs as a literal.
//   node scripts/gates/sync-demo-slugs.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const API = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(API)) {
  console.error(`Refusing to read ${API}: local only.`);
  process.exit(2);
}

async function get(pathname) {
  const response = await fetch(`${API}/api/v1${pathname}`, {
    headers: { accept: 'application/json' },
  });
  if (!response.ok) throw new Error(`${pathname}: ${response.status}`);
  return response.json();
}

const walk = (nodes) => nodes.flatMap((node) => [node.slug, ...walk(node.children ?? [])]);
const categories = walk((await get('/catalog/categories/tree')).data);

const products = [];
for (let page = 1; ; page += 1) {
  const body = await get(`/catalog/products?limit=48&page=${page}`);
  products.push(...body.data.items.map((item) => item.slug));
  if (!body.meta?.hasNext) break;
}

const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'manifest.json'), 'utf8'));
const out = {
  source: `local API demo seed, backend ${manifest.backend.shortCommit}`,
  categories: [...new Set(categories)].sort(),
  products: [...new Set(products)].sort(),
};
fs.writeFileSync(path.join(HERE, 'demo-slugs.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(
  `demo-slugs.json: ${out.categories.length} categories, ${out.products.length} products`,
);
