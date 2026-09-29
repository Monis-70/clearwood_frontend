/**
 * probe:local — asks the LOCAL API for every field the storefront relies on and prints one row
 * per field: endpoint · field · present / null / MISSING · count.
 *
 *   npm run probe:local                      (CLEARWOOD_API_ORIGIN, default http://127.0.0.1:7181)
 *
 * MISSING (the key is absent from the payload) fails the probe; null is reported, not failed,
 * because unset media is a normal state. Refuses any origin that is not this machine.
 */
import { BANNER_PLACEMENTS } from '../src/contracts/shared/enums';
import { isLoopbackOrigin } from '../src/lib/config/env';
import { API_PREFIX } from '../src/lib/api/prefix';

const ORIGIN = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
if (!isLoopbackOrigin(ORIGIN)) {
  console.error(`Refusing to probe ${ORIGIN}: probe:local only talks to this machine.`);
  process.exit(2);
}

type Json = unknown;
type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

interface Row {
  endpoint: string;
  field: string;
  status: 'present' | 'null' | 'partly null' | 'MISSING' | 'FAIL' | 'empty';
  count: string;
}
const rows: Row[] = [];
let failed = false;

async function get(path: string): Promise<{ status: number; data: Json }> {
  const response = await fetch(`${ORIGIN}${API_PREFIX}${path}`, {
    headers: { accept: 'application/json' },
  });
  const body = (await response.json()) as { success?: boolean; data?: Json };
  return { status: response.status, data: body.data ?? null };
}

/** One row for `field` across `objects`: MISSING if any object lacks the key. */
function field(
  endpoint: string,
  name: string,
  objects: unknown[],
  pick: (o: Obj) => unknown,
): void {
  const list = objects.filter(isObj);
  if (list.length === 0) {
    rows.push({ endpoint, field: name, status: 'empty', count: '0 objects' });
    return;
  }
  let missing = 0;
  let nulls = 0;
  for (const object of list) {
    const value = pick(object);
    if (value === undefined) missing += 1;
    else if (value === null) nulls += 1;
  }
  const present = list.length - missing - nulls;
  let status: Row['status'] = 'present';
  if (missing > 0) status = 'MISSING';
  else if (nulls === list.length) status = 'null';
  else if (nulls > 0) status = 'partly null';
  if (status === 'MISSING') failed = true;
  rows.push({
    endpoint,
    field: name,
    status,
    count: `${present} set / ${nulls} null / ${missing} missing of ${list.length}`,
  });
}

/** A boolean assertion row (FAIL fails the probe). */
function assert(endpoint: string, name: string, ok: boolean, count: string): void {
  if (!ok) failed = true;
  rows.push({ endpoint, field: name, status: ok ? 'present' : 'FAIL', count });
}

const labels = (image: unknown): string[] =>
  isObj(image) && Array.isArray(image.sources)
    ? image.sources.filter(isObj).map((source) => String(source.label))
    : [];

/** Every media-like object (an `url` string plus a `sources` array) anywhere in a payload. */
function mediaObjects(value: unknown, out: Obj[] = []): Obj[] {
  if (Array.isArray(value)) value.forEach((item) => mediaObjects(item, out));
  else if (isObj(value)) {
    if (typeof value.url === 'string' && Array.isArray(value.sources)) out.push(value);
    Object.values(value).forEach((item) => mediaObjects(item, out));
  }
  return out;
}

const absolute = (url: unknown): boolean => typeof url === 'string' && /^https?:\/\//.test(url);

