import type { GalleryItemDto } from '../../src/contracts/shared/types/media';
import { gstOnTaxable } from '../../src/contracts/shared/money';
import type {
  PriceBreakdown,
  ServiceabilityResult,
} from '../../src/contracts/shared/types/pricing';
import type {
  OptionAvailabilityDto,
  ProductCardDto,
  ProductDetailDto,
} from '../../src/contracts/shared/types/storefront';

import { cardBySlug, cards, knownCards } from './fixtures';

/**
 * Product page fixtures for the fake API (Prompt 06), typed from the vendored DTOs and generic on
 * purpose. Each fixture product exercises one state:
 * - fixture-card-1: sparse options (walnut + linen, oak + velvet, ash + linen out of stock), a
 *   saving, a video and a dimension sheet, a product FAQ, a complementary rail; choosing
 *   oak + velvet makes `/price` fail (the calm failure state);
 * - fixture-card-4: out of stock, no options;
 * - fixture-card-6: made to order (21 days), customisable;
 * - fixture-card-5: pre-order (10 days), one upright photo (3:4);
 * - fixture-card-3: no photos at all.
 */
const MEDIA = 'http://127.0.0.1:7998/media';

const galleryItem = (
  slug: string,
  n: number,
  role: GalleryItemDto['role'],
  /** 14C: a photo's declared proportions (the served file is a 16 px square either way). */
  [w, h]: [number, number] = [1200, 900],
): GalleryItemDto => ({
  mediaId: `${slug}-m${n}`,
  productMediaId: `${slug}-pm${n}`,
  role,
  position: n,
  alt: role === 'VIDEO' ? 'Fixture film' : null,
  width: w,
  height: h,
  focalPoint: null,
  blurhash: null,
  lqip: null,
  url: role === 'VIDEO' ? `${MEDIA}/${slug}-film.mp4` : `${MEDIA}/${slug}-${n}-original.png`,
  deviceTarget: 'ALL',
  attributeValueId: null,
  variantId: null,
  sources:
    role === 'VIDEO'
      ? []
      : (
          [
            ['SMALL', 320, 240],
            ['MEDIUM', 800, 600],
            ['LARGE', 1200, 900],
            ['XLARGE', 1600, 1200],
          ] as const
        ).map(([label, width]) => ({
          label,
          format: 'JPEG',
          width,
          height: Math.round((width * h) / w),
          url: `${MEDIA}/${slug}-${n}-${label.toLowerCase()}.png`,
        })),
});

interface Value {
  id: string;
  label: string;
  colorHex?: string;
  delta?: number;
}

const option = (attributeId: string, name: string, values: Value[]) => ({
  attributeId,
  code: attributeId,
  name,
  inputType: 'SELECT',
  values: values.map((value) => ({
    attributeId,
    attributeCode: attributeId,
    attributeName: name,
    valueId: value.id,
    valueCode: value.id,
    label: value.label,
    description: value.id === 'fx-velvet' ? 'Soft, deep pile; fixture helper text.' : null,
    colorHex: value.colorHex ?? null,
    swatchMediaId: null,
    swatchImage: null,
    isAvailable: true,
    isInStock: true,
    variantIds: [],
    priceDeltaPaise: value.delta ?? null,
  })),
});

interface Variant {
  id: string;
  valueIds: string[];
  status: string;
  price: number;
  leadTimeDays?: number | null;
}

interface Fixture {
  card: ProductCardDto;
  variants: Variant[];
  options: OptionAvailabilityDto['attributes'];
  listPricePaise: number | null;
  gallery: GalleryItemDto[];
  overrides?: Partial<ProductDetailDto>;
  faqs?: Array<{ id: string; question: string; answer: string }>;
  failingVariant?: string;
}

const card = (slug: string) => {
  const found = cards.find((item) => item.slug === slug);
  if (!found) throw new Error(`no fixture card ${slug}`);
  return found;
};

