import type {
  CategoryNode,
  NavigationMenuDto,
  NavigationNode,
} from '../../src/contracts/shared/types/catalog';
import type {
  CategoryLandingDto,
  CollectionDto,
  ProductCardDto,
  ProductImageDto,
  ProductListDto,
  ResolveResultDto,
} from '../../src/contracts/shared/types/storefront';
import { productCard } from '../../src/tests/fixtures/product';

/**
 * Contract-faithful fixtures for the fake API (typed from the vendored DTOs). The content is
 * deliberately generic: nothing here is ClearWood business data, so a passing fake test can never
 * mean "the page shows hardcoded copy".
 */
export const settings: Record<string, unknown> = {
  'site.name': 'Fixture Furniture Co',
  'seo.default_title_template': '%s | Fixture Furniture Co',
  'seo.default_description': 'A fixture description for the fake API.',
  'site.contact_phone': '+91 00000 00000',
  'site.whatsapp_number': '910000000000',
  'site.support_email': 'hello@fixture.test',
  'site.address': 'Fixture Street, Fixture City 000000',
  'site.business_hours': 'Fixture hours',
  'site.usp_lines': ['Fixture promise one', 'Fixture promise two'],
  'site.announcement_enabled': true,
  'site.newsletter_enabled': false,
  'pricing.free_shipping_threshold_paise': 100000,
  // Small, so a fixture listing has pages for "Show more" (Prompt 05).
  'catalog.default_page_size': 12,
};

export const version = {
  name: 'Fixture API',
  version: '0.0.0-fixture',
  env: 'test',
  // Prompt 10: mail and OTP drivers that are not `log`, so reset and OTP are offered (RULES §3.5).
  drivers: {
    db: 'fake',
    cache: 'fake',
    storage: 'fake',
    mail: 'smtp',
    payment: 'fake',
    otp: 'sms',
  },
};

const MEDIA = 'http://127.0.0.1:7998/media';
const squareImage = (n: number): ProductImageDto => ({
  mediaId: `media-${n}`,
  url: `${MEDIA}/card-${n}-original.png`,
  alt: `Fixture piece ${n}`,
  width: 1200,
  height: 1200,
  blurhash: null,
  lqip: null,
  dominantColorHex: '#EBE3D9',
  focalPoint: null,
  sources: (
    [
      ['SMALL', 320],
      ['MEDIUM', 640],
      ['SQUARE', 800],
    ] as const
  ).map(([label, size]) => ({
    label,
    format: 'JPEG',
    width: size,
    height: size,
    url: `${MEDIA}/card-${n}-${label.toLowerCase()}.png`,
  })),
});

const dot = (id: string, label: string, colorHex: string | null) => ({
  attributeValueId: id,
  label,
  colorHex,
  swatchMediaId: null,
  swatchImage: null,
  isInStock: true,
});

/**
 * Eight fixture cards for the rails (03B): every other one has an image, so each density is seen
 * with and without one, plus a redundant SALE badge, each status and more swatches than fit.
 */
export const cards: ProductCardDto[] = [
  ['Fixture lounge chair', 'Fixture seating', 1_899_900, 2_199_900, 'IN_STOCK', false],
  [
    'Fixture dining table with a longer two-line name',
    'Fixture dining',
    4_250_000,
    null,
    'LOW_STOCK',
    false,
  ],
  ['Fixture bookshelf', 'Fixture storage and display units', 1_299_000, null, 'IN_STOCK', true],
  ['Fixture bed', 'Fixture bedroom', 5_600_000, 6_100_000, 'OUT_OF_STOCK', false],
  ['Fixture side table', 'Fixture tables', 699_900, null, 'PREORDER', false],
  ['Fixture sofa', 'Fixture sofas', 7_450_000, 8_900_000, 'IN_STOCK', true],
  ['Fixture stool', 'Fixture seating', 349_900, null, 'IN_STOCK', false],
  ['Fixture wardrobe', 'Fixture storage', 9_990_000, null, 'IN_STOCK', false],
].map(([name, categoryName, price, compareAt, stockStatus, madeToOrder], index) => ({
  ...productCard({
    id: `card-${index + 1}`,
    slug: `fixture-card-${index + 1}`,
    name: String(name),
    primaryCategoryName: String(categoryName),
    image: index % 2 === 0 ? squareImage(index + 1) : null,
    pricePaise: Number(price),
    compareAtPricePaise: compareAt === null ? null : Number(compareAt),
    savingsPercentBp: compareAt === null ? 0 : 1300,
    stockStatus: String(stockStatus),
    isMadeToOrder: Boolean(madeToOrder),
    leadTimeDays: madeToOrder ? 21 : null,
    badges:
      compareAt === null
        ? [{ code: 'NEW_ARRIVAL', label: 'New', color: null }]
        : [
            { code: 'SALE', label: 'Sale', color: null },
            { code: 'BEST_SELLER', label: 'Bestseller', color: null },
          ],
    swatches:
      index === 0
        ? [
            dot('v-1', 'Walnut', '#5B3A29'),
            dot('v-2', 'Oak', '#C8A27A'),
            dot('v-3', 'Fixture finish', null),
            dot('v-4', 'Ebony', '#2B2522'),
            dot('v-5', 'Ash', '#D9CBB8'),
          ]
        : [],
  }),
}));

