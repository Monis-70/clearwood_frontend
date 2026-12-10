// 14A (Q4): Lighthouse (a dev dependency, D86) and the browser's own interaction timing on the pages
// RULES 8 budgets: home, a listing, a product, the cart, checkout's review, the account and the
// shipment page; at 390 with mobile throttling and at 1440 on desktop. Against a running
// production build (by default the fake stack on :3201: `node scripts/e2e/stack.mjs fake`).
//   node scripts/perf/lighthouse.mjs [runs=3]
// Writes <PERF_OUT>/summary.json (and every report) and prints the medians: LCP, CLS,
// TBT and FCP from Lighthouse (simulated throttling), INP from real taps (Event Timing) with the
// CPU slowed 4x on the phone. The fake API's images are flat 16 px squares, so LCP here is the
// page's own cost (HTML, CSS, fonts, JavaScript), not a photograph's.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { chromium, devices } from '@playwright/test';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';

const SITE = process.env.PERF_SITE ?? 'http://localhost:3201';
const RUNS = Number(process.argv[2] ?? 3);
// 14C (B6): PERF_OUT names the output folder (14A's record stays .artifacts/perf-14a); PERF_PAGES
// (comma-separated ids) measures some pages only.
const OUT = path.resolve(process.env.PERF_OUT ?? path.join('.artifacts', 'perf-14a'));
const ONLY = process.env.PERF_PAGES ? new Set(process.env.PERF_PAGES.split(',')) : null;
const EDGE =
  process.env.CHROME_PATH ?? 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(SITE)) {
  console.error(`Refusing ${SITE}: this machine only.`);
  process.exit(2);
}
mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------------------ a shopper's state, as cookies */

const cookiesOf = (response) =>
  response.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
const join = (...parts) => parts.filter(Boolean).join('; ');

async function addToCart(slug, qty, cookie = '') {
  const answer = await fetch(`${SITE}/api/v1/cart/items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID(), cookie },
    body: JSON.stringify({ slug, qty }),
  });
  if (answer.status !== 201) throw new Error(`add ${slug}: ${answer.status}`);
  return join(cookie, cookiesOf(answer));
}

const cartCookie = async () => addToCart('fixture-card-3', 2, await addToCart('fixture-card-1', 1));

async function signedInCookie() {
  const answer = await fetch(`${SITE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: 'asha@example.com', password: 'fixture-password-1' }),
  });
  if (!answer.ok) throw new Error(`sign in: ${answer.status}`);
  return cookiesOf(answer);
}

/** A guest's review page: checkout's details form, posted as it is without JavaScript. */
async function reviewPage() {
  const cart = await cartCookie();
  const details = await fetch(`${SITE}/checkout`, { headers: { cookie: cart } });
  const html = await details.text();
  const cookie = join(cart, cookiesOf(details));
  const form = new URLSearchParams({
    key: /name="key" value="([^"]+)"/.exec(html)?.[1] ?? randomUUID(),
    contactEmail: 'meera@example.com',
    contactPhone: '98123 45678',
    addressId: 'new',
    billingSame: 'on',
    fullName: 'Meera Iyer',
    phone: '98123 45678',
    pincode: '560001',
    line1: '7 Lavelle Road',
    city: 'Bengaluru',
    stateCode: 'KA',
  });
  const session = /name="sessionId" value="([^"]+)"/.exec(html)?.[1];
  if (session) form.set('sessionId', session);
  const posted = await fetch(`${SITE}/_cw/checkout/details`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', origin: SITE, cookie },
    body: form,
    redirect: 'manual',
  });
  const location = posted.headers.get('location') ?? '';
  if (!/^\/checkout\/[A-Za-z0-9_-]+$/.test(location)) {
    throw new Error(`checkout details answered ${posted.status} ${location}`);
  }
  return { path: location, cookie: join(cookie, cookiesOf(posted)) };
}

/* ------------------------------------------------------------ the pages and what is tapped */

const PAGES = [
  {
    id: 'home',
    path: '/',
    tap: { phone: 'button[aria-label="Open menu"]', desktop: 'a[data-search-trigger]' },
  },
  {
    id: 'listing',
    path: '/fixture-seating',
    tap: { phone: '[data-open-filters]', desktop: '[data-filters] label' },
  },
  {
    id: 'product',
    path: '/products/fixture-card-1',
    tap: { phone: '[data-main-action] button', desktop: '[data-main-action] button' },
  },
  {
    id: 'cart',
    path: '/cart',
    cookie: cartCookie,
    tap: { phone: '[data-cart-line] button', desktop: '[data-cart-line] button' },
  },
  { id: 'review', setup: reviewPage, tap: { phone: 'summary', desktop: 'summary' } },
  {
    id: 'account',
    path: '/account',
    cookie: signedInCookie,
    tap: { phone: 'main a[href^="/account/"]', desktop: 'main a[href^="/account/"]' },
  },
  {
    id: 'shipment',
    path: '/track-order/shipment?awb=FX000118IN',
    tap: { phone: 'input[name="awb"]', desktop: 'input[name="awb"]' },
  },
];

