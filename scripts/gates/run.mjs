// npm run gates — the Prompt 03 A13 gates, all wired into `npm run verify`. Each prints PASS or
// FAIL with its findings; any failure exits 1.
import { gate as gA } from './g-a-business-content.mjs';
import { gate as gB } from './g-b-media-urls.mjs';
import { gate as gC } from './g-c-forbidden-routes.mjs';
import { gate as gD } from './g-d-server-purity.mjs';
import { gate as gE } from './g-e-contract-drift.mjs';
import { gate as gF } from './g-f-escape-hatches.mjs';
import { gate as gG } from './g-g-production-host.mjs';
import { gate as gH } from './g-h-no-database-writes.mjs';
import { repoFiles } from './lib.mjs';

const gates = [gA, gB, gC, gD, gE, gF, gG, gH];
const files = repoFiles();
let failed = 0;

for (const gate of gates) {
  const { scanned, findings } = gate.check(files);
  const verdict = findings.length === 0 ? 'PASS' : 'FAIL';
  console.log(`${gate.id}  ${verdict}  ${gate.title} (${scanned} scanned)`);
  for (const finding of findings) console.log(`      ${finding}`);
  if (findings.length > 0) failed += 1;
}

if (failed > 0) {
  console.error(`\n${failed} gate(s) failed.`);
  process.exit(1);
}
console.log('\nAll gates pass.');
