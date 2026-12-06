// BC-5 (Prompt 12B): the trusted SSR token, proved on this machine.
//
//   node scripts/e2e/ssr-token-proof.mjs
//
// Needs an API on :7187 (CLEARWOOD_BC5_API) that limits every client to a few requests a minute
// (RATE_LIMIT_MAX, e.g. 20), keeps its own buckets (its own REDIS_KEY_PREFIX), and has
// INTERNAL_SSR_TOKEN = the storefront's CLEARWOOD_INTERNAL_TOKEN (.env.local); and the production
// build in .next (`npm run build`). It starts two servers from that build against that API:
// :3103 with the token, :3104 without. Then:
//   1. a burst of distinct server renders (uncached searches), more than the API allows a client,
//      through :3103: the API counts none of them (its RateLimit header before and after);
//   2. the same burst through :3104: the API counts them, and refuses the rest (429);
//   3. the header from a browser, at the storefront's /api: 404, never forwarded (next.config.ts).
// Loopback only: it would otherwise be a load test against somebody's API.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import nextEnv from '@next/env';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const API = process.env.CLEARWOOD_BC5_API ?? 'http://127.0.0.1:7187';
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;
if (!LOOPBACK.test(API)) {
  console.error(`Refusing ${API}: this machine only.`);
  process.exit(2);
}
const { combinedEnv } = nextEnv.loadEnvConfig(ROOT, false);
const TOKEN = combinedEnv.CLEARWOOD_INTERNAL_TOKEN;
if (!TOKEN || TOKEN.length < 32) {
  console.error('CLEARWOOD_INTERNAL_TOKEN (32 characters or more) is not set in .env.local.');
  process.exit(2);
}
const BURST = Number(process.env.BC5_BURST ?? 40);

const children = [];
function serve(port, token) {
  const child = spawn(process.execPath, [path.join(ROOT, '.next', 'standalone', 'server.js')], {
    cwd: ROOT,
    stdio: 'ignore',
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      HOSTNAME: 'localhost',
      PORT: String(port),
      CLEARWOOD_API_ORIGIN: API,
      CLEARWOOD_MEDIA_ORIGINS: 'http://localhost:7181',
      NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`,
      ...(token ? { CLEARWOOD_INTERNAL_TOKEN: token } : {}),
    },
  });
  children.push(child);
}
const stop = () => children.forEach((child) => child.kill());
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

/** The API's own count for this machine: `RateLimit: limit=20, remaining=19, reset=60`. */
async function remaining() {
  const response = await fetch(`${API}/api/v1/version`);
  const header = response.headers.get('ratelimit') ?? '';
  const left = /remaining=(\d+)/.exec(header)?.[1];
  return { status: response.status, remaining: left === undefined ? null : Number(left), header };
}

/** BURST distinct searches (each one an uncached render that asks the API), six at a time. */
async function burst(port) {
  const run = randomUUID().slice(0, 8);
  const results = [];
  let next = 0;
  async function worker() {
    while (next < BURST) {
      const n = next;
      next += 1;
      const response = await fetch(`http://localhost:${port}/search?q=bc5${run}x${n}`);
      const html = await response.text();
      // A made-up word finds nothing: an answered render is the zero-results page; a refused one
      // is not (the route's error boundary, streamed).
      results.push({ status: response.status, answered: html.includes('data-search-zero') });
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker));
  return {
    renders: results.length,
    ok: results.filter((result) => result.status === 200 && result.answered).length,
    failed: results.filter((result) => result.status !== 200 || !result.answered).length,
  };
}

serve(3103, TOKEN);
serve(3104, null);
await Promise.all([up('http://localhost:3103/'), up('http://localhost:3104/')]);
// Warm both servers (their first render reads the shell), then let the API's window start over.
console.log('Both storefront servers are up; waiting 61 s for a fresh rate-limit window…');
await new Promise((resolve) => setTimeout(resolve, 61_000));

const before = await remaining();
const trusted = await burst(3103);
const between = await remaining();
const untrusted = await burst(3104);
const after = await remaining();

const header = await fetch('http://localhost:3103/api/v1/catalog/products?limit=1', {
  headers: { 'x-cw-internal': TOKEN },
});
const plain = await fetch('http://localhost:3103/api/v1/catalog/products?limit=1');

console.log(`API ${API}: ${before.header}`);
console.log(
  `with the token  (:3103): ${trusted.renders} renders, ${trusted.ok} answered, ${trusted.failed} failed; API remaining ${before.remaining} -> ${between.remaining} (the probe itself counts one)`,
);
console.log(
  `without it      (:3104): ${untrusted.renders} renders, ${untrusted.ok} answered, ${untrusted.failed} failed; API remaining ${between.remaining} -> ${after.remaining}, the next request ${after.status}`,
);
console.log(`the header from a browser at /api: ${header.status} (without it: ${plain.status})`);
const proved =
  trusted.failed === 0 &&
  between.remaining !== null &&
  before.remaining !== null &&
  between.remaining >= before.remaining - 1 &&
  untrusted.failed > 0 &&
  header.status === 404 &&
  plain.status === 200;
console.log(proved ? 'BC-5 proved.' : 'BC-5 NOT proved: see the numbers above.');
stop();
process.exit(proved ? 0 : 1);