const PHONE = {
  formFactor: 'mobile',
  screenEmulation: { mobile: true, width: 390, height: 844, deviceScaleFactor: 3, disabled: false },
  // Lighthouse's own mobile defaults (slow 4G, a 4x slower CPU), simulated.
  throttlingMethod: 'simulate',
  throttling: {
    rttMs: 150,
    throughputKbps: 1638.4,
    cpuSlowdownMultiplier: 4,
    requestLatencyMs: 562.5,
    downloadThroughputKbps: 1474.56,
    uploadThroughputKbps: 675,
  },
  emulatedUserAgent: devices['Pixel 7'].userAgent,
};
const DESKTOP = {
  formFactor: 'desktop',
  screenEmulation: {
    mobile: false,
    width: 1440,
    height: 900,
    deviceScaleFactor: 1,
    disabled: false,
  },
  throttlingMethod: 'simulate',
  throttling: {
    rttMs: 40,
    throughputKbps: 10240,
    cpuSlowdownMultiplier: 1,
    requestLatencyMs: 0,
    downloadThroughputKbps: 0,
    uploadThroughputKbps: 0,
  },
  emulatedUserAgent: devices['Desktop Edge'].userAgent,
};

const median = (values) => {
  const sorted = values.filter((value) => typeof value === 'number').sort((a, b) => a - b);
  return sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null;
};

async function lighthouseRun(url, cookie, settings, port) {
  const result = await lighthouse(
    url,
    {
      port,
      output: 'json',
      logLevel: 'error',
      onlyCategories: ['performance'],
      extraHeaders: cookie ? { Cookie: cookie } : undefined,
    },
    { extends: 'lighthouse:default', settings: { ...settings, onlyCategories: ['performance'] } },
  );
  const { audits, categories, environment } = result.lhr;
  return {
    score: categories.performance.score,
    lcp: audits['largest-contentful-paint'].numericValue,
    cls: audits['cumulative-layout-shift'].numericValue,
    tbt: audits['total-blocking-time'].numericValue,
    fcp: audits['first-contentful-paint'].numericValue,
    lcpElement:
      audits['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet ??
      null,
    benchmarkIndex: environment.benchmarkIndex,
    report: result.report,
  };
}

/** INP from a real tap: the longest interaction the Event Timing API saw (RULES 8: <= 200 ms). */
async function interactionRun(browser, url, cookie, form, selector) {
  const phone = form === 'phone';
  const context = await browser.newContext({
    ...(phone ? devices['Pixel 7'] : devices['Desktop Edge']),
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  });
  if (cookie) {
    const { hostname } = new URL(SITE);
    await context.addCookies(
      cookie.split('; ').map((pair) => {
        const at = pair.indexOf('=');
        return { name: pair.slice(0, at), value: pair.slice(at + 1), domain: hostname, path: '/' };
      }),
    );
  }
  await context.addInitScript(() => {
    window.__inp = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.interactionId) window.__inp = Math.max(window.__inp, entry.duration);
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  const page = await context.newPage();
  if (phone) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto(url, { waitUntil: 'load' });
  await page
    .locator('a[data-search-trigger][aria-haspopup="dialog"]')
    .first()
    .waitFor({ timeout: 30_000 })
    .catch(() => undefined);
  const target = page.locator(selector).filter({ visible: true }).first();
  let tapped = null;
  if (await target.count()) {
    tapped = await target.evaluate((node) => node.outerHTML.slice(0, 90)).catch(() => null);
    if (/^<input/.test(tapped ?? '')) {
      await target.click();
      await page.keyboard.type('FX0001', { delay: 60 });
    } else {
      await target.click().catch(() => undefined);
    }
    await page.waitForTimeout(800);
  }
  const inp = await page.evaluate(() => window.__inp ?? null);
  await context.close();
  return { inp, tapped };
}

const chrome = await chromeLauncher.launch({
  chromePath: EDGE,
  chromeFlags: ['--headless=new', '--disable-gpu'],
});
const browser = await chromium.launch({ channel: 'msedge' });
const summary = [];
try {
  for (const item of PAGES.filter((page) => !ONLY || ONLY.has(page.id))) {
    for (const [form, settings] of [
      ['phone', PHONE],
      ['desktop', DESKTOP],
    ]) {
      const runs = [];
      const taps = [];
      for (let run = 0; run < RUNS; run += 1) {
        const prepared = item.setup
          ? await item.setup()
          : { path: item.path, cookie: item.cookie ? await item.cookie() : null };
        const url = `${SITE}${prepared.path}`;
        const result = await lighthouseRun(url, prepared.cookie, settings, chrome.port);
        writeFileSync(path.join(OUT, `${item.id}-${form}-${run + 1}.json`), result.report);
        runs.push(result);
        taps.push(await interactionRun(browser, url, prepared.cookie, form, item.tap[form]));
      }
      const row = {
        page: item.id,
        form,
        runs: runs.length,
        score: median(runs.map((run) => run.score)),
        lcp: median(runs.map((run) => run.lcp)),
        cls: median(runs.map((run) => run.cls)),
        tbt: median(runs.map((run) => run.tbt)),
        fcp: median(runs.map((run) => run.fcp)),
        inp: median(taps.map((tap) => tap.inp)),
        tapped: taps[0]?.tapped ?? null,
        lcpElement: runs[0]?.lcpElement ?? null,
        benchmarkIndex: median(runs.map((run) => run.benchmarkIndex)),
      };
      summary.push(row);
      console.log(
        `${row.page.padEnd(9)} ${form.padEnd(8)} score ${row.score} LCP ${Math.round(row.lcp)} ms CLS ${row.cls?.toFixed(3)} TBT ${Math.round(row.tbt)} ms FCP ${Math.round(row.fcp)} ms INP ${row.inp === null ? 'n/a' : `${Math.round(row.inp)} ms`} (benchmark ${Math.round(row.benchmarkIndex)})`,
      );
    }
  }
} finally {
  await browser.close();
  chrome.kill();
}
writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 1));
console.log(`Summary: ${path.join(OUT, 'summary.json')}`);
