import type { CartDto, CartLineDto } from '../../src/contracts/shared/types/cart';
import type { GalleryItemDto } from '../../src/contracts/shared/types/media';
import type {
  PriceBreakdown,
  ServiceabilityResult,
} from '../../src/contracts/shared/types/pricing';
import type {
  OptionAvailabilityDto,
  ProductCardDto,
  ProductDetailDto,
} from '../../src/contracts/shared/types/storefront';

import { cards, listingCards } from './fixtures';

/**
 * Product page fixtures for the fake API (Prompt 06), typed from the vendored DTOs and generic on
 * purpose. Each fixture product exercises one state:
 * - fixture-card-1: sparse options (walnut + linen, oak + velvet, ash + linen out of stock), a
 *   saving, a video and a dimension sheet, a product FAQ, a complementary rail; choosing
 *   oak + velvet makes `/price` fail (the calm failure state);
 * - fixture-card-4: out of stock, no options;
 * - fixture-card-6: made to order (21 days), customisable;
 * - fixture-card-5: pre-order (10 days);
 * - fixture-card-3: no photos at all.
 */
const MEDIA = 'http://127.0.0.1:7998/media';

const galleryItem = (slug: string, n: number, role: GalleryItemDto['role']): GalleryItemDto => ({
  mediaId: `${slug}-m${n}`,
  productMediaId: `${slug}-pm${n}`,
  role,
  position: n,
  alt: role === 'VIDEO' ? 'Fixture film' : null,
  width: 1200,
  height: 900,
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
        ).map(([label, width, height]) => ({
          label,
          format: 'JPEG',
          width,
          height,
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
    gallery: [galleryItem('fixture-card-5', 1, 'PRIMARY')],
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
    const base = listingCards.find((item) => item.slug === slug);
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
    taxPaise: Math.round(variant.price * qty * 0.18),
    taxRateBp: 1800,
    taxSplit: { cgstPaise: 0, sgstPaise: 0, igstPaise: 0 },
    totalPaise: Math.round(variant.price * qty * 1.18),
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
    placeOfSupply: { stateCode: null, isInterState: false, source: 'DEFAULT' },
    pricesIncludeTax: false,
    calculatedAt: '2026-01-01T00:00:00.000Z',
    engineVersion: 1,
    contextHash: 'fixture',
  } as unknown as PriceBreakdown;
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

interface Cart {
  id: string;
  lines: Array<{ id: string; slug: string; variantId: string; qty: number }>;
  version: number;
}

const carts = new Map<string, Cart>();
const replies = new Map<string, CartDto>();
let sequence = 0;

export function cartFor(id: string | null): Cart {
  const existing = id ? carts.get(id) : undefined;
  if (existing) return existing;
  sequence += 1;
  const cart: Cart = { id: `fixture-cart-${sequence}`, lines: [], version: 0 };
  carts.set(cart.id, cart);
  return cart;
}

export function cartDto(cart: Cart): CartDto {
  const lines: CartLineDto[] = cart.lines.map((line, position) => {
    const fixture = bySlug.get(line.slug) as Fixture;
    const variant = variantOf(fixture, line.variantId) as Variant;
    return {
      id: line.id,
      lineKey: line.id,
      productId: fixture.card.id,
      productSlug: line.slug,
      variantId: variant.id,
      sku: fixture.card.sku,
      name: fixture.card.name,
      variantName: null,
      qty: line.qty,
      saveState: 'IN_CART',
      position,
      note: null,
      image: fixture.card.image,
      options: fixture.options.flatMap((attribute) =>
        attribute.values
          .filter((value) => variant.valueIds.includes(value.valueId))
          .map((value) => ({
            attributeId: attribute.attributeId,
            attributeCode: attribute.code,
            attributeName: attribute.name,
            valueId: value.valueId,
            label: value.label,
            colorHex: value.colorHex,
          })),
      ),
      unitPricePaise: variant.price,
      listPricePaise: fixture.listPricePaise,
      subtotalPaise: variant.price * line.qty,
      discountPaise: 0,
      taxPaise: 0,
      totalPaise: variant.price * line.qty,
      savingsPaise: 0,
      addedUnitPricePaise: variant.price,
      lastUnitPricePaise: null,
      addedAt: '2026-01-01T00:00:00.000Z',
      availableQty: 7,
      inStock: true,
      isMadeToOrder: variant.status === 'MADE_TO_ORDER',
      leadTimeDays: variant.leadTimeDays ?? null,
      minOrderQty: 1,
      maxOrderQty: 3,
      allowCustomization: false,
    } as CartLineDto;
  });
  const subtotal = lines.reduce((sum, line) => sum + line.subtotalPaise, 0);
  return {
    id: cart.id,
    status: 'ACTIVE',
    currency: 'INR',
    isGuest: true,
    itemCount: lines.length,
    quantityTotal: lines.reduce((sum, line) => sum + line.qty, 0),
    lines,
    savedForLater: [],
    breakdown: { subtotalPaise: subtotal, pricesIncludeTax: false } as PriceBreakdown,
    coupon: null,
    delivery: null,
    priceChanges: [],
    issues: [],
    isCheckoutReady: lines.length > 0,
    blockingCount: 0,
    minOrderValuePaise: 0,
    updatedAt: '2026-01-01T00:00:00.000Z',
    version: cart.version,
  } as CartDto;
}

type CartAnswer = { status: number; data?: CartDto; code?: string; message?: string };

/** POST /cart/items: one line per key; the same Idempotency-Key replays the first answer. */
export function addItem(cart: Cart, body: Record<string, unknown>, key: string | null): CartAnswer {
  if (!key)
    return { status: 400, code: 'IDEMPOTENCY_KEY_REQUIRED', message: 'Idempotency-Key required' };
  const replay = replies.get(key);
  if (replay) return { status: 201, data: replay };
  const fixture = bySlug.get(String(body.slug));
  const variant = fixture && variantOf(fixture, (body.variantId as string) ?? null);
  if (!fixture || !variant || variant.status === 'OUT_OF_STOCK') {
    return {
      status: 404,
      code: 'NOT_FOUND',
      message: 'That option is not available (backend text)',
    };
  }
  const qty = Number(body.qty) || 1;
  const line = cart.lines.find(
    (item) => item.slug === fixture.card.slug && item.variantId === variant.id,
  );
  if (line) line.qty += qty;
  else
    cart.lines.push({
      id: `line-${cart.lines.length + 1}-${variant.id}`,
      slug: fixture.card.slug,
      variantId: variant.id,
      qty,
    });
  cart.version += 1;
  const data = cartDto(cart);
  replies.set(key, data);
  return { status: 201, data };
}

export function changeItem(cart: Cart, lineId: string, qty: number | null): CartAnswer {
  const index = cart.lines.findIndex((line) => line.id === lineId);
  if (index < 0) return { status: 404, code: 'NOT_FOUND', message: 'No such line' };
  if (qty === null) cart.lines.splice(index, 1);
  else (cart.lines[index] as Cart['lines'][number]).qty = Math.min(3, Math.max(1, qty));
  cart.version += 1;
  return { status: 200, data: cartDto(cart) };
}

/** The fake resolver's product answers: a renamed slug 301s to its product (Prompt 06 A1). */
export const RENAMED_PRODUCT = { from: 'old-fixture-card-1', to: 'fixture-card-1' };
