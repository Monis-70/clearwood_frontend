/**
 * coverage:check — the endpoint registry (src/lib/api/endpoints.ts) against the pinned public
 * route inventory (contracts/route-inventory.json). Fails on any disagreement and on any
 * forbidden route (admin, webhooks, customer returns). See scripts/coverage/check.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { endpoints } from '../src/lib/api/endpoints';

import { checkCoverage, flattenRegistry, type Inventory } from './coverage/check';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inventory = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'contracts', 'route-inventory.json'), 'utf8'),
) as Inventory;

const result = checkCoverage(inventory, flattenRegistry(endpoints));

console.log(
  `Registry: ${result.checked} endpoints checked against ${inventory.routes.length} pinned public routes.`,
);
console.log(`Not declared (never called): ${result.unused.join(', ') || 'none'}`);
if (result.failures.length > 0) {
  console.error(`\nCoverage check FAILED (${result.failures.length}):`);
  for (const failure of result.failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log('Coverage OK: every declared endpoint exists and mirrors its backend guard.');