const FIXTURES: Fixture[] = [
  {
    card: card('fixture-card-1'),
    options: [
      option('fx-colour', 'Colour', [
        { id: 'fx-walnut', label: 'Walnut', colorHex: '#5B3A29' },
        { id: 'fx-oak', label: 'Oak', colorHex: '#C8A27A' },
        { id: 'fx-ash', label: 'Ash', colorHex: '#D9CBB8' },
      ]),
      option('fx-fabric', 'Fabric', [
        { id: 'fx-linen', label: 'Linen' },
        { id: 'fx-velvet', label: 'Velvet', delta: 250_000 },
      ]),
    ],
    variants: [
      {
        id: 'fx1-walnut-linen',
        valueIds: ['fx-walnut', 'fx-linen'],
        status: 'IN_STOCK',
        price: 1_899_900,
      },
      {
        id: 'fx1-oak-velvet',
        valueIds: ['fx-oak', 'fx-velvet'],
        status: 'LOW_STOCK',
        price: 2_149_900,
      },
      {
        id: 'fx1-ash-linen',
        valueIds: ['fx-ash', 'fx-linen'],
        status: 'OUT_OF_STOCK',
        price: 1_899_900,
      },
    ],
    listPricePaise: 2_199_900,
    gallery: [
      galleryItem('fixture-card-1', 1, 'PRIMARY'),
      galleryItem('fixture-card-1', 2, 'GALLERY'),
      galleryItem('fixture-card-1', 3, 'LIFESTYLE'),
      galleryItem('fixture-card-1', 4, 'VIDEO'),
      galleryItem('fixture-card-1', 5, 'DIMENSION_SHEET'),
    ],
    faqs: [
      {
        id: 'faq-1',
        question: 'Does the fixture finish vary?',
        answer:
          '<p>Every fixture board differs. <strong>That is expected.</strong></p><script>window.__faqScript = true</script><p onclick="steal()">Second paragraph.</p>',
      },
    ],
    failingVariant: 'fx1-oak-velvet',
    overrides: {
      description:
        'A fixture lounge chair description.\n\nA second paragraph with <b>tags</b> that must stay text.',
      careInstructions: 'Dust with a dry fixture cloth.',
      manufacturingNote: 'Built in the fixture workshop.',
      warrantyMonths: 24,
      manufacturedInHouse: true,
      dimensions: {
        lengthMm: 1800,
        widthMm: 900,
        heightMm: 750,
        seatHeightMm: 450,
        weightGrams: 25_000,
      },
      specs: [
        {
          groupId: 'g-material',
          groupName: 'Material',
          items: [{ attributeId: 'a-wood', label: 'Wood', value: 'Fixture wood', unit: null }],
        },
      ],
      relationGroups: [{ type: 'COMPLEMENTARY', items: cards.slice(2, 6) }],
      ratingAvgBp: 42_000,
      ratingCount: 12,
    },
  },
  {
    card: card('fixture-card-4'),
    options: [],
    variants: [{ id: 'fx4-default', valueIds: [], status: 'OUT_OF_STOCK', price: 5_600_000 }],
    listPricePaise: 6_100_000,
    gallery: [
      galleryItem('fixture-card-4', 1, 'PRIMARY'),
      galleryItem('fixture-card-4', 2, 'GALLERY'),
    ],
  },
  {
    card: card('fixture-card-6'),
    options: [
      option('fx-size', 'Size', [
        { id: 'fx-3-seater', label: '3-seater' },
        { id: 'fx-4-seater', label: '4-seater', delta: 900_000 },
      ]),
    ],
    variants: [
      {
        id: 'fx6-3',
        valueIds: ['fx-3-seater'],
        status: 'MADE_TO_ORDER',
        price: 7_450_000,
        leadTimeDays: 21,
      },
      {
        id: 'fx6-4',
        valueIds: ['fx-4-seater'],
        status: 'MADE_TO_ORDER',
        price: 8_350_000,
        leadTimeDays: 28,
      },
    ],
    listPricePaise: 8_900_000,
    gallery: [
      galleryItem('fixture-card-6', 1, 'PRIMARY'),
      galleryItem('fixture-card-6', 2, 'LIFESTYLE'),
    ],
    overrides: {
      allowCustomization: true,
      isMadeToOrder: true,
      leadTimeDays: 21,
      manufacturingNote: 'Made to your order in the fixture workshop.',
    },
  },
  {
    card: card('fixture-card-5'),
    options: [],
    variants: [
      { id: 'fx5-default', valueIds: [], status: 'PREORDER', price: 699_900, leadTimeDays: 10 },
    ],
    listPricePaise: null,
    // 14C: an upright piece, so the gallery's own proportions can be proven.
    gallery: [galleryItem('fixture-card-5', 1, 'PRIMARY', [900, 1200])],
  },
  {
    card: card('fixture-card-3'),
    options: [],
    variants: [{ id: 'fx3-default', valueIds: [], status: 'IN_STOCK', price: 1_299_000 }],
    listPricePaise: null,
    gallery: [],
  },
];

const specific = new Map(FIXTURES.map((fixture) => [fixture.card.slug, fixture]));

