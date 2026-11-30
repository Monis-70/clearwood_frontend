import type { GalleryItemDto } from '@shared/types/media';

import { resolveImage, type ResolvedImage } from './resolve';

/**
 * A product gallery from `GET /catalog/products/{slug}/gallery` (Prompt 06 lead decision 7), in
 * the API's order (images scoped to the chosen variant or colour first, then by the admin's
 * position); VIDEO as a video; THREE_SIXTY as a still; DIMENSION_SHEET kept apart for the
 * Dimensions section. Every URL is one the API sent.
 */
export type Slide =
  | { kind: 'image'; key: string; image: ResolvedImage }
  | { kind: 'video'; key: string; url: string; label: string };

const APART = new Set(['DIMENSION_SHEET']);

export function gallerySlides(items: readonly GalleryItemDto[], productName: string): Slide[] {
  const slides: Slide[] = [];
  for (const item of items) {
    if (APART.has(item.role)) continue;
    const key = item.productMediaId;
    if (item.role === 'VIDEO') {
      if (item.url)
        slides.push({
          kind: 'video',
          key,
          url: item.url,
          label: item.alt ?? `${productName}: video`,
        });
      continue;
    }
    const image = resolveImage(item, {
      frame: 'natural',
      slot: 'pdp-gallery',
      alt: productName,
      lqip: slides.length === 0,
    });
    if (image) slides.push({ kind: 'image', key, image });
  }
  return slides;
}

/** DIMENSION_SHEET images, for the Dimensions section. */
export function dimensionSheets(items: readonly GalleryItemDto[], productName: string) {
  return items
    .filter((item) => item.role === 'DIMENSION_SHEET')
    .map((item) =>
      resolveImage(item, {
        frame: 'natural',
        slot: 'pdp-dimensions',
        alt: `${productName}: dimensions`,
      }),
    )
    .filter((image): image is ResolvedImage => image !== null);
}