async function main(): Promise<void> {
  // 1. Listing: cards, hover, SQUARE, swatches, facets.
  const listing = await get('/catalog/products?limit=24');
  const list = isObj(listing.data) ? listing.data : {};
  const cards = Array.isArray(list.items) ? list.items : [];
  const L = 'GET /catalog/products?limit=24';
  assert(L, 'items (24 cards)', cards.length === 24, `${cards.length} cards`);
  field(L, 'image', cards, (o) => o.image);
  field(L, 'hoverImage', cards, (o) => o.hoverImage);
  const withImage = cards.filter((card) => isObj(card) && isObj(card.image));
  assert(
    L,
    'image.sources has SQUARE',
    withImage.every((card) => labels((card as Obj).image).includes('SQUARE')),
    `${withImage.filter((card) => labels((card as Obj).image).includes('SQUARE')).length} of ${withImage.length}`,
  );
  const withHover = cards.filter((card) => isObj(card) && isObj(card.hoverImage));
  assert(
    L,
    'hoverImage.sources has SQUARE',
    withHover.every((card) => labels((card as Obj).hoverImage).includes('SQUARE')),
    `${withHover.filter((card) => labels((card as Obj).hoverImage).includes('SQUARE')).length} of ${withHover.length}`,
  );
  const swatches = cards.flatMap((card) =>
    isObj(card) && Array.isArray(card.swatches) ? card.swatches : [],
  );
  field(L, 'swatches[].swatchImage', swatches, (o) => o.swatchImage);
  field(L, 'swatches[].colorHex', swatches, (o) => o.colorHex);
  const facets = Array.isArray(list.facets) ? list.facets : [];
  const facetValues = facets.flatMap((facet) =>
    isObj(facet) && Array.isArray(facet.values) ? facet.values : [],
  );
  field(L, 'facets[].values[].swatchImage', facetValues, (o) => o.swatchImage);
  field(L, 'facets[].values[].count', facetValues, (o) => o.count);

  // 2. PDP options and gallery for the first product in the listing.
  const first = cards.find(isObj);
  if (first) {
    const slug = String(first.slug);
    const options = await get(`/catalog/products/${encodeURIComponent(slug)}/options`);
    const attributes =
      isObj(options.data) && Array.isArray(options.data.attributes) ? options.data.attributes : [];
    const values = attributes.flatMap((attribute) =>
      isObj(attribute) && Array.isArray(attribute.values) ? attribute.values : [],
    );
    const O = 'GET /catalog/products/{slug}/options';
    field(O, 'attributes[].values[].swatchImage', values, (o) => o.swatchImage);
    field(O, 'attributes[].values[].description', values, (o) => o.description);
    const gallery = await get(`/catalog/products/${encodeURIComponent(slug)}/gallery`);
    const items =
      isObj(gallery.data) && Array.isArray(gallery.data.items) ? gallery.data.items : [];
    const roles = [...new Set(items.filter(isObj).map((item) => String(item.role)))];
    assert(
      'GET /catalog/products/{slug}/gallery',
      'items[].role',
      items.length > 0 && roles.length > 0,
      `${items.length} items; roles: ${roles.join(', ')}`,
    );
  }

  // 3. CMS home: absolute URL on every original and every rendition source.
  const home = await get('/content/home?device=DESKTOP');
  const media = mediaObjects(home.data);
  const sources = media.flatMap((m) => (Array.isArray(m.sources) ? m.sources.filter(isObj) : []));
  const H = 'GET /content/home?device=DESKTOP';
  assert(
    H,
    'media url (absolute)',
    media.every((m) => absolute(m.url)),
    `${media.length} media`,
  );
  assert(
    H,
    'media sources[].url (absolute)',
    sources.every((s) => absolute(s.url)),
    `${sources.filter((s) => absolute(s.url)).length} of ${sources.length} sources`,
  );
  field(H, 'seo.description', [isObj(home.data) ? home.data.seo : null], (o) => o.description);

  // 4. Category tree, landing, collections.
  const tree = await get('/catalog/categories/tree');
  const roots = Array.isArray(tree.data) ? tree.data.filter(isObj) : [];
  const nodes: Obj[] = [];
  const walk = (list: unknown[]): void =>
    list.filter(isObj).forEach((node) => {
      nodes.push(node);
      if (Array.isArray(node.children)) walk(node.children);
    });
  walk(roots);
  field('GET /catalog/categories/tree', 'iconMedia (every node)', nodes, (o) => o.iconMedia);
  const parent = roots.find((root) => Array.isArray(root.children) && root.children.length > 0);
  if (parent) {
    const landing = await get(
      `/catalog/categories/${encodeURIComponent(String(parent.slug))}/landing`,
    );
    const data = isObj(landing.data) ? landing.data : {};
    const G = 'GET /catalog/categories/{slug}/landing';
    field(G, 'category.bannerMedia', [data.category], (o) => o.bannerMedia);
    field(G, 'category.mobileBannerMedia', [data.category], (o) => o.mobileBannerMedia);
    field(
      G,
      'children[].iconMedia',
      Array.isArray(data.children) ? data.children : [],
      (o) => o.iconMedia,
    );
  }
  const collections = await get('/catalog/collections');
  const collectionList = Array.isArray(collections.data) ? collections.data.filter(isObj) : [];
  const C = 'GET /catalog/collections';
  field(C, 'image', collectionList, (o) => o.image);
  field(C, 'banner', collectionList, (o) => o.banner);
  field(C, 'mobileBanner', collectionList, (o) => o.mobileBanner);
  const firstCollection = collectionList[0];
  if (firstCollection) {
    const detail = await get(
      `/catalog/collections/${encodeURIComponent(String(firstCollection.slug))}`,
    );
    const collection = isObj(detail.data) ? detail.data.collection : null;
    const D = 'GET /catalog/collections/{slug}';
    field(D, 'collection.image', [collection], (o) => o.image);
    field(D, 'collection.banner', [collection], (o) => o.banner);
    field(D, 'collection.mobileBanner', [collection], (o) => o.mobileBanner);
  }

  // 5. Banner placements, stores, testimonials, navigation.
  for (const placement of BANNER_PLACEMENTS) {
    const banners = await get(`/content/banners?placement=${placement}`);
    const list = Array.isArray(banners.data) ? banners.data : [];
    const B = `GET /content/banners?placement=${placement}`;
    if (list.length === 0)
      rows.push({ endpoint: B, field: '(no banners)', status: 'empty', count: '0' });
    field(B, 'media', list, (o) => o.media);
    field(B, 'mobileMedia', list, (o) => o.mobileMedia);
  }
  const stores = await get('/content/stores');
  field('GET /content/stores', 'images', Array.isArray(stores.data) ? stores.data : [], (o) =>
    Array.isArray(o.images) ? (o.images.length > 0 ? o.images : null) : o.images,
  );
  const testimonials = await get('/content/testimonials');
  field(
    'GET /content/testimonials',
    'avatar',
    Array.isArray(testimonials.data) ? testimonials.data : [],
    (o) => o.avatar,
  );
  for (const key of ['MAIN', 'TOP_BAR', 'FOOTER_PRIMARY', 'FOOTER_SECONDARY', 'MOBILE']) {
    const menu = await get(`/navigation/${key}`);
    const N = `GET /navigation/${key}`;
    if (menu.status === 404) {
      rows.push({
        endpoint: N,
        field: '(menu)',
        status: 'empty',
        count: '404: not seeded, MAIN is the fallback',
      });
      continue;
    }
    const items: Obj[] = [];
    const walkNav = (list: unknown): void => {
      if (!Array.isArray(list)) return;
      list.filter(isObj).forEach((item) => {
        items.push(item);
        walkNav(item.children);
      });
    };
    walkNav(isObj(menu.data) ? menu.data.items : []);
    field(N, 'items[].icon', items, (o) => o.icon);
    field(N, 'items[].categorySlug', items, (o) => o.categorySlug);
  }

  // 6. Public settings.
  const settings = await get('/settings/public');
  const s = isObj(settings.data) ? settings.data : {};
  const S = 'GET /settings/public';
  assert(
    S,
    'site.usp_lines is a real array',
    Array.isArray(s['site.usp_lines']),
    `${Array.isArray(s['site.usp_lines']) ? s['site.usp_lines'].length : 0} lines`,
  );
  for (const key of [
    'site.name',
    'site.contact_phone',
    'site.whatsapp_number',
    'site.support_email',
    'site.address',
    'site.business_hours',
    'site.gstin_display',
    'seo.default_title_template',
    'seo.default_description',
    'pricing.prices_include_tax',
    'pricing.show_savings_badge',
  ]) {
    field(S, key, [s], (o) => o[key]);
  }

  const width = { endpoint: 52, field: 38, status: 12 };
  console.log(
    `${'endpoint'.padEnd(width.endpoint)}${'field'.padEnd(width.field)}${'status'.padEnd(width.status)}count`,
  );
  for (const row of rows) {
    console.log(
      `${row.endpoint.padEnd(width.endpoint)}${row.field.padEnd(width.field)}${row.status.padEnd(width.status)}${row.count}`,
    );
  }
  const missing = rows.filter((row) => row.status === 'MISSING' || row.status === 'FAIL');
  console.log(
    `\n${rows.length} rows against ${ORIGIN}; ${missing.length} MISSING/FAIL, ${rows.filter((r) => r.status === 'null').length} all-null.`,
  );
  if (failed) process.exit(1);
}

main().catch((error: unknown) => {
  console.error('probe:local could not reach the local API:', error);
  process.exit(1);
});
