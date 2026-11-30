import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CategoryNode } from '@shared/types/catalog';
import type { GalleryItemDto } from '@shared/types/media';
import type { PriceBreakdown } from '@shared/types/pricing';
import type { ProductDetailDto } from '@shared/types/storefront';

import { dimensionSheets, gallerySlides } from '@/lib/media/gallery';

import { customisationFormKey, paiseToDecimal, productJsonLd, productTrail } from './seo';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://shop.example'));
afterEach(() => vi.unstubAllEnvs());

const node = (
  slug: string,
  name: string,
  children: CategoryNode[] = [],
  leadFormKey: string | null = null,
) => ({ slug, name, children, leadFormKey }) as CategoryNode;

const TREE = [
  node('sofas', 'Sofas', [
    node('fabric-sofas', 'Fabric Sofas'),
    node('make-your-own-sofas', 'Make your own', [], 'custom-sofa'),
  ]),
];

const detail = (overrides: Partial<ProductDetailDto> = {}) =>
  ({
    slug: 'amber-sofa',
    name: 'Amber Sofa',
    sku: 'CW-AMBER',
    breadcrumbs: [
      { slug: 'sofas', name: 'sofas', path: '/sofas' },
      { slug: 'fabric-sofas', name: 'Fabric Sofas', path: '/sofas/fabric-sofas' },
    ],
    categories: [{ id: '1', slug: 'fabric-sofas', name: 'Fabric Sofas', isPrimary: true }],
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: 'Amber Sofa',
        image: ['https://media.example/a.jpg'],
        offers: { '@type': 'Offer', price: '1.00', url: '/products/amber-sofa' },
        aggregateRating: { '@type': 'AggregateRating', ratingValue: '4.4', reviewCount: 61 },
      },
      { '@type': 'BreadcrumbList', itemListElement: [] },
    ],
    ...overrides,
  }) as ProductDetailDto;

const breakdown = { lines: [{ unitPricePaise: 3_299_905 }] } as PriceBreakdown;

describe('product SEO', () => {
  it('formats paise for schema.org without floating point', () => {
    expect(paiseToDecimal(3_299_900)).toBe('32999.00');
    expect(paiseToDecimal(5)).toBe('0.05');
    expect(paiseToDecimal(-150)).toBe('-1.50');
  });

  it("keeps the API's Product, absolute, with our Offer from /price and the variant's availability", () => {
    const ld = productJsonLd(detail(), breakdown, 'MADE_TO_ORDER');
    expect(ld).toMatchObject({
      '@type': 'Product',
      url: 'https://shop.example/products/amber-sofa',
      image: ['https://media.example/a.jpg'],
      aggregateRating: { ratingValue: '4.4' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: '32999.05',
        availability: 'https://schema.org/MadeToOrder',
        url: 'https://shop.example/products/amber-sofa',
      },
    });
  });

  it('has no Offer at all when there is no price, never a made-up one', () => {
    expect(productJsonLd(detail(), null, 'IN_STOCK')).not.toHaveProperty('offers');
    expect(productJsonLd(detail({ jsonLd: [] }), breakdown, 'NEW')).toMatchObject({
      '@type': 'Product',
      name: 'Amber Sofa',
      offers: { price: '32999.05' },
    });
  });

  it('builds the trail from the primary path with tree names and flat category links', () => {
    expect(productTrail(detail(), TREE)).toEqual([
      { name: 'Home', path: '/' },
      { name: 'Sofas', path: '/sofas' },
      { name: 'Fabric Sofas', path: '/fabric-sofas' },
      { name: 'Amber Sofa', path: '/products/amber-sofa' },
    ]);
  });

  it("finds the nearest category's enquiry form for a customisation request", () => {
    expect(customisationFormKey(detail(), TREE)).toBeNull();
    const custom = detail({
      categories: [
        { id: '1', slug: 'fabric-sofas', name: 'Fabric Sofas', isPrimary: true },
        { id: '2', slug: 'make-your-own-sofas', name: 'Make your own', isPrimary: false },
      ],
    });
    expect(customisationFormKey(custom, TREE)).toBe('custom-sofa');
  });
});

const item = (role: string, key: string, extra: Partial<GalleryItemDto> = {}) =>
  ({
    mediaId: key,
    productMediaId: key,
    role,
    position: 1,
    alt: null,
    width: 1200,
    height: 900,
    focalPoint: null,
    blurhash: null,
    lqip: null,
    url: `https://media.example/${key}.bin`,
    deviceTarget: 'ALL',
    attributeValueId: null,
    variantId: null,
    sources: [
      {
        label: 'MEDIUM',
        format: 'JPEG',
        url: `https://media.example/${key}-800.jpg`,
        width: 800,
        height: 600,
      },
      {
        label: 'LARGE',
        format: 'JPEG',
        url: `https://media.example/${key}-1200.jpg`,
        width: 1200,
        height: 900,
      },
    ],
    ...extra,
  }) as GalleryItemDto;

describe('gallery slides', () => {
  it("keeps the API's order, plays VIDEO as video and keeps DIMENSION_SHEET apart", () => {
    const items = [
      item('GALLERY', 'scoped'),
      item('PRIMARY', 'primary'),
      item('DIMENSION_SHEET', 'sheet'),
      item('VIDEO', 'film', { sources: [] }),
      item('THREE_SIXTY', 'spin'),
    ];
    const slides = gallerySlides(items, 'Amber Sofa');
    expect(slides.map((slide) => `${slide.kind}:${slide.key}`)).toEqual([
      'image:scoped',
      'image:primary',
      'video:film',
      'image:spin',
    ]);
    expect(slides[2]).toMatchObject({
      url: 'https://media.example/film.bin',
      label: 'Amber Sofa: video',
    });
    expect(dimensionSheets(items, 'Amber Sofa')).toHaveLength(1);
    expect(gallerySlides([], 'Amber Sofa')).toEqual([]);
  });

  it('offers every rendition, so the lightbox can take the largest', () => {
    const [first] = gallerySlides([item('PRIMARY', 'p')], 'Amber Sofa');
    expect(
      first?.kind === 'image' && first.image.sources.at(-1)?.candidates.map((c) => c.width),
    ).toEqual([800, 1200]);
  });

  it('skips a video without a file and an image without a usable rendition', () => {
    const slides = gallerySlides(
      [
        item('VIDEO', 'no-file', { url: '', sources: [] }),
        item('VIDEO', 'film', { alt: 'Our workshop at work', sources: [] }),
        item('GALLERY', 'empty', { sources: [] }),
      ],
      'Amber Sofa',
    );
    expect(slides).toEqual([
      {
        kind: 'video',
        key: 'film',
        url: 'https://media.example/film.bin',
        label: 'Our workshop at work',
      },
    ]);
  });
});
