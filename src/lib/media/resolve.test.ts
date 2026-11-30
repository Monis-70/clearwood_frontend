import { readFileSync } from 'node:fs';
import path from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { cardImage, cmsMedia, galleryItem, source } from '@/tests/fixtures/media';

import {
  OAT_PLACEHOLDER,
  objectPositionOf,
  resolveImage,
  srcSetOf,
  type MediaInput,
  type ResolvedImage,
} from './resolve';

const warn = () => vi.spyOn(console, 'warn').mockImplementation(() => undefined);
const urlsOf = (image: ResolvedImage) => [
  image.src,
  ...image.sources.flatMap((set) => set.candidates.map((candidate) => candidate.url)),
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveImage: frames', () => {
  it('offers only the SQUARE rendition to a 1:1 card, never the 4:3 MEDIUM or the original', () => {
    const media = cardImage();
    const image = resolveImage(media, { frame: 1, slot: 'card-square' });
    expect(image).not.toBeNull();
    expect(image?.sources.map((set) => set.format)).toEqual(['WEBP', 'JPEG']);
    expect(image?.sources.map((set) => set.type)).toEqual(['image/webp', 'image/jpeg']);
    expect(image?.sources.flatMap((set) => set.candidates.map((c) => [c.width, c.height]))).toEqual(
      [
        [800, 800],
        [800, 800],
      ],
    );
    expect(image).toMatchObject({
      width: 800,
      height: 800,
      alt: 'Fixture table, front view',
      placeholderColor: '#F8F8F8',
      lqip: null,
      focal: null,
    });
    expect(image?.src).toBe(media.sources[4]?.url);
    expect(urlsOf(image as ResolvedImage)).not.toContain(media.url);
  });

  it('offers the 4:3 renditions to a 4:3 frame, largest source-format ≤ 1024 as src', () => {
    const media = cardImage();
    const image = resolveImage(media, { frame: 4 / 3, slot: 'card-4-3' }) as ResolvedImage;
    expect(image.sources.map((set) => set.candidates.map((c) => c.width))).toEqual([
      [320, 640],
      [320, 640],
    ]);
    expect(image.src).toBe(media.sources[2]?.url);
    expect([image.width, image.height]).toEqual([640, 480]);
  });

  it('checks the real ratio: a SQUARE that is not square is not offered to a 1:1 frame', () => {
    const spy = warn();
    const media = cardImage({
      sources: [source('MEDIUM', 'JPEG', 640, 480), source('SQUARE', 'JPEG', 640, 480)],
    });
    expect(resolveImage(media, { frame: 1, slot: 'card-small-original' })).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toContain('no rendition matches the 1.000 frame');
  });

  it('with crop, offers the image’s own-ratio renditions when none has the frame’s ratio', () => {
    const spy = warn();
    const media = cardImage();
    const image = resolveImage(media, { frame: 4 / 5, slot: 'tile', crop: true }) as ResolvedImage;
    expect(image.sources.map((set) => set.candidates.map((c) => [c.width, c.height]))).toEqual([
      [
        [320, 240],
        [640, 480],
      ],
      [
        [320, 240],
        [640, 480],
      ],
    ]);
    expect(image.src).toBe(media.sources[2]?.url);
    expect(urlsOf(image)).not.toContain(media.url);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toContain('cropping the 1.333 image');
  });

  it('with crop, still returns null when no rendition has the image’s own ratio either', () => {
    const spy = warn();
    const media = cardImage({ sources: [source('SQUARE', 'WEBP', 800, 800)] });
    expect(resolveImage(media, { frame: 4 / 5, slot: 'tile-square-only', crop: true })).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toContain('no rendition matches the 0.800 frame');
  });

  it('keeps the image’s own ratio for natural frames, grouping AVIF, WebP, then JPEG', () => {
    const media = cmsMedia();
    const image = resolveImage(media, { frame: 'natural', slot: 'hero' }) as ResolvedImage;
    expect(image.sources.map((set) => [set.format, set.candidates.map((c) => c.width)])).toEqual([
      ['AVIF', [1024]],
      ['WEBP', [1024, 1920]],
      ['JPEG', [1024, 1920]],
    ]);
    expect(image.src).toBe(media.sources[2]?.url);
    expect(image).toMatchObject({
      alt: 'A walnut bed in a sunlit room',
      placeholderColor: '#8A6A4F',
      focal: null,
    });
  });

  it('derives a natural ratio from the largest rendition when the original size is unknown', () => {
    const base = cmsMedia();
    const media = cmsMedia({
      width: null,
      height: null,
      sources: [base.sources[2], base.sources[0], base.sources[5]].filter(
        (entry): entry is NonNullable<typeof entry> => entry !== undefined,
      ),
    });
    const image = resolveImage(media, { frame: 'natural', slot: 'hero-no-size' }) as ResolvedImage;
    expect(image.sources.flatMap((set) => set.candidates.map((c) => c.width))).toEqual([
      1024, 1920,
    ]);
  });

  it('falls back to the smallest source-format candidate when all are wider than 1024', () => {
    const media = galleryItem({
      sources: [
        {
          label: 'XLARGE',
          format: 'JPEG',
          url: 'http://127.0.0.1:7999/m/x.jpg',
          width: 1600,
          height: 1600,
        },
        {
          label: 'ORIGINAL',
          format: 'JPEG',
          url: 'http://127.0.0.1:7999/m/o.jpg',
          width: 2000,
          height: 2000,
        },
      ],
    });
    const image = resolveImage(media, { frame: 1, slot: 'gallery-large-only', alt: 'x' });
    expect(image?.src).toBe('http://127.0.0.1:7999/m/x.jpg');
  });
});

