import type {
  CategoryNode,
  NavigationMenuDto,
  NavigationNode,
} from '../../src/contracts/shared/types/catalog';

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

export const menus: Record<string, NavigationMenuDto> = {
  MAIN: {
    key: 'MAIN',
    name: 'Main',
    items: [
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
