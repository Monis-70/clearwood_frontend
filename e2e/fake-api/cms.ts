import type { CmsMediaDto } from '../../src/lib/media/cms-media';
import type { ResolveResultDto } from '../../src/contracts/shared/types/storefront';
import { cards, collections, home as fallbackHome, tree } from './fixtures';

/**
 * Prompt 07 fixtures: CMS pages and blocks (every block type in the pinned contracts, an unknown
 * type, empty blocks and a scheduled block), FAQs, the help centre and stores. Generic content
 * only. The CMS home, the stores and the cancellation page sit behind a scenario switch
 * (`POST /__control`), used by the `cms` Playwright project after every other project has run,
 * so the existing baselines (the fallback home, the footer, the made-to-order product) never
 * change. A fake clock offset moves "now" for block windows. 12B-1 (A-001): the same switch sets
 * the OTP driver `/version` reports (`log`, as a stack without SMS), for the `otp-off` project,
 * which runs after the `cms` one.
 */

export const scenario = {
  home: 'fallback' as 'fallback' | 'cms',
  clockOffsetMs: 0,
  otp: 'sms' as 'sms' | 'log',
  /** 12B (BC-35, BC-38): public settings the fixture does not set, for the `shop-settings` project. */
  settings: {} as Record<string, unknown>,
  /**
   * 14A (Q6): the error matrix's failure, for the `errors` project: every API path matching
   * `match` (a regular expression) answers it. `down` drops the connection (the API is down);
   * `envelope` is the API's own error; `html` and `empty` are a proxy's page or nothing (nginx's
   * 413, 502 and 504 carry no envelope).
   */
  fail: null as null | {
    match: string;
    status: number | 'down';
    body: 'envelope' | 'html' | 'empty';
  },
  /**
   * 14C (B4): every set of the CMS home (categories, promises, quotes, badges, showrooms, social
   * tiles, brands) at this many items, 1 – 12, so each count's layout can be proven; null as
   * authored.
   */
  sets: null as number | null,
};

const FAIL_BODIES = new Set(['envelope', 'html', 'empty']);

export function control(body: Record<string, unknown>) {
  if (body.home === 'fallback' || body.home === 'cms') scenario.home = body.home;
  if (typeof body.clockOffsetMs === 'number') scenario.clockOffsetMs = body.clockOffsetMs;
  if (body.otp === 'sms' || body.otp === 'log') scenario.otp = body.otp;
  if (body.settings === null) scenario.settings = {};
  else if (typeof body.settings === 'object' && !Array.isArray(body.settings)) {
    scenario.settings = { ...(body.settings as Record<string, unknown>) };
  }
  if (body.fail === null) scenario.fail = null;
  else if (typeof body.fail === 'object' && !Array.isArray(body.fail)) {
    const fail = body.fail as Record<string, unknown>;
    if (
      typeof fail.match === 'string' &&
      (fail.status === 'down' || typeof fail.status === 'number') &&
      FAIL_BODIES.has(String(fail.body ?? 'envelope'))
    ) {
      scenario.fail = {
        match: fail.match,
        status: fail.status,
        body: (fail.body ?? 'envelope') as 'envelope' | 'html' | 'empty',
      };
    }
  }
  if (body.sets === null) scenario.sets = null;
  else if (typeof body.sets === 'number' && body.sets >= 1 && body.sets <= 12) {
    scenario.sets = Math.floor(body.sets);
  }
  return { ...scenario };
}

/** 14C (B4): `items` at the steered count (`scenario.sets`), repeated with fresh ids if short. */
function sized<T extends object>(items: T[], id?: keyof T & string): T[] {
  const count = scenario.sets;
  if (count === null || items.length === 0) return items;
  return Array.from({ length: count }, (_, index) => {
    const item = items[index % items.length] as T;
    return index < items.length || !id ? item : { ...item, [id]: `${String(item[id])}-${index}` };
  });
}