/** Every other listing card gets a plain page, so hover prefetch never meets a 404. */
const bySlug = {
  get(slug: string): Fixture | undefined {
    const known = specific.get(slug);
    if (known) return known;
    const base = cardBySlug(slug);
    if (!base) return undefined;
    return {
      card: base,
      options: [],
      variants: [
        { id: `${slug}-default`, valueIds: [], status: base.stockStatus, price: base.pricePaise },
      ],
      listPricePaise: base.compareAtPricePaise,
      gallery: base.image ? [galleryItem(slug, 1, 'PRIMARY')] : [],
    };
  },
};

export const PDP_SLUGS = FIXTURES.map((fixture) => fixture.card.slug);

function breakdownFor(fixture: Fixture, variant: Variant, qty: number): PriceBreakdown {
  const list = fixture.listPricePaise;
  const savings = list !== null && list > variant.price ? list - variant.price : 0;
  // A-076 (backend `430edee`): GST per head on the taxable value, each half rounded on its own.
  const heads = gstOnTaxable(variant.price * qty, 1800, true);
  const line = {
    lineId: 'L1',
    productId: fixture.card.id,
    variantId: variant.id,
    qty,
    baseUnitPaise: variant.price,
    unitPricePaise: variant.price,
    ...(list !== null ? { listPricePaise: list } : {}),
    components: [],
    subtotalPaise: variant.price * qty,
    discountPaise: 0,
    taxablePaise: variant.price * qty,
    taxPaise: heads.taxPaise,
    taxRateBp: 1800,
    taxSplit: { cgstPaise: heads.cgstPaise, sgstPaise: heads.sgstPaise, igstPaise: 0 },
    hsnCode: '9403',
    totalPaise: variant.price * qty + heads.taxPaise,
    savingsPaise: savings * qty,
    savingsPercentBp: list ? Math.floor((savings * 10_000) / list) : 0,
    isMadeToOrder: variant.status === 'MADE_TO_ORDER',
    ...(variant.leadTimeDays ? { leadTimeDays: variant.leadTimeDays } : {}),
  };
  return {
    currency: 'INR',
    lines: [line],
    components: [],
    subtotalPaise: line.subtotalPaise,
    discountPaise: 0,
    shippingPaise: 0,
    taxPaise: line.taxPaise,
    taxSplit: line.taxSplit,
    roundingPaise: 0,
    grandTotalPaise: line.totalPaise,
    totalSavingsPaise: line.savingsPaise,
    appliedRuleIds: [],
    // The engine's own shape (`PlaceOfSupply`); before a pincode, the configured default.
    placeOfSupply: {
      sellerStateCode: 'KA',
      buyerStateCode: 'KA',
      isIntraState: true,
      isFallback: true,
    },
    pricesIncludeTax: false,
    calculatedAt: '2026-01-01T00:00:00.000Z',
    engineVersion: 3,
    contextHash: 'fixture',
  };
}

const variantOf = (fixture: Fixture, id: string | null) =>
  fixture.variants.find((variant) => variant.id === id) ?? fixture.variants[0];

function optionsOf(fixture: Fixture): OptionAvailabilityDto {
  return {
    productId: fixture.card.id,
    attributes: fixture.options,
    combinations: fixture.options.length
      ? fixture.variants.map((variant) => ({
          variantId: variant.id,
          valueIds: variant.valueIds,
          isInStock: variant.status !== 'OUT_OF_STOCK',
        }))
      : [],
    defaultVariantId: fixture.variants[0]?.id ?? null,
    resolvedVariantId: fixture.variants[0]?.id ?? null,
  };
}

