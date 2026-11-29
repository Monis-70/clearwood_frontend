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
};

export const version = {
  name: 'Fixture API',
  version: '0.0.0-fixture',
  env: 'test',
  drivers: { db: 'fake', cache: 'fake', storage: 'fake', mail: 'fake', payment: 'fake' },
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

const group = (id: string, label: string, column: number, count: number): NavigationNode =>
  navItem({
    id,
    label,
    type: 'CATEGORY',
    categorySlug: id,
    url: `/c/${id}`,
    menuColumn: column,
    position: column,
    children: Array.from({ length: count }, (_, index) =>
      navItem({
        id: `${id}-${index + 1}`,
        label: `${label} type ${index + 1}`,
        type: 'CATEGORY',
        categorySlug: `${id}-${index + 1}`,
        url: `/c/${id}-${index + 1}`,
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
        url: '/c/fixture-seating',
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

/** The backend resolver: by the LAST segment (product, then category, then collection). */
export function resolve(path: string): ResolveResultDto {
  const last = path.split('/').filter(Boolean).pop() ?? '';
  const base = { path, entity: null, redirectTo: null, statusCode: 200 };
  if (last === 'old-fixture-seating') {
    return { ...base, type: 'CATEGORY', redirectTo: '/fixture-seating', statusCode: 301 };
  }
  const node = tree.find((item) => item.slug === last);
  if (node) {
    return {
      ...base,
      type: 'CATEGORY',
      entity: { id: node.id, slug: node.slug, name: node.name, type: 'CATEGORY' },
    };
  }
  const card = cards.find((item) => item.slug === last);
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
  const node = tree.find((item) => item.slug === slug);
  if (!node) return null;
  return {
    category: {
      id: node.id,
      slug: node.slug,
      name: node.name,
      path: node.path,
      depth: 0,
      kind: 'STANDARD',
      leadFormKey: null,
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
    productCount: cards.length,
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

export const listing: ProductListDto = {
  items: cards,
  facets: [
    {
      key: 'availability',
      kind: 'AVAILABILITY',
      label: 'Availability',
      attributeId: null,
      inputType: null,
      values: [
        {
          value: 'IN_STOCK',
          label: 'In stock',
          count: cards.filter((card) => card.inStock).length,
          disabled: false,
          selected: false,
          colorHex: null,
          swatchMediaId: null,
          swatchImage: null,
        },
      ],
    },
  ],
  appliedFilters: [],
  availableSorts: [
    { value: 'POPULARITY', label: 'Most popular', available: true },
    { value: 'PRICE_ASC', label: 'Price: low to high', available: true },
  ],
  sort: 'POPULARITY',
  pricingBasis: 'DEFAULT_GROUP',
  priceBounds: { minPaise: 0, maxPaise: 0 },
  nextCursor: null,
  query: null,
  totalCount: cards.length,
};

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