describe('resolveImage: sources', () => {
  it('reads gallery items: alt from the caller, focal in percent, oat placeholder', () => {
    const image = resolveImage(galleryItem(), {
      frame: 1,
      slot: 'gallery',
      alt: 'Fixture bed, detail',
    }) as ResolvedImage;
    expect(image.alt).toBe('Fixture bed, detail');
    expect(image.focal).toEqual({ x: 25, y: 75 });
    expect(image.placeholderColor).toBe(OAT_PLACEHOLDER);
    expect(image.sources.map((set) => [set.format, set.candidates.map((c) => c.width)])).toEqual([
      ['WEBP', [640]],
      ['JPEG', [1024, 1600]],
    ]);
    expect(image.src).toContain('large.jpg');
  });

  it('uses an empty alt when nobody supplies one, and trims blanks', () => {
    expect(resolveImage(galleryItem(), { frame: 1, slot: 'g1' })?.alt).toBe('');
    expect(
      resolveImage(cardImage({ alt: '   ' }), { frame: 1, slot: 'g2', alt: ' Fallback ' })?.alt,
    ).toBe('Fallback');
    expect(resolveImage(cmsMedia({ altText: null }), { frame: 'natural', slot: 'g3' })?.alt).toBe(
      '',
    );
  });

  it('clamps focal points to the frame', () => {
    const image = resolveImage(galleryItem({ focalPoint: { x: 12000, y: -40 } }), {
      frame: 1,
      slot: 'focal',
    });
    expect(image?.focal).toEqual({ x: 100, y: 0 });
  });

  it('dedupes by URL and by width within a format, and orders unknown formats last', () => {
    const square = source('SQUARE', 'JPEG', 800, 800);
    const media = cardImage({
      sources: [
        square,
        { ...square },
        { ...square, url: 'http://127.0.0.1:7999/m/other-800.jpg' },
        source('SQUARE', 'HEIC', 800, 800),
        source('SQUARE', 'png', 400, 400),
      ],
    });
    const image = resolveImage(media, { frame: 1, slot: 'dedupe' }) as ResolvedImage;
    // Unknown formats keep the order the API sent them in, after AVIF and WebP.
    expect(image.sources.map((set) => [set.format, set.type, set.candidates.length])).toEqual([
      ['JPEG', 'image/jpeg', 1],
      ['HEIC', 'image/heic', 1],
      ['PNG', 'image/png', 1],
    ]);
  });

  it('ignores renditions without a URL or a size', () => {
    const spy = warn();
    const media = cardImage({
      sources: [
        { ...source('SQUARE', 'JPEG', 800, 800), url: '' },
        source('SQUARE', 'JPEG', 0, 800),
        source('SQUARE', 'JPEG', 800, 0),
      ],
    });
    expect(resolveImage(media, { frame: 1, slot: 'no-renditions' })).toBeNull();
    expect(spy.mock.calls[0]?.[0]).toContain('no-renditions: the image has no renditions yet');
  });
});

