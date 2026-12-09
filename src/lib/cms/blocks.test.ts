import { afterEach, describe, expect, it, vi } from 'vitest';

import { BLOCK_TYPES } from '@shared/enums';

import { cmsMedia } from '@/tests/fixtures/media';
import { productCard } from '@/tests/fixtures/product';

import {
  embeddableVideo,
  parseBlock,
  parseBlocks,
  pickStores,
  pickTestimonials,
  renders,
  type BlockOf,
} from './blocks';

const block = (type: string, config: object = {}, data: object = {}, extra: object = {}) => ({
  id: `b-${type}`,
  type,
  position: 0,
  anchorId: null,
  cssClass: null,
  config,
  data,
  ...extra,
});

const testimonial = (id: string, isFeatured: boolean) => ({
  id,
  authorName: `Author ${id}`,
  authorLocation: null,
  authorRole: null,
  quote: `Quote ${id}`,
  ratingBp: 50_000,
  isFeatured,
  avatar: null,
});

const store = (id: string) => ({
  id,
  name: `Store ${id}`,
  slug: `store-${id}`,
  addressLine1: 'Street 1',
  addressLine2: null,
  city: 'Bengaluru',
  state: 'Karnataka',
  pincode: '560001',
  phone: null,
  mapsUrl: null,
  isFlagship: false,
  position: 0,
  openingHoursJson: null,
  images: [],
});

afterEach(() => vi.restoreAllMocks());

describe('parseBlocks', () => {
  it('skips an unknown type, logging it once on the server, and keeps the order of the rest', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const blocks = parseBlocks([
      block('SPACER'),
      block('HOLOGRAM_WALL'),
      block('HOLOGRAM_WALL'),
      { type: 'RICH_TEXT' },
      block('CUSTOM_HTML', { html: '<p>Hi</p>' }),
    ]);
    expect(blocks.map((entry) => entry.type)).toEqual(['SPACER', 'CUSTOM_HTML']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('HOLOGRAM_WALL');
  });

  it('keeps a valid anchor id and drops anything else', () => {
    expect(parseBlock(block('SPACER', {}, {}, { anchorId: 'visit-us' }))?.anchorId).toBe(
      'visit-us',
    );
    expect(parseBlock(block('SPACER', {}, {}, { anchorId: 'a b"><x' }))?.anchorId).toBeNull();
  });

  it('renders nothing for any type whose data is empty, a spacer aside', () => {
    for (const type of BLOCK_TYPES) {
      const parsedBlock = parseBlock(block(type));
      expect(parsedBlock, type).not.toBeNull();
      expect(renders(parsedBlock!), type).toBe(type === 'SPACER');
    }
  });
});