const category = (
  id: string,
  name: string,
  slug: string,
  children: CategoryNode[] = [],
): CategoryNode => ({
  id,
  name,
  slug,
  path: slug,
  depth: 0,
  position: Number(id.replace(/\D/g, '')) || 0,
  kind: 'STANDARD',
  leadFormKey: null,
  parentId: null,
  isActive: true,
  showInMenu: true,
  menuColumn: null,
  isFeatured: true,
  shortDescription: `${name} fixture description.`,
  iconMediaId: null,
  iconMedia: null,
  productCountCache: 3,
  listingCount: 3,
  children,
});

export const tree: CategoryNode[] = [
  category('cat-1', 'Fixture Seating', 'fixture-seating'),
  category('cat-2', 'Fixture Tables', 'fixture-tables'),
];

const navItem = (
  overrides: Partial<NavigationNode> & Pick<NavigationNode, 'id' | 'label' | 'type'>,
): NavigationNode => ({
  position: 0,
  isHighlighted: false,
  badgeText: null,
  badgeColor: null,
  url: null,
  categorySlug: null,
  collectionSlug: null,
  leadFormKey: null,
  iconMediaId: null,
  icon: null,
  menuColumn: null,
  openInNewTab: false,
  children: [],
  ...overrides,
});

/** BC-4 (backend `24e83fa`): a category item's `url` is `/{slug}`; the storefront reads `categorySlug`. */
const group = (id: string, label: string, column: number, count: number): NavigationNode =>
  navItem({
    id,
    label,
    type: 'CATEGORY',
    categorySlug: id,
    url: `/${id}`,
    menuColumn: column,
    position: column,
    children: Array.from({ length: count }, (_, index) =>
      navItem({
        id: `${id}-${index + 1}`,
        label: `${label} type ${index + 1}`,
        type: 'CATEGORY',
        categorySlug: `${id}-${index + 1}`,
        url: `/${id}-${index + 1}`,
        position: index,
      }),
    ),
  });

export const menus: Record<string, NavigationMenuDto> = {
  MAIN: {
    key: 'MAIN',
    name: 'Main',
    items: [
      // A mega item (03B T2): a pinned link, then groups with children.
      navItem({
        id: 'nav-0',
        label: 'Fixture Furniture',
        type: 'URL',
        position: -1,
        children: [
          navItem({ id: 'nav-0-all', label: 'All fixtures', type: 'URL', url: '/fixture-all' }),
          group('fixture-seating-group', 'Fixture Seating', 1, 6),
          group('fixture-tables-group', 'Fixture Tables', 2, 4),
          group('fixture-storage-group', 'Fixture Storage and Display', 3, 11),
        ],
      }),
      navItem({
        id: 'nav-1',
        label: 'Fixture Seating',
        type: 'CATEGORY',
        url: '/fixture-seating',
        categorySlug: 'fixture-seating',
      }),
      navItem({
        id: 'nav-2',
        label: 'Fixture Page',
        type: 'URL',
        url: '/fixture-page',
        position: 1,
      }),
      navItem({
        id: 'nav-3',
        label: 'Fixture Enquiry',
        type: 'LEAD_FORM',
        leadFormKey: 'bulk-order',
        position: 2,
      }),
    ],
  },
  FOOTER_PRIMARY: {
    key: 'FOOTER_PRIMARY',
    name: 'Footer primary',
    items: [navItem({ id: 'foot-1', label: 'Fixture About', type: 'URL', url: '/fixture-about' })],
  },
};

