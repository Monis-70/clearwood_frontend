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

/**
 * 14C B4 (outcome 5): the gallery's frames take the piece's own proportions, its first photo's,
 * held between 4:5 (upright) and 3:2 (wide), so an upright piece is never a strip in a landscape
 * frame. A CSS `aspect-ratio` value; 4 / 3 when there is no photo.
 */
export function galleryRatio(slides: readonly Slide[]): string {
  const first = slides.find((slide) => slide.kind === 'image');
  if (first?.kind !== 'image' || !first.image.width || !first.image.height) return '4 / 3';
  const ratio = Math.min(1.5, Math.max(0.8, first.image.width / first.image.height));
  return `${Math.round(ratio * 1000)} / 1000`;
}