describe('block readers', () => {
  it('merges the hero: its own slides first, then the HOME_HERO banners; CTAs need a safe link', () => {
    const hero = parseBlock(
      block(
        'HERO_SLIDER',
        { autoplayMs: 99_000, showDots: false },
        {
          slides: [
            { headline: 'One', ctaLabel: 'Shop', ctaUrl: '/sofas', media: cmsMedia() },
            { headline: 'Two', ctaLabel: 'Bad', ctaUrl: 'javascript:alert(1)', media: null },
            { headline: '', media: null },
          ],
          banners: [
            {
              id: 'banner-1',
              placement: 'HOME_HERO',
              media: null,
              mobileMedia: null,
              altText: null,
              headline: 'Campaign',
              subheadline: null,
              ctaLabel: 'Call',
              ctaUrl: 'tel:+919800000000',
              ctaStyle: 'SECONDARY',
              backgroundHex: null,
              textHex: '#ffffff',
            },
          ],
        },
      ),
    ) as BlockOf<'HERO_SLIDER'>;
    expect(hero.slides.map((slide) => slide.headline)).toEqual(['One', 'Two', 'Campaign']);
    expect(hero.slides[0]?.cta).toEqual({ label: 'Shop', href: '/sofas', variant: 'primary' });
    expect(hero.slides[1]?.cta).toBeNull();
    expect(hero.slides[2]?.cta).toMatchObject({ href: 'tel:+919800000000', variant: 'secondary' });
    expect(hero.autoplayMs).toBe(30_000);
    expect(hero.showDots).toBe(false);
  });

  it('points "View all" at the source only when the products were not hand-picked', () => {
    const carousel = (config: object) =>
      parseBlock(
        block('PRODUCT_CAROUSEL', config, { products: [productCard()] }),
      ) as BlockOf<'PRODUCT_CAROUSEL'>;
    expect(carousel({ productIds: ['p1'], collectionId: 'c1' })).toMatchObject({
      collectionId: null,
      categoryId: null,
    });
    expect(carousel({ collectionId: 'c1', categoryId: 'k1' })).toMatchObject({
      collectionId: 'c1',
      categoryId: null,
    });
    expect(carousel({ categoryId: 'k1' })).toMatchObject({ categoryId: 'k1' });
  });

  it('needs a parseable deadline and products for a countdown', () => {
    const deal = (endsAt: string) =>
      parseBlock(block('COUNTDOWN_DEAL', { endsAt }, { products: [productCard()] }))!;
    expect(renders(deal('2035-12-30T00:00:00.000Z'))).toBe(true);
    expect((deal('2035-12-30T00:00:00.000Z') as BlockOf<'COUNTDOWN_DEAL'>).endsAt).toBe(
      Date.UTC(2035, 11, 30),
    );
    expect(renders(deal('next sunday'))).toBe(false);
  });

  it('never renders a newsletter signup, whatever it holds', () => {
    expect(renders(parseBlock(block('NEWSLETTER_SIGNUP', { headline: 'Join' }))!)).toBe(false);
  });
});

describe('BC-20: the block’s own selection, applied again over what the API sent', () => {
  const rows = [testimonial('t1', true), testimonial('t2', false), testimonial('t3', true)];

  it('keeps hand-picked testimonials in the chosen order, else the featured ones, up to the limit', () => {
    expect(pickTestimonials({ testimonialIds: ['t3', 't2'] }, rows).map((t) => t.id)).toEqual([
      't3',
      't2',
    ]);
    expect(pickTestimonials({}, rows).map((t) => t.id)).toEqual(['t1', 't3']);
    expect(pickTestimonials({ featuredOnly: false, limit: 2 }, rows).map((t) => t.id)).toEqual([
      't1',
      't2',
    ]);
  });

  it('shows the chosen stores in the chosen order, else every store sent', () => {
    const stores = [store('s1'), store('s2'), store('s3')];
    expect(pickStores({ storeIds: ['s3', 's1'] }, stores).map((s) => s.id)).toEqual(['s3', 's1']);
    expect(pickStores({}, stores)).toHaveLength(3);
  });
});

describe('embeddableVideo', () => {
  it('accepts https addresses on the iframe allow-list only', () => {
    expect(embeddableVideo('https://www.youtube-nocookie.com/embed/abc')).toBe(
      'https://www.youtube-nocookie.com/embed/abc',
    );
    expect(embeddableVideo('https://player.vimeo.com/video/1')).not.toBeNull();
    for (const url of [
      'http://www.youtube.com/embed/abc',
      'https://www.youtube.com.evil.example/embed/abc',
      'https://evil.example/?u=https://www.youtube.com',
      'javascript:alert(1)',
      '/media/film.mp4',
      '',
    ]) {
      expect(embeddableVideo(url), url).toBeNull();
    }
  });
});

describe('the espresso band (14C)', () => {
  it('reads `band-dark` among the admin’s CSS classes, and nothing else from them', () => {
    const tone = (cssClass: unknown) =>
      parseBlock(block('RICH_TEXT', {}, { html: '<p>Words</p>' }, { cssClass }))?.tone;
    expect(tone('story band-dark')).toBe('dark');
    expect(tone('band-dark')).toBe('dark');
    expect(tone('band-darker')).toBeNull();
    expect(tone('story')).toBeNull();
    expect(tone(null)).toBeNull();
  });
});