export const announcement = {
  id: 'ann-1',
  message: 'A fixture announcement.',
  linkUrl: '/fixture-page',
  linkLabel: 'Fixture link',
  backgroundHex: '#1F2937',
  textHex: '#FFFFFF',
  isDismissible: true,
};

/** `GET /content/home`: the rendered CMS page (published with no blocks, as in production today). */
export const home = {
  id: 'page-home',
  slug: 'home',
  title: 'Fixture home',
  type: 'HOME',
  status: 'PUBLISHED',
  excerpt: null,
  seo: {
    title: 'Fixture home',
    description: 'A fixture headline from the home page SEO description.',
    keywords: null,
    canonicalUrl: null,
    noIndex: false,
    ogMedia: null,
  },
  heroMedia: null,
  publishedAt: null,
  updatedAt: '2026-01-01T00:00:00.000Z',
  pricingBasis: 'DEFAULT',
  blocks: [],
};

/* -------------------------------------------------- Prompt 05: catalog routing and listings */

/** A SERVICE category (it enquires, it does not list); outside the tree, so menus stay as they are. */
const service = {
  id: 'cat-service',
  slug: 'fixture-interiors',
  name: 'Fixture interiors',
  shortDescription: 'A fixture service category.',
};
/** A category whose listing request fails (500): the page must say so calmly and offer a retry. */
export const BROKEN_SLUG = 'fixture-broken';
const broken = {
  id: 'cat-broken',
  slug: BROKEN_SLUG,
  name: 'Fixture broken listing',
  shortDescription: null,
};
const outsideTree = (slug: string) =>
  slug === service.slug ? service : slug === broken.slug ? broken : null;

/** The backend resolver: by the LAST segment (product, then category, then collection). */
export function resolve(path: string): ResolveResultDto {
  const last = path.split('/').filter(Boolean).pop() ?? '';
  const base = { path, entity: null, redirectTo: null, statusCode: 200 };
  if (last === 'old-fixture-seating') {
    return { ...base, type: 'CATEGORY', redirectTo: '/fixture-seating', statusCode: 301 };
  }
  const node = tree.find((item) => item.slug === last) ?? outsideTree(last);
  if (node) {
    return {
      ...base,
      type: 'CATEGORY',
      entity: { id: node.id, slug: node.slug, name: node.name, type: 'CATEGORY' },
    };
  }
  const card = listingCards.find((item) => item.slug === last);
  if (card) {
    return {
      ...base,
      type: 'PRODUCT',
      entity: { id: card.id, slug: card.slug, name: card.name, type: 'PRODUCT' },
    };
  }
  return { ...base, type: 'NOT_FOUND', statusCode: 404 };
}

const seo = (title: string, canonicalPath: string) => ({
  title,
  description: `${title} fixture listing.`,
  keywords: null,
  canonicalPath,
});

export function landing(slug: string): CategoryLandingDto | null {
  const isService = slug === service.slug;
  const extra = outsideTree(slug);
  const node = extra ? { ...extra, path: extra.slug } : tree.find((item) => item.slug === slug);
  if (!node) return null;
  return {
    category: {
      id: node.id,
      slug: node.slug,
      name: node.name,
      path: node.path,
      depth: 0,
      kind: isService ? 'SERVICE' : 'STANDARD',
      leadFormKey: isService ? 'fixture-enquiry' : null,
      description: `${node.name} fixture description.\n\nA second paragraph.`,
      shortDescription: node.shortDescription,
      bannerMediaId: null,
      mobileBannerMediaId: null,
      bannerMedia: null,
      mobileBannerMedia: null,
    },
    breadcrumbs: [{ slug: node.slug, name: node.name, path: `/${node.slug}` }],
    children: [],
    facetDefaults: [],
    featured: [],
    productCount: isService ? 0 : listingCards.length,
    seo: seo(node.name, `/${node.slug}`),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: node.name,
        url: `/${node.slug}`,
      },
    ],
  };
}

