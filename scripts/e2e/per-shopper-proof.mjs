// 13A (D81): one rate-limit budget per shopper through the storefront's server, proved on this
// machine.
//
//   node scripts/e2e/per-shopper-proof.mjs
//
// Needs an API on :7187 (CLEARWOOD_D81_API) started with TRUST_PROXY=loopback, its own Redis key
// prefix (its own buckets) and low named limits (AUTH_RATE_LIMIT_MAX, e.g. 3 a minute, read back
// from the answers); and the production build in .next (`npm run build`). :7188 is the backend's
// own Phase 3 API (14A): never start or ask anything there. It serves that build
// against that API on :3105 and plays nginx for two shoppers, A (203.0.113.10) and B
// (203.0.113.20), each asking the server-rendered shipment page (`/track-order/shipment?awb=`:
// GET /track/shipments/{awb}, behind the `shipment-track` limiter, BC-32) for numbers nobody has:
//   1. with the address (as nginx sends it): A asks past the limit and is refused in BC-32's
//      words; B, straight after, is answered;
//   2. without it (no X-Forwarded-For: Next.js then names the TCP peer, this machine, as the
//      client, so the API sees every shopper as one), after a fresh window: A spends the one
//      bucket, and B is refused with it.
// Loopback only: it would otherwise be a load test against somebody's API.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = process.env.CLEARWOOD_D81_API ?? 'http://127.0.0.1:7187';
const PORT = Number(process.env.D81_PORT ?? 3105);
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
if (!LOOPBACK.test(API)) {
  console.error(`Refusing ${API}: this machine only.`);
  process.exit(2);
}
if (new URL(API).port === '7188') {
  console.error('Refusing :7188: it is the backend Phase 3 API, not a proof API.');
  process.exit(2);
}
const LIMIT = Number(process.env.D81_LIMIT ?? 3);
const SHOPPERS = { A: '203.0.113.10', B: '203.0.113.20' };
const MISS = 'We couldn’t find a shipment with that tracking number';
const LIMITED = 'That was a lot of tries in a minute';

const child = spawn(process.execPath, [path.join(ROOT, '.next', 'standalone', 'server.js')], {
  cwd: ROOT,
  stdio: 'ignore',
  env: {
    PATH: process.env.PATH,
    SystemRoot: process.env.SystemRoot,
    NODE_ENV: 'production',
    HOSTNAME: 'localhost',
    PORT: String(PORT),
    CLEARWOOD_API_ORIGIN: API,
    CLEARWOOD_MEDIA_ORIGINS: 'http://localhost:7181',
    NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
  },
});
const stop = () => child.kill();
process.on('exit', stop);

async function up(url) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // not yet
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`${url} did not come up`);
}

/** One shopper's lookup, as nginx would pass it on (or with no address at all). */
async function ask(shopper, withAddress, run, n) {
  const awb = `D81-${shopper}-${run}-${n}`;
  const response = await fetch(
    `http://localhost:${PORT}/track-order/shipment?${new URLSearchParams({ awb })}`,
    { headers: withAddress ? { 'x-forwarded-for': `198.51.100.7, ${SHOPPERS[shopper]}` } : {} },
  );
  const html = await response.text();
  const said = html.includes(LIMITED) ? 'limited' : html.includes(MISS) ? 'answered' : 'other';
  return { shopper, status: response.status, said };
}

async function round(withAddress) {
  const run = randomUUID().slice(0, 8);
  const a = [];
  for (let n = 0; n <= LIMIT; n += 1) a.push(await ask('A', withAddress, run, n));
  const b = await ask('B', withAddress, run, 0);
  return { a, b };
}

const fresh = () => new Promise((resolve) => setTimeout(resolve, 61_000));
const line = (answers) => answers.map((answer) => answer.said).join(', ');

await up(`http://localhost:${PORT}/`);
console.log(`Storefront on :${PORT} against ${API}; waiting 61 s for a fresh window…`);
await fresh();
const withAddress = await round(true);
console.log('Waiting 61 s for a fresh window…');
await fresh();
const without = await round(false);

console.log(`named limit: ${LIMIT} lookups a minute per client (shipment-track)`);
console.log(`with the address    A: ${line(withAddress.a)}; then B: ${withAddress.b.said}`);
console.log(`without the address A: ${line(without.a)}; then B: ${without.b.said}`);
const spent = (answers) =>
  answers.slice(0, LIMIT).every((answer) => answer.said === 'answered') &&
  answers[LIMIT]?.said === 'limited';
const proved =
  spent(withAddress.a) &&
  withAddress.b.said === 'answered' &&
  spent(without.a) &&
  without.b.said === 'limited';
console.log(
  proved
    ? 'D81 proved: with the address each shopper has a budget; without it the first locks out the rest.'
    : 'D81 NOT proved: see the answers above.',
);
stop();
process.exit(proved ? 0 : 1);