/** The featured quotes at the steered count; as authored (one not featured) otherwise. */
function sizedQuotes<T extends { id: string; isFeatured: boolean }>(rows: T[]): T[] {
  return scenario.sets === null
    ? rows
    : sized(
        rows.filter((row) => row.isFeatured),
        'id',
      );
}

const now = () => Date.now() + scenario.clockOffsetMs;

const MEDIA = 'http://127.0.0.1:7998/media';

/** CMS media at one ratio, in three widths and two formats (the resolver crops what it needs). */
export function cmsImage(name: string, width = 1200, height = 900): CmsMediaDto {
  const sizes = [480, 960, 1440];
  return {
    id: `cms-${name}`,
    url: `${MEDIA}/cms-${name}-original.png`,
    width,
    height,
    altText: `Fixture ${name}`,
    blurhash: null,
    lqip: null,
    dominantColorHex: '#EBE3D9',
    mimeType: 'image/png',
    sources: ['WEBP', 'PNG'].flatMap((format) =>
      sizes.map((size) => ({
        label: `W${size}`,
        path: `cms/${name}-${size}.${format.toLowerCase()}`,
        url: `${MEDIA}/cms-${name}-${size}.${format.toLowerCase()}`,
        width: size,
        height: Math.round((size * height) / width),
        format,
        deviceTarget: 'ALL',
      })),
    ),
  };
}