/** The admin page size above; the pool is the rail cards, then plain pieces (40 in all). */
export const LISTING_PAGE_SIZE = 12;

const FINISHES = [
  ['fin-walnut', 'Walnut', '#5B3A29'],
  ['fin-oak', 'Oak', '#C8A27A'],
  ['fin-ash', 'Ash', '#D9CBB8'],
  ['fin-ebony', 'Ebony', '#2B2522'],
  ['fin-teak', 'Teak', '#A0703F'],
  ['fin-maple', 'Maple', '#E3C9A0'],
  ['fin-cherry', 'Cherry', '#8E4A35'],
  ['fin-birch', 'Birch', '#EDE0C8'],
  ['fin-pine', 'Pine', '#D8B57E'],
  ['fin-beech', 'Beech', '#D2A877'],
] as const;
/** No product has this finish: selecting it is the zero-results state. */
export const EMPTY_FINISH = 'fin-ebony';
/** The only piece with a room shot (the touch track, B1); not a rail card, so home is unchanged. */
export const HOVER_SLUG = 'fixture-card-9';

export const listingCards: ProductCardDto[] = [
  ...cards,
  ...Array.from({ length: 32 }, (_, index) => {
    const n = index + 9;
    return productCard({
      id: `card-${n}`,
      slug: `fixture-card-${n}`,
      name: `Fixture piece ${n}`,
      primaryCategoryName: 'Fixture seating',
      image: n % 3 === 0 ? squareImage(n) : null,
      hoverImage: `fixture-card-${n}` === HOVER_SLUG ? squareImage(100 + n) : null,
      pricePaise: 250_000 + n * 97_000,
      stockStatus: n % 5 === 0 ? 'OUT_OF_STOCK' : 'IN_STOCK',
      inStock: n % 5 !== 0,
    });
  }),
];

/**
 * 14A (Q1): a piece with a long name, for the width matrix's long-name states. Only its slug
 * reaches it (its product page, the cart, the wishlist, checkout): no listing, rail, search or
 * count shows it, so no other page or baseline moves.
 */
export const LONG_NAME_SLUG = 'fixture-long-name';
export const unlistedCards: ProductCardDto[] = [
  productCard({
    id: 'card-long',
    slug: LONG_NAME_SLUG,
    name: 'Fixture sheesham six-seater dining set with two cushioned benches, a matching sideboard and hand-carved legs in a honey finish',
    primaryCategoryName: 'Fixture dining',
    image: squareImage(77),
    pricePaise: 12_499_000,
    stockStatus: 'IN_STOCK',
    inStock: true,
  }),
];

/** Every piece the fake knows by slug or id: the listed ones, then the unlisted. */
export const knownCards: ProductCardDto[] = [...listingCards, ...unlistedCards];
export const cardBySlug = (slug: string) => knownCards.find((card) => card.slug === slug) ?? null;

// Products carry only the first three finishes; the rest show as zero-count values.
const finishOf = (index: number) => FINISHES[index % 3]?.[0] ?? 'fin-walnut';
const available = (card: ProductCardDto) => card.stockStatus !== 'OUT_OF_STOCK';
const facetValue = (value: string, label: string, count: number, selected: boolean) => ({
  value,
  label,
  count,
  disabled: false,
  selected,
  colorHex: null as string | null,
  swatchMediaId: null,
  swatchImage: null,
});

/**
 * The listing API for one request: filters (finish, in stock, price), sort, page and limit, with
 * facet counts that ignore their own group's selection, like the API's. `keep` is the search
 * query's product filter (Prompt 08: `/search` and `/catalog/products?q=` share it); a query also
 * brings the RELEVANCE sort, first and by default, as on the API.
 */