export function productDetail(slug: string): ProductDetailDto | null {
  const fixture = bySlug.get(slug);
  if (!fixture) return null;
  const { card: base } = fixture;
  const first = fixture.variants[0] as Variant;
  return {
    id: base.id,
    slug: base.slug,
    sku: base.sku,
    name: base.name,
    subtitle: 'A fixture subtitle',
    shortDescription: 'A short fixture description for the product page.',
    description: 'A fixture product description.',
    productType: fixture.options.length ? 'VARIABLE' : 'SIMPLE',
    brand: { id: 'b-1', slug: 'fixture-brand', name: 'Fixture Brand' },
    breadcrumbs: [{ slug: 'fixture-seating', name: 'fixture-seating', path: '/fixture-seating' }],
    categories: [
      { id: 'cat-1', slug: 'fixture-seating', name: 'Fixture Seating', isPrimary: true },
    ],
    collections: [],
    gallery: [],
    variants: fixture.variants.map((variant, index) => ({
      id: variant.id,
      sku: `${base.sku}-${index}`,
      name: variant.valueIds.join(' / ') || null,
      isDefault: index === 0,
      isActive: true,
      inStock: variant.status !== 'OUT_OF_STOCK',
      stockStatus: variant.status,
      stockQty: variant.status === 'OUT_OF_STOCK' ? 0 : 7,
      leadTimeDays: variant.leadTimeDays ?? null,
      optionValueIds: variant.valueIds,
    })),
    options: optionsOf(fixture),
    price: breakdownFor(fixture, first, 1),
    pricingBasis: 'DEFAULT_GROUP',
    compareAtPricePaise: fixture.listPricePaise,
    savingsPaise: 0,
    savingsPercentBp: 0,
    priceNote: null,
    showSavingsBadge: true,
    inStock: first.status !== 'OUT_OF_STOCK',
    stockStatus: first.status,
    isMadeToOrder: first.status === 'MADE_TO_ORDER',
    leadTimeDays: first.leadTimeDays ?? null,
    minOrderQty: 1,
    maxOrderQty: 3,
    allowCustomization: false,
    manufacturedInHouse: false,
    manufacturingNote: null,
    badges: base.badges,
    warrantyMonths: null,
    careInstructions: null,
    assemblyRequired: false,
    dimensions: {
      lengthMm: null,
      widthMm: null,
      heightMm: null,
      seatHeightMm: null,
      weightGrams: null,
    },
    specs: [],
    delivery: null,
    related: cards.filter((item) => item.slug !== slug).slice(0, 4),
    frequentlyBoughtTogether: [],
    relationGroups: [],
    ratingAvgBp: 0,
    ratingCount: 0,
    seo: {
      title: `${base.name} | Fixture Furniture Co`,
      description: `${base.name}, a fixture product.`,
      keywords: null,
      canonicalPath: `/products/${base.slug}`,
    },
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: base.name,
        sku: base.sku,
        // As the backend's (pdp.service.ts `jsonLd`): the gallery's picture URLs.
        image: fixture.gallery.filter((item) => item.role !== 'VIDEO').map((item) => item.url),
        offers: { '@type': 'Offer', price: '0.00', url: `/products/${base.slug}` },
      },
    ],
    ...fixture.overrides,
  };
}

export function productGallery(slug: string) {
  const fixture = bySlug.get(slug);
  return fixture ? { productId: fixture.card.id, slug, items: fixture.gallery } : null;
}

/** `null` for an unknown product or variant; `'fail'` for the fixture's failing variant. */
export function productPrice(slug: string, url: URL): PriceBreakdown | 'fail' | null {
  const fixture = bySlug.get(slug);
  if (!fixture) return null;
  const id = url.searchParams.get('variantId');
  if (id && !fixture.variants.some((variant) => variant.id === id)) return null;
  if (id && id === fixture.failingVariant) return 'fail';
  const variant = variantOf(fixture, id) as Variant;
  return breakdownFor(fixture, variant, Number(url.searchParams.get('qty')) || 1);
}

export function productFaqs(url: URL) {
  const fixture = bySlug.get(url.searchParams.get('productSlug') ?? '');
  return fixture?.faqs ?? [];
}

export function serviceability(pincode: string): ServiceabilityResult {
  const serviceable = !pincode.startsWith('9');
  return {
    pincode,
    isServiceable: serviceable,
    codAvailable: pincode.startsWith('5'),
    zoneCode: serviceable ? 'Z1' : null,
    zoneName: serviceable ? 'Fixture zone' : null,
    city: serviceable ? 'Fixture City' : null,
    state: null,
    stateCode: null,
    etaMinDays: serviceable ? 3 : null,
    etaMaxDays: serviceable ? 6 : null,
    matchedBy: serviceable ? 'PINCODE' : 'NONE',
  };
}

/* --------------------------------------------------------------------- the cart */

/**
 * What a cart or wishlist line needs to know about a product (Prompt 09: the fake cart in
 * `cart.ts`): its card, the chosen (or default) variant, the options and the MRP. Every listing
 * card has one, so hearts and adds work on any fixture piece.
 */
export function lineProduct(slug: string, variantId: string | null) {
  const fixture = bySlug.get(slug);
  if (!fixture) return null;
  const variant = variantOf(fixture, variantId);
  if (!variant) return null;
  return {
    card: fixture.card,
    variant,
    options: fixture.options,
    listPricePaise: fixture.listPricePaise,
  };
}
export type LineProduct = NonNullable<ReturnType<typeof lineProduct>>;

/** A product's slug from its id (the wishlist takes either). */
export function slugOfProduct(id: string): string | null {
  return knownCards.find((item) => item.id === id)?.slug ?? null;
}

/** The fake resolver's product answers: a renamed slug 301s to its product (Prompt 06 A1). */
export const RENAMED_PRODUCT = { from: 'old-fixture-card-1', to: 'fixture-card-1' };