const banner = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Fixture banner ${id}`,
  placement: 'HOME_HERO',
  mediaId: `cms-${id}`,
  mobileMediaId: null,
  media: { ...cmsImage(id, 2400, 1000), mediaId: `cms-${id}`, alt: 'Fixture banner' },
  mobileMedia: null,
  altText: 'Fixture banner photograph',
  headline: 'A fixture campaign',
  subheadline: 'Banner subheadline from the banner manager.',
  ctaLabel: 'Call the fixture shop',
  ctaUrl: 'tel:+910000000000',
  ctaStyle: 'SECONDARY',
  backgroundHex: null,
  textHex: '#2b2118',
  ...extra,
});

const store = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  name,
  slug: `fixture-${id}`,
  addressLine1: `${id.toUpperCase()} Fixture Road`,
  addressLine2: null,
  city: 'Fixture City',
  state: 'Fixture State',
  stateCode: 'FS',
  pincode: '560000',
  phone: '+91 00000 0000' + id.slice(-1),
  email: `${id}@fixture.test`,
  mapsUrl: 'https://maps.example.test/fixture',
  latitude: null,
  longitude: null,
  openingHoursJson: JSON.stringify([
    ...['MON', 'TUE', 'WED', 'THU', 'FRI'].map((day) => ({
      day,
      opens: '10:00',
      closes: '19:00',
      closed: false,
    })),
    { day: 'SAT', opens: '10:00', closes: '20:00', closed: false },
    { day: 'SUN', opens: '00:00', closes: '00:00', closed: true },
  ]),
  isFlagship: false,
  position: 1,
  images: [],
  ...extra,
});

export const STORES = [
  store('s1', 'Fixture Flagship Showroom', { isFlagship: true, position: 0 }),
  store('s2', 'Fixture Second Showroom'),
  store('s3', 'Fixture Third Showroom', { position: 2 }),
  store('s4', 'Fixture Fourth Showroom', { position: 3, mapsUrl: null, email: null }),
];

const block = (
  id: string,
  type: string,
  config: Record<string, unknown>,
  data: Record<string, unknown> = {},
  window: { startsAt?: string; endsAt?: string } = {},
) => ({ id, type, config, data, window });

type FixtureBlock = ReturnType<typeof block>;

/** The block as the API sends it (`pageRenderer.service.ts` `RenderedBlock`). */
const toApi = (entry: FixtureBlock, position: number) => ({
  id: entry.id,
  type: entry.type,
  position,
  anchorId: entry.id === 'faq' ? 'questions' : null,
  // 14C: the story block on the espresso band, as HOME_CMS_RECIPE tells the owner to do it.
  cssClass: entry.id === 'iwt' ? 'story band-dark' : null,
  config: entry.config,
  data: entry.data,
});

const DIRTY_HTML =
  '<h1>Fixture rich text</h1>' +
  '<p onclick="steal()">Plain words with a <a href="/fixture-seating">site link</a>, an ' +
  '<a href="https://example.org/guide" target="_blank">external guide</a>, a ' +
  '<a href="tel:+910000000000">phone link</a> and a <a href="javascript:alert(1)">bad link</a>.</p>' +
  '<script>window.__cmsScriptRan = true</script>' +
  `<img src="${MEDIA}/broken-rich.png" alt="" onerror="window.__cmsOnerrorRan = true">`;

/** Every block type in the contracts, plus an unknown type, two empty blocks and a scheduled one. */
function everyBlock() {
  const featured = collections[0];
  return [
    block(
      'hero',
      'HERO_SLIDER',
      { autoplayMs: 6000, showDots: true },
      {
        slides: [
          {
            headline: 'A fixture hero headline',
            subheadline: 'The first slide, from the block config.',
            ctaLabel: 'Shop the fixture seating',
            ctaUrl: '/fixture-seating',
            media: cmsImage('hero-1', 1600, 900),
            mobileMedia: cmsImage('hero-1-mobile', 800, 1000),
          },
          { headline: 'A typographic slide without a picture', media: null },
        ],
        banners: [banner('banner-1')],
      },
    ),
    block(
      'circles',
      'CATEGORY_CIRCLES',
      { title: 'Fixture categories', showLabels: true },
      {
        categories: sized(
          tree.slice(0, 3).map((node, index) => ({
            id: node.id,
            slug: node.slug,
            name: node.name,
            path: node.path,
            productCount: 0,
            icon: index === 0 ? cmsImage(`circle-${index}`, 800, 1000) : null,
          })),
          'id',
        ),
      },
    ),
    block(
      'usp',
      'USP_STRIP',
      {},
      {
        items: sized([
          { title: 'Fixture promise one', subtitle: 'A subtitle', media: null },
          { title: 'Fixture promise two', media: cmsImage('usp-icon', 80, 80) },
          { title: 'Fixture promise three' },
          { title: 'Fixture promise four' },
        ]),
      },
    ),
    block(
      'carousel',
      'PRODUCT_CAROUSEL',
      {
        title: 'Fixture carousel',
        subtitle: 'Cards from a collection',
        collectionId: featured?.id,
        showViewAll: true,
      },
      { products: cards.slice(0, 6) },
    ),
    block(
      'grid',
      'PRODUCT_GRID',
      { title: 'Fixture grid', columns: 3 },
      { products: cards.slice(2, 5) },
    ),
    block(
      'featured',
      'FEATURED_COLLECTION',
      { showViewAll: true },
      {
        collection: featured
          ? {
              id: featured.id,
              slug: featured.slug,
              name: featured.name,
              description: 'A fixture collection.',
              banner: null,
            }
          : null,
        products: cards.slice(0, 4),
      },
    ),
    block(
      'deal',
      'COUNTDOWN_DEAL',
      {
        headline: 'A fixture deal',
        subheadline: 'Counted against the API clock.',
        endsAt: '2035-12-30T00:00:00.000Z',
      },
      {
        collection: featured ? { id: featured.id, slug: featured.slug, name: featured.name } : null,
        products: cards.slice(1, 5),
      },
    ),
    block(
      'split',
      'BANNER_SPLIT',
      {},
      {
        panels: [
          {
            headline: 'Fixture panel one',
            subheadline: 'Left',
            ctaLabel: 'Open one',
            ctaUrl: '/fixture-seating',
            media: cmsImage('panel-1'),
          },
          { headline: 'Fixture panel two', media: cmsImage('panel-2') },
        ],
      },
    ),
    block(
      'full',
      'BANNER_FULL',
      {
        headline: 'A fixture full-width banner',
        ctaLabel: 'Read the fixture story',
        ctaUrl: '/fixture-story',
        altText: 'A fixture room',
      },
      { media: cmsImage('full', 2100, 900), mobileMedia: null },
    ),
    block('rich', 'RICH_TEXT', { html: DIRTY_HTML, align: 'LEFT' }),
    block(
      'iwt',
      'IMAGE_WITH_TEXT',
      {
        imagePosition: 'RIGHT',
        headline: 'Fixture image with text',
        body: 'The first paragraph.\n\nThe second paragraph.',
        ctaLabel: 'Visit the fixture help',
        ctaUrl: '/help',
      },
      { media: cmsImage('iwt', 1500, 1000), mobileMedia: null },
    ),
    block(
      'video',
      'VIDEO_EMBED',
      {
        url: 'https://www.youtube-nocookie.com/embed/fixture',
        caption: 'A fixture film',
        autoplay: true,
      },
      { media: cmsImage('poster', 1600, 900), mobileMedia: null },
    ),
    block(
      'quotes',
      'TESTIMONIALS',
      { title: 'Fixture testimonials', featuredOnly: true, limit: scenario.sets ?? 6 },
      {
        testimonials: sizedQuotes([
          {
            id: 't1',
            authorName: 'Fixture Author One',
            authorLocation: 'Fixture City',
            authorRole: null,
            quote: 'A featured fixture quote.',
            ratingBp: 50000,
            isFeatured: true,
            avatar: null,
          },
          {
            id: 't2',
            authorName: 'Fixture Author Two',
            authorLocation: null,
            authorRole: 'Architect',
            quote: 'Another featured quote.',
            ratingBp: null,
            isFeatured: true,
            avatar: cmsImage('avatar', 200, 200),
          },
          {
            id: 't3',
            authorName: 'Fixture Author Three',
            authorLocation: null,
            authorRole: null,
            quote: 'Not featured: never shown here.',
            ratingBp: 40000,
            isFeatured: false,
            avatar: null,
          },
        ]),
      },
    ),
    block(
      'faq',
      'FAQ_ACCORDION',
      { title: 'Fixture questions' },
      {
        faqs: [
          {
            id: 'bf1',
            question: 'A fixture block question?',
            answer: 'A fixture block answer.',
            visibility: 'GLOBAL',
            position: 0,
          },
          {
            id: 'bf2',
            question: 'Another block question?',
            answer: 'Another <script>x()</script>answer.',
            visibility: 'GLOBAL',
            position: 1,
          },
        ],
      },
    ),
    block(
      'badges',
      'TRUST_BADGES',
      {},
      {
        items: sized([
          { label: 'Fixture guarantee', caption: 'A caption', media: null },
          { label: 'Fixture warranty', media: null },
        ]),
      },
    ),
    block(
      'stores',
      'STORE_LOCATOR',
      {
        title: 'Fixture showrooms',
        storeIds: scenario.sets === null ? ['s2'] : sized(STORES, 'id').map((store) => store.id),
      },
      { stores: sized(STORES, 'id') },
    ),
    block('newsletter', 'NEWSLETTER_SIGNUP', { headline: 'Never rendered' }),
    block(
      'cta',
      'LEAD_FORM_CTA',
      {
        leadFormKey: 'bulk-order',
        headline: 'A fixture consultation',
        subheadline: 'Tell the fixture workshop about your rooms.',
        buttonLabel: 'Book a fixture consultation',
      },
      { media: null, mobileMedia: null },
    ),
    // On the home only: a form only a home CTA offers (the lead-form page's third surface).
    block(
      'home-cta',
      'LEAD_FORM_CTA',
      {
        leadFormKey: 'fixture-consult',
        headline: 'A fixture home consultation',
        buttonLabel: 'Ask the fixture workshop',
      },
      { media: null, mobileMedia: null },
    ),
    block(
      'insta',
      'INSTAGRAM_GRID',
      { title: 'Fixture social', handle: '@fixture' },
      {
        items: sized([
          { media: cmsImage('insta-1', 800, 800), linkUrl: 'https://social.example.test/p/1' },
          { media: cmsImage('insta-2', 800, 800) },
          { media: cmsImage('insta-3', 800, 800), linkUrl: '/fixture-seating' },
        ]),
      },
    ),
    block(
      'brands',
      'BRAND_STRIP',
      { title: 'Fixture brands' },
      {
        brands: sized(
          [
            {
              id: 'br1',
              slug: 'fixture-brand',
              name: 'Fixture Brand',
              logoMediaId: null as string | null,
              logo: null as CmsMediaDto | null,
            },
            {
              id: 'br2',
              slug: 'other-brand',
              name: 'Other Brand',
              logoMediaId: 'logo',
              logo: cmsImage('logo', 400, 150),
            },
          ],
          'id',
        ),
      },
    ),
    block('spacer', 'SPACER', { heightPx: 32, showDivider: true }),
    block('custom', 'CUSTOM_HTML', {
      html: `<div class="fixed inset-0 z-50"><p>Fixture custom markup.</p></div><img src="${MEDIA}/broken-custom.png" alt="" onerror="window.__customOnerrorRan = true">`,
    }),
    block('unknown', 'HOLOGRAM_WALL', { anything: true }),
    block('empty-grid', 'PRODUCT_GRID', { title: 'An empty fixture grid' }, { products: [] }),
    block(
      'empty-banner',
      'BANNER_FULL',
      { headline: 'A banner without a picture' },
      { media: null },
    ),
    block(
      'scheduled',
      'RICH_TEXT',
      { html: '<p>Scheduled fixture text.</p>', align: 'LEFT' },
      {},
      {
        startsAt: '2030-01-01T00:00:00.000Z',
      },
    ),
  ];
}

/** The API filters blocks by their window (`pageRenderer.service.ts:161-185`); so does the fake. */
function live(blocks: FixtureBlock[]) {
  const at = now();
  return blocks
    .filter(({ window }) => !(window.startsAt && Date.parse(window.startsAt) > at))
    .filter(({ window }) => !(window.endsAt && Date.parse(window.endsAt) <= at))
    .map(toApi);
}

const HOME_BLOCKS = new Set([
  'hero',
  'circles',
  'usp',
  'carousel',
  'iwt',
  'quotes',
  'faq',
  'home-cta',
  'newsletter',
  'unknown',
  'empty-grid',
  'scheduled',
]);

const page = (
  slug: string,
  title: string,
  type: string,
  blocks: unknown[],
  extra: Record<string, unknown> = {},
) => ({
  id: `page-${slug}`,
  slug,
  title,
  type,
  status: 'PUBLISHED',
  excerpt: null,
  seo: {
    title,
    description: null,
    keywords: null,
    canonicalUrl: null,
    noIndex: false,
    ogMedia: null,
  },
  heroMedia: null,
  publishedAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-06-15T09:30:00.000Z',
  pricingBasis: 'DEFAULT_GROUP',
  blocks,
  ...extra,
});

export function cmsHome() {
  if (scenario.home !== 'cms') return fallbackHome;
  return page(
    'home',
    'Fixture home',
    'HOME',
    live(everyBlock().filter((entry) => HOME_BLOCKS.has(entry.id))),
    {
      seo: { ...fallbackHome.seo },
    },
  );
}

export function cmsPage(slug: string) {
  switch (slug) {
    case 'fixture-blocks':
      return page(
        slug,
        'Every fixture block',
        'LANDING',
        live(everyBlock().filter((entry) => entry.id !== 'home-cta')),
      );
    case 'fixture-story':
      return page(
        slug,
        'The fixture story',
        'STANDARD',
        live([
          block('story-text', 'RICH_TEXT', {
            html: '<h2>The fixture story</h2><p>How the fixture workshop works, in plain words.</p><h3>The workshop</h3><p>Another paragraph about it.</p>',
            align: 'LEFT',
          }),
          block(
            'story-iwt',
            'IMAGE_WITH_TEXT',
            { imagePosition: 'LEFT', headline: 'A fixture workbench', body: 'Made by hand.' },
            { media: cmsImage('bench', 1500, 1000) },
          ),
        ]),
        {
          excerpt: 'A fixture excerpt for the story page.',
          heroMedia: cmsImage('story-hero', 2100, 900),
          seo: {
            title: 'The fixture story, told plainly',
            description: 'A fixture SEO description.',
            keywords: null,
            canonicalUrl: null,
            noIndex: false,
            ogMedia: null,
          },
        },
      );
    case 'fixture-terms':
      return page(
        slug,
        'Fixture terms',
        'POLICY',
        live([
          block('terms-text', 'RICH_TEXT', {
            html: '<h2>Fixture terms</h2><h3>Orders</h3><p>Plain terms.</p><script>window.__termsScriptRan = true</script><p><a href="javascript:alert(1)">A bad link</a> and <a href="/faq">the questions</a>.</p>',
            align: 'LEFT',
          }),
        ]),
      );
    case 'cancellation-policy':
      return scenario.home === 'cms'
        ? page(
            slug,
            'Fixture cancellation policy',
            'POLICY',
            live([
              block('cancel-text', 'RICH_TEXT', { html: '<p>Fixture cancellation terms.</p>' }),
            ]),
          )
        : null;
    default:
      return null;
  }
}

/** A renamed page as the resolver reports it since BC-19 was fixed (backend d75b0f7). */
export const RENAMED_PAGE = { from: 'old-fixture-story', to: 'fixture-story' };

/**
 * The resolver's page answers: the renamed page's 301, and since BC-19 a live page itself
 * (`redirect.service.ts` `findEntity`: PAGE, 200), so the proxy rewrites it without asking the
 * page API (14A Q6: that fallback check then never stands in for the resolver's answer).
 */
export function resolvePage(path: string): ResolveResultDto | null {
  const last = path.split('/').filter(Boolean).pop() ?? '';
  const livePage = cmsPage(last);
  if (livePage) {
    return {
      type: 'PAGE',
      path,
      entity: { id: livePage.id, slug: livePage.slug, name: livePage.title, type: 'PAGE' },
      redirectTo: null,
      statusCode: 200,
    };
  }
  if (last !== RENAMED_PAGE.from) return null;
  return {
    type: 'REDIRECT',
    path,
    entity: {
      id: 'page-fixture-story',
      slug: RENAMED_PAGE.to,
      name: 'The fixture story',
      type: 'PAGE',
    },
    redirectTo: `/${RENAMED_PAGE.to}`,
    statusCode: 301,
  };
}

/* -------------------------------------------------------------------- FAQ */

export const FAQ_GROUPS = [
  {
    id: 'g1',
    slug: 'fixture-delivery',
    name: 'Fixture delivery',
    description: 'How fixtures travel.',
    iconMediaId: null,
    position: 0,
    isActive: true,
  },
  {
    id: 'g2',
    slug: 'fixture-payments',
    name: 'Fixture payments',
    description: null,
    iconMediaId: null,
    position: 1,
    isActive: true,
  },
  {
    id: 'g3',
    slug: 'fixture-retired',
    name: 'Retired group',
    description: null,
    iconMediaId: null,
    position: 2,
    isActive: false,
  },
];

const faq = (
  id: string,
  group: string | null,
  question: string,
  answer: string,
  position: number,
  visibility = 'GLOBAL',
) => ({
  id,
  faqCategoryId: group,
  question,
  answer,
  visibility,
  position,
  helpfulYes: 0,
  helpfulNo: 0,
});

const FAQS = [
  faq(
    'f1',
    'g1',
    'When does a fixture order ship?',
    'A fixture order ships after its lead time.',
    0,
    'SHIPPING',
  ),
  faq(
    'f2',
    'g1',
    'Can a fixture delivery be tracked?',
    'Yes, with the fixture tracking number.',
    1,
    'SHIPPING',
  ),
  faq(
    'f3',
    'g2',
    'Which fixture payments are accepted?',
    'Cash on fixture delivery only.',
    0,
    'PAYMENT',
  ),
  faq(
    'f4',
    null,
    'Who makes the fixtures?',
    'The fixture workshop <script>window.__faqScriptRan = true</script>makes them.',
    0,
  ),
  faq('f5', 'g2', 'A question only one product shows?', 'Never on the FAQ page.', 1, 'PRODUCT'),
];

export function generalFaqs(url: URL) {
  const q = url.searchParams.get('q')?.toLowerCase().trim();
  return q
    ? FAQS.filter((item) => `${item.question} ${item.answer}`.toLowerCase().includes(q))
    : FAQS;
}

/* ------------------------------------------------------------ help centre */

const article = (id: string, slug: string, title: string, helpCategoryId: string) => ({
  id,
  slug,
  title,
  excerpt: `The fixture excerpt of “${title}”.`,
  helpCategoryId,
});

const ARTICLES = [
  article('a1', 'fixture-how-to-order', 'How to order a fixture', 'h1'),
  article('a2', 'fixture-change-an-order', 'Change a fixture order', 'h1'),
  article('a3', 'fixture-care-guide', 'The fixture care guide', 'h2'),
];

const HELP_CATEGORIES = [
  {
    id: 'h1',
    slug: 'fixture-orders',
    name: 'Fixture orders',
    description: 'Placing and changing fixture orders.',
    isActive: true,
    children: [
      {
        id: 'h1a',
        slug: 'fixture-returns',
        name: 'Fixture returns',
        description: null,
        isActive: true,
        children: [],
      },
    ],
  },
  {
    id: 'h2',
    slug: 'fixture-care',
    name: 'Fixture care',
    description: null,
    isActive: true,
    children: [],
  },
];

export const helpOverview = { categories: HELP_CATEGORIES, featured: [ARTICLES[0], ARTICLES[2]] };

const summary = (item: (typeof ARTICLES)[number]) => ({
  id: item.id,
  slug: item.slug,
  title: item.title,
  excerpt: item.excerpt,
});

export function helpCategory(slug: string) {
  const all = HELP_CATEGORIES.flatMap((category) => [category, ...category.children]);
  const found = all.find((category) => category.slug === slug);
  if (!found) return null;
  return {
    ...found,
    articles: ARTICLES.filter((item) => item.helpCategoryId === found.id).map(summary),
  };
}

export function helpArticle(slug: string) {
  const found = ARTICLES.find((item) => item.slug === slug);
  if (!found) return null;
  return {
    ...found,
    bodyHtml:
      `<h2>${found.title}</h2>` +
      '<p>Pick a fixture, then <a href="/faq">read the questions</a> or the <a href="https://example.org/manual">external manual</a>.</p>' +
      '<ol><li><strong>Choose</strong> the options.</li><li>Place the order.</li></ol>' +
      '<script>window.__helpScriptRan = true</script>' +
      `<img src="${MEDIA}/help-diagram.png" alt="A fixture diagram" width="640" height="360" onerror="window.__helpOnerrorRan = true">` +
      '<p><a href="javascript:alert(1)">A bad link</a></p>' +
      '<iframe src="https://www.youtube.com/embed/fixture"></iframe>',
    helpfulYes: 0,
    helpfulNo: 0,
    seoTitle: null,
    seoDescription: null,
    publishedAt: '2026-03-01T00:00:00.000Z',
    related: ARTICLES.filter((item) => item.slug !== slug)
      .slice(0, 1)
      .map(summary),
  };
}

export const stores = () => (scenario.home === 'cms' ? STORES : []);
