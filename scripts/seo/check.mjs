// 14A (Q5): what a search engine reads on every route, from a production-like build: its own site
// URL (not loopback) and no preview tools, so only what each page says itself decides indexing.
//   1. build it (beside the fake API on :7998; `next build` reads `.env.local`, so turn its
//      preview tools off explicitly or every prerendered page says noindex):
//        CLEARWOOD_DIST_DIR=.next-seo NEXT_PUBLIC_SITE_URL=https://www.clearwood.test
//        CLEARWOOD_API_ORIGIN=http://127.0.0.1:7998 CLEARWOOD_MEDIA_ORIGINS=http://127.0.0.1:7998
//        CLEARWOOD_PREVIEW_TOOLS=0 npx next build
//   2. serve it: PORT=3231 CLEARWOOD_DIST_DIR=.next-seo (same env) node scripts/serve-standalone.mjs
//   3. node scripts/seo/check.mjs
// Checks each public page's title (unique), description, absolute canonical, robots and Open
// Graph; that private and state pages say noindex; and that the JSON-LD parses and says what the
// page shows (the product's name, price and stock, the breadcrumb, the FAQ, the site search).
// Writes .artifacts/seo-14a/report.json; exits 1 on any problem.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { JSDOM } from 'jsdom';

const SITE = process.env.SEO_SITE ?? 'http://localhost:3231';
const ORIGIN = process.env.SEO_ORIGIN ?? 'https://www.clearwood.test';
const OUT = path.resolve('.artifacts', 'seo-14a');
const BOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(SITE)) {
  console.error(`Refusing ${SITE}: this machine only.`);
  process.exit(2);
}
mkdirSync(OUT, { recursive: true });

const cookiesOf = (response) =>
  response.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');