describe('resolveImage: placeholders', () => {
  it('inlines a valid LQIP only when asked', () => {
    const media = cardImage();
    expect(resolveImage(media, { frame: 1, slot: 'lqip-1', lqip: true })?.lqip).toBe(media.lqip);
    expect(resolveImage(media, { frame: 1, slot: 'lqip-2' })?.lqip).toBeNull();
    expect(
      resolveImage(cardImage({ lqip: 'https://elsewhere.test/x.png' }), {
        frame: 1,
        slot: 'lqip-3',
        lqip: true,
      })?.lqip,
    ).toBeNull();
    expect(
      resolveImage(cardImage({ lqip: null }), { frame: 1, slot: 'lqip-4', lqip: true })?.lqip,
    ).toBeNull();
  });

  it('uses the oat token when the dominant colour is missing or not a colour', () => {
    expect(
      resolveImage(cardImage({ dominantColorHex: null }), { frame: 1, slot: 'c1' })
        ?.placeholderColor,
    ).toBe(OAT_PLACEHOLDER);
    expect(
      resolveImage(cardImage({ dominantColorHex: 'red;background:url(x)' }), {
        frame: 1,
        slot: 'c2',
      })?.placeholderColor,
    ).toBe(OAT_PLACEHOLDER);
  });
});

describe('resolveImage: references without an image', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('returns null for %s without a warning (an empty slot is normal)', (label, reference) => {
    const spy = warn();
    expect(resolveImage(reference, { frame: 1, slot: `empty-${label}` })).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    ['an id string', 'media-123'],
    ['an id object', { id: 'media-123' }],
    ['a mediaId object', { mediaId: 'media-123' }],
  ])('returns null for %s and warns once', (label, reference) => {
    const spy = warn();
    const slot = `ref-${label}`;
    expect(resolveImage(reference, { frame: 1, slot })).toBeNull();
    expect(resolveImage(reference, { frame: 1, slot })).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy.mock.calls[0]?.[0]).toContain(`${slot}: the API sent an id only`);
  });
});

describe('URL integrity', () => {
  const cases: Array<[string, MediaInput, number | 'natural']> = [
    ['card 1:1', cardImage(), 1],
    ['card 4:3', cardImage(), 4 / 3],
    ['gallery 1:1', galleryItem(), 1],
    ['cms natural', cmsMedia(), 'natural'],
    ['cms 1:1', cmsMedia(), 1],
  ];

  it.each(cases)(
    '%s: every URL is a source URL exactly as sent, never the original',
    (_label, media, frame) => {
      const image = resolveImage(media, { frame, slot: 'integrity' }) as ResolvedImage;
      const allowed = new Set(media.sources.map((entry) => entry.url));
      for (const url of urlsOf(image)) {
        expect(allowed.has(url)).toBe(true);
        expect(url).not.toBe(media.url);
      }
    },
  );

  it('the resolver source never builds a URL by concatenation or reads a storage path', () => {
    const code = ['resolve.ts', 'markup.ts', 'gallery.ts']
      .map((file) => readFileSync(path.join(import.meta.dirname, file), 'utf8'))
      .join('\n');
    const interpolatedUrls = code.match(/\$\{[^}]*\burl\b[^}]*\}[^`]*/g) ?? [];
    expect(interpolatedUrls).toEqual(['${candidate.url} ${candidate.width}w']);
    expect(code).not.toMatch(/\.path\b/);
    expect(code).not.toMatch(/\burl\s*\+|\+\s*[\w.]*\burl\b/i);
  });
});

describe('helpers', () => {
  it('writes srcset text and object-position', () => {
    const image = resolveImage(cmsMedia(), { frame: 'natural', slot: 'helpers' }) as ResolvedImage;
    const jpeg = image.sources[2];
    expect(jpeg && srcSetOf(jpeg)).toBe(
      `${jpeg?.candidates[0]?.url} 1024w, ${jpeg?.candidates[1]?.url} 1920w`,
    );
    expect(objectPositionOf({ focal: { x: 25, y: 75 } })).toBe('25% 75%');
    expect(objectPositionOf({ focal: null })).toBe('50% 50%');
  });
});