export function listingFor(url: URL, keep?: (card: ProductCardDto) => boolean): ProductListDto {
  const search = url.searchParams;
  const finishes = (search.get('attributeValueIds') ?? '').split(',').filter(Boolean);
  const inStockOnly = search.get('inStockOnly') === 'true';
  const priceMin = Number(search.get('priceMin')) || 0;
  const priceMax = Number(search.get('priceMax')) || Number.POSITIVE_INFINITY;
  const query = search.get('q')?.trim() || null;
  const requested = search.get('sort');
  const sort =
    requested === 'PRICE_ASC' || requested === 'POPULARITY' || (query && requested === 'RELEVANCE')
      ? requested
      : query
        ? 'RELEVANCE'
        : 'POPULARITY';
  const limit = Math.min(100, Number(search.get('limit')) || 20);
  const page = Math.max(1, Number(search.get('page')) || 1);

  const pool = listingCards
    .map((card, index) => ({ card, finish: finishOf(index) }))
    .filter((entry) => !keep || keep(entry.card));
  type Entry = (typeof pool)[number];
  const byFinish = (entry: Entry) => finishes.length === 0 || finishes.includes(entry.finish);
  const byStock = (entry: Entry) => !inStockOnly || available(entry.card);
  const byPrice = (entry: Entry) =>
    entry.card.pricePaise >= priceMin && entry.card.pricePaise <= priceMax;
  const matching = pool.filter((entry) => byFinish(entry) && byStock(entry) && byPrice(entry));
  if (sort === 'PRICE_ASC') matching.sort((a, b) => a.card.pricePaise - b.card.pricePaise);
  const finishBase = pool.filter((entry) => byStock(entry) && byPrice(entry));
  const stockBase = pool.filter((entry) => byFinish(entry) && byPrice(entry));
  const prices = pool.map((entry) => entry.card.pricePaise);
  const minPaise = prices.length > 0 ? Math.min(...prices) : 0;
  const maxPaise = prices.length > 0 ? Math.max(...prices) : 0;
  const step = Math.ceil((maxPaise - minPaise) / 4);

  return {
    items: matching.slice((page - 1) * limit, page * limit).map((entry) => entry.card),
    facets: [
      {
        key: 'availability',
        kind: 'AVAILABILITY',
        label: 'Availability',
        attributeId: null,
        inputType: null,
        values: [
          facetValue(
            'IN_STOCK',
            'In stock',
            stockBase.filter((entry) => available(entry.card)).length,
            inStockOnly,
          ),
        ],
      },
      {
        key: 'FINISH',
        kind: 'ATTRIBUTE',
        label: 'Finish',
        attributeId: 'attr-finish',
        inputType: 'SWATCH',
        values: FINISHES.map(([value, label, colorHex]) => ({
          ...facetValue(
            value,
            label,
            finishBase.filter((entry) => entry.finish === value).length,
            finishes.includes(value),
          ),
          colorHex,
        })),
      },
      {
        key: 'price',
        kind: 'PRICE',
        label: 'Price',
        attributeId: null,
        inputType: null,
        values: [],
        minPaise,
        maxPaise,
        buckets: [0, 1, 2, 3].map((bucket) => {
          const fromPaise = minPaise + bucket * step;
          const toPaise = bucket === 3 ? maxPaise : fromPaise + step;
          return {
            fromPaise,
            toPaise,
            count: prices.filter((price) => price >= fromPaise && price <= toPaise).length,
          };
        }),
      },
    ],
    appliedFilters: [],
    availableSorts: [
      ...(query ? [{ value: 'RELEVANCE' as const, label: 'Relevance', available: true }] : []),
      { value: 'POPULARITY', label: 'Most popular', available: true },
      { value: 'PRICE_ASC', label: 'Price: low to high', available: true },
    ],
    sort,
    pricingBasis: 'DEFAULT_GROUP',
    priceBounds: { minPaise, maxPaise },
    nextCursor: null,
    query,
    totalCount: matching.length,
  };
}

export const collections: CollectionDto[] = [
  {
    id: 'col-1',
    slug: 'fixture-edit',
    name: 'Fixture edit',
    type: 'MANUAL',
    description: 'Fixture collection description.',
    imageMediaId: null,
    bannerMediaId: null,
    mobileBannerMediaId: null,
    image: null,
    banner: null,
    mobileBanner: null,
    productCount: cards.length,
    startsAt: null,
    endsAt: null,
    lastEvaluatedAt: null,
  },
];