async function withCart() {
  const answer = await fetch(`${SITE}/api/v1/cart/items`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': randomUUID() },
    body: JSON.stringify({ slug: 'fixture-card-1', qty: 1 }),
  });
  return cookiesOf(answer);
}
async function signedIn() {
  const answer = await fetch(`${SITE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: 'asha@example.com', password: 'fixture-password-1' }),
  });
  return cookiesOf(answer);
}

/** [path, kind]: public pages are indexed; state pages say noindex, follow; private, noindex. */
const ROUTES = [
  ['/', 'public'],
  ['/fixture-seating', 'public'],
  ['/fixture-tables', 'public'],
  ['/products', 'public'],
  ['/collections', 'public'],
  ['/collections/fixture-edit', 'public'],
  ['/products/fixture-card-1', 'public'],
  ['/products/fixture-card-2', 'public'],
  ['/products/fixture-card-4', 'public'],
  ['/products/fixture-card-6', 'public'],
  ['/fixture-story', 'public'],
  ['/faq', 'public'],
  ['/help', 'public'],
  ['/help/fixture-orders', 'public'],
  ['/help/articles/fixture-how-to-order', 'public'],
  ['/stores', 'public'],
  ['/enquiry/bulk-order', 'public'],
  ['/fixture-seating?attributeValueIds=fin-walnut', 'state'],
  ['/fixture-seating?sort=PRICE_ASC', 'state'],
  ['/fixture-seating?page=2', 'state'],
  ['/products?page=2', 'state'],
  ['/search?q=fixture', 'state'],
  ['/search', 'state'],
  ['/cart', 'private'],
  ['/checkout', 'private', withCart],
  ['/wishlist', 'private'],
  ['/track-order', 'private'],
  ['/track-order/shipment?awb=FX000118IN', 'private'],
  ['/account/login', 'private'],
  ['/account/register', 'private'],
  ['/account/otp', 'private'],
  ['/account/forgot-password', 'private'],
  ['/account/reset-password', 'private'],
  ['/account/closed', 'private'],
  ['/account', 'private', signedIn],
  ['/account/orders', 'private', signedIn],
  ['/account/profile', 'private', signedIn],
  ['/no-such-page-here', 'missing'],
];

const clean = (value) => (value ?? '').replace(/\s+/g, ' ').trim();
const graph = (blocks) =>
  blocks.flatMap((block) => (Array.isArray(block) ? block : (block?.['@graph'] ?? [block])));
const typesOf = (node) => [node?.['@type']].flat().filter(Boolean);
const rupees = (text) => Number(String(text).replace(/[^\d.]/g, ''));
const canonicalOf = (route) => {
  const base = route.split('?')[0];
  return base === '/' ? [ORIGIN, `${ORIGIN}/`] : [`${ORIGIN}${base}`];
};

function readPage(html) {
  const { document } = new JSDOM(html).window;
  const content = (selector) => document.querySelector(selector)?.getAttribute('content') ?? null;
  const og = {};
  for (const meta of document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')) {
    const key = meta.getAttribute('property') ?? meta.getAttribute('name');
    const value = meta.getAttribute('content');
    og[key] = og[key] ? `${og[key]} | ${value}` : value;
  }
  const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => {
      try {
        return JSON.parse(script.textContent);
      } catch {
        return { invalid: script.textContent.slice(0, 120) };
      }
    },
  );
  return {
    title: clean(document.querySelector('title')?.textContent),
    titles: document.querySelectorAll('title').length,
    description: content('meta[name="description"]'),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    robots: content('meta[name="robots"]'),
    og,
    jsonLd,
    h1: clean(document.querySelector('h1')?.textContent),
    // Read as assistive technology reads them: without the aria-hidden separators and signs.
    crumbs: [...document.querySelectorAll('nav[aria-label="Breadcrumb"] li')].map((item) =>
      spoken(item),
    ),
    price: clean(
      [...document.querySelectorAll('main span.text-h4')].find((node) =>
        clean(node.textContent).startsWith('₹'),
      )?.textContent,
    ),
    stock: clean(document.querySelector('[data-availability]')?.textContent),
    faqs: [...document.querySelectorAll('main details summary')].map((node) => spoken(node)),
  };
}

function spoken(node) {
  const copy = node.cloneNode(true);
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
  return clean(copy.textContent);
}

const AVAILABILITY = {
  'In stock': 'InStock',
  'Only a few left': 'LimitedAvailability',
  'Out of stock': 'OutOfStock',
  'Made to order': 'MadeToOrder',
  'Pre-order': 'PreOrder',
};

function structuredProblems(route, page) {
  const problems = [];
  const nodes = graph(page.jsonLd);
  const absolute = (value, what) => {
    if (typeof value === 'string' && value !== ORIGIN && !value.startsWith(`${ORIGIN}/`)) {
      problems.push(`${what} is not on ${ORIGIN}: ${value}`);
    }
  };
  for (const node of nodes) {
    if (node?.invalid) problems.push(`JSON-LD does not parse: ${node.invalid}`);
    const types = typesOf(node);
    if (types.includes('Product')) {
      if (clean(node.name) !== page.h1) {
        problems.push(`Product name "${node.name}" is not the h1 "${page.h1}"`);
      }
      absolute(node.url, 'Product url');
      const offers = [node.offers].flat().filter(Boolean);
      if (!offers.length) problems.push('Product has no offer');
      for (const offer of offers) {
        if (offer.priceCurrency !== 'INR') problems.push(`Offer currency ${offer.priceCurrency}`);
        if (page.price && Number(offer.price) !== rupees(page.price)) {
          problems.push(`Offer price ${offer.price} is not the shown ${page.price}`);
        }
        const shown = Object.entries(AVAILABILITY).find(([words]) =>
          page.stock.startsWith(words),
        )?.[1];
        const said = String(offer.availability ?? '').replace('https://schema.org/', '');
        if (shown && said !== shown) {
          problems.push(`Offer availability ${said}; the page says "${page.stock}"`);
        }
        absolute(offer.url, 'Offer url');
      }
      if (node.aggregateRating) problems.push('AggregateRating while the page shows no rating');
      for (const image of [node.image].flat().filter(Boolean)) {
        // Pictures may live on the media origin (a CDN): absolute is what matters.
        const src = image?.url ?? image;
        if (typeof src !== 'string' || !/^https?:\/\//.test(src)) {
          problems.push(`Product image is not an absolute URL: ${String(src)}`);
        }
      }
    }
    if (types.includes('BreadcrumbList')) {
      const items = node.itemListElement ?? [];
      items.forEach((item, index) => {
        if (item.position !== index + 1) {
          problems.push(`Breadcrumb position ${item.position} at ${index + 1}`);
        }
        absolute(item.item?.['@id'] ?? item.item, 'Breadcrumb item');
      });
      const names = items.map((item) => clean(item.name));
      if (page.crumbs.length && names.join(' / ') !== page.crumbs.join(' / ')) {
        problems.push(
          `Breadcrumb says "${names.join(' / ')}"; the page shows "${page.crumbs.join(' / ')}"`,
        );
      }
    }
    if (types.includes('FAQPage')) {
      const questions = (node.mainEntity ?? []).map((question) => clean(question.name));
      const missing = questions.filter((question) => !page.faqs.includes(question));
      if (missing.length)
        problems.push(`FAQPage questions not on the page: ${missing.join(' | ')}`);
    }
    if (types.includes('WebSite')) {
      const target = node.potentialAction?.target;
      const template = target?.urlTemplate ?? target;
      if (template !== `${ORIGIN}/search?q={search_term_string}`) {
        problems.push(`SearchAction target ${template}`);
      }
    }
    if (types.includes('Organization')) absolute(node.url, 'Organization url');
  }
  if (route === '/' && !nodes.some((node) => typesOf(node).includes('WebSite'))) {
    problems.push('the home has no WebSite (with SearchAction) JSON-LD');
  }
  return problems;
}

const report = [];
const titles = new Map();
for (const [route, kind, prepare] of ROUTES) {
  const cookie = prepare ? await prepare() : '';
  const answer = await fetch(`${SITE}${route}`, {
    headers: { 'user-agent': BOT, cookie },
    redirect: 'manual',
  });
  const page = readPage(await answer.text());
  const problems = [];
  const robots = (page.robots ?? '').toLowerCase();
  if (kind === 'public') {
    if (answer.status !== 200) problems.push(`status ${answer.status}`);
    if (!page.title) problems.push('no title');
    if (page.titles !== 1) problems.push(`${page.titles} title elements`);
    if (!page.description) problems.push('no description');
    if (!canonicalOf(route).includes(page.canonical)) problems.push(`canonical ${page.canonical}`);
    if (robots.includes('noindex')) problems.push(`robots ${page.robots}`);
    for (const key of ['og:title', 'og:description', 'og:url', 'og:type', 'og:site_name']) {
      if (!page.og[key]) problems.push(`no ${key}`);
    }
    if (page.og['og:url'] && page.og['og:url'] !== page.canonical) {
      problems.push(`og:url ${page.og['og:url']} is not the canonical`);
    }
    titles.set(page.title, [...(titles.get(page.title) ?? []), route]);
  } else if (kind === 'state') {
    if (!robots.includes('noindex')) problems.push(`robots ${page.robots ?? 'missing'} (a state)`);
    if (page.canonical && !canonicalOf(route).includes(page.canonical)) {
      problems.push(`canonical ${page.canonical}`);
    }
  } else if (kind === 'private') {
    if (![200, 307, 308].includes(answer.status)) problems.push(`status ${answer.status}`);
    if (answer.status === 200 && !robots.includes('noindex')) {
      problems.push(`robots ${page.robots ?? 'missing'} (private)`);
    }
  } else {
    if (answer.status !== 404) problems.push(`status ${answer.status}`);
    if (!robots.includes('noindex')) problems.push(`robots ${page.robots ?? 'missing'} (a 404)`);
  }
  problems.push(...structuredProblems(route, page));
  report.push({
    route,
    kind,
    status: answer.status,
    title: page.title,
    description: page.description,
    canonical: page.canonical,
    robots: page.robots,
    og: page.og,
    jsonLd: graph(page.jsonLd).map((node) => typesOf(node).join('+')),
    problems,
  });
}
for (const [title, routes] of titles) {
  if (routes.length < 2) continue;
  for (const row of report.filter((entry) => routes.includes(entry.route))) {
    const others = routes.filter((route) => route !== row.route).join(', ');
    row.problems.push(`title "${title}" also on ${others}`);
  }
}

writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
let bad = 0;
for (const row of report) {
  if (row.problems.length) bad += 1;
  console.log(
    `${(row.problems.length ? 'PROBLEM' : 'ok').padEnd(7)} ${row.kind.padEnd(7)} ${row.status} ${row.route} | ${row.title} | robots ${row.robots} | ld ${row.jsonLd.join(',') || '-'}`,
  );
  for (const problem of row.problems) console.log(`          - ${problem}`);
}
console.log(`${report.length} routes, ${bad} with problems (${path.join(OUT, 'report.json')}).`);
process.exit(bad ? 1 : 0);
