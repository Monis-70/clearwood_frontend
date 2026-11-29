import type { GalleryItemDto } from '@shared/types/media';
import type { ProductImageDto } from '@shared/types/storefront';

import { devWarn } from '@/lib/log';

import type { CmsMediaDto } from './cms-media';

/** Every image shape the API sends: card/public images, gallery items and CMS media. */
export type MediaInput = ProductImageDto | GalleryItemDto | CmsMediaDto;

/** What a payload holds where an image belongs: an image, only an id, or nothing. */
export type MediaReference =
  MediaInput | string | { readonly id?: string; readonly mediaId?: string } | null | undefined;

export interface ImageCandidate {
  url: string;
  width: number;
  height: number;
}

export interface ImageSourceSet {
  format: string;
  /** The MIME type for `<source type>`. */
  type: string;
  /** Ascending by width, one per width. */
  candidates: ImageCandidate[];
}

export interface ResolvedImage {
  alt: string;
  /** Intrinsic size of `src`, for the `<img>` attributes that reserve the frame. */
  width: number;
  height: number;
  /** Always set: the image's dominant colour, else the oat token. */
  placeholderColor: string;
  /** Only when the caller asked for it (the LCP or hero image). */
  lqip: string | null;
  /** The focal point in percent, for `object-position`. */
  focal: { x: number; y: number } | null;
  /** AVIF, then WebP, then the source format; the last set belongs to the `<img>` itself. */
  sources: ImageSourceSet[];
  /** The largest source-format candidate no wider than 1024 px. */
  src: string;
}

export interface ResolveOptions {
  /** Width ÷ height of the frame the image fills (1 for a card); `natural` keeps its own. */
  frame: number | 'natural';
  /** Names the slot in development warnings ("product-card", "hero-desktop"). */
  slot: string;
  /** Used when the media carries no alt text of its own. */
  alt?: string;
  /** Inline the LQIP: only for the page's LCP or hero image. */
  lqip?: boolean;
  /**
   * When no rendition has the frame's ratio, offer the image's own-ratio renditions for the slot
   * to crop (object-fit: cover) instead of hiding the upload (D22).
   */
  crop?: boolean;
}

export const RATIO_TOLERANCE = 0.02;
export const FALLBACK_MAX_WIDTH = 1024;
export const OAT_PLACEHOLDER = 'var(--cw-oat)';

const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
const LQIP_DATA_URI = /^data:image\/(?:png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/]+=*$/;
const FORMAT_ORDER = ['AVIF', 'WEBP'];
const MIME_TYPES: Readonly<Record<string, string>> = {
  AVIF: 'image/avif',
  WEBP: 'image/webp',
  JPEG: 'image/jpeg',
  JPG: 'image/jpeg',
  PNG: 'image/png',
  GIF: 'image/gif',
};

function isMedia(reference: MediaReference): reference is MediaInput {
  return typeof reference === 'object' && reference !== null && 'sources' in reference;
}

function altOf(media: MediaInput): string | null {
  return 'altText' in media ? media.altText : media.alt;
}

function colourOf(media: MediaInput): string {
  const hex = 'dominantColorHex' in media ? media.dominantColorHex : null;
  return hex && HEX_COLOUR.test(hex) ? hex : OAT_PLACEHOLDER;
}

const percent = (basisPoints: number) => Math.min(100, Math.max(0, basisPoints / 100));

/** Focal points are basis points (0–10000) of width and height. */
function focalOf(media: MediaInput): ResolvedImage['focal'] {
  const point = 'focalPoint' in media ? media.focalPoint : null;
  return point ? { x: percent(point.x), y: percent(point.y) } : null;
}

function naturalRatio(media: MediaInput, usable: ImageCandidate[]): number {
  if (media.width && media.height) return media.width / media.height;
  const largest = usable.reduce((best, candidate) =>
    candidate.width > best.width ? candidate : best,
  );
  return largest.width / largest.height;
}

const fits = (candidate: ImageCandidate, ratio: number) =>
  Math.abs(candidate.width / candidate.height - ratio) / ratio <= RATIO_TOLERANCE;

/**
 * The only code that reads media shapes. Offers renditions whose REAL ratio is within ±2% of the
 * frame (so a 4:3 MEDIUM never lands in a square card, where it would be cropped and soft), never
 * the original upload (it can be several MB), and never builds a URL: every URL it returns is a
 * `sources[].url` exactly as the API sent it. Returns null (with one development warning) when
 * there is nothing honest to show; the caller then renders the slot's fallback (DESIGN_LANGUAGE §12).
 */
export function resolveImage(
  reference: MediaReference,
  options: ResolveOptions,
): ResolvedImage | null {
  if (!isMedia(reference)) {
    // An empty slot is normal (D10); only an ID without media is a contract gap worth a warning.
    if (reference !== null && reference !== undefined) {
      devWarn(`${options.slot}: the API sent an id only; showing the fallback.`);
    }
    return null;
  }

  const usable = reference.sources
    .filter((source) => source.url && source.width > 0 && source.height > 0)
    .map((source) => ({
      format: source.format.toUpperCase(),
      candidate: { url: source.url, width: source.width, height: source.height },
    }));
  if (usable.length === 0) {
    devWarn(`${options.slot}: the image has no renditions yet; showing the fallback.`);
    return null;
  }

  const candidates = usable.map((entry) => entry.candidate);
  const ratio = options.frame === 'natural' ? naturalRatio(reference, candidates) : options.frame;
  const atRatio = (target: number) =>
    usable
      .filter((entry) => fits(entry.candidate, target))
      .sort((a, b) => a.candidate.width - b.candidate.width);
  let matching = atRatio(ratio);
  if (matching.length === 0 && options.crop) {
    const own = naturalRatio(reference, candidates);
    matching = atRatio(own);
    if (matching.length > 0) {
      devWarn(
        `${options.slot}: no rendition matches the ${ratio.toFixed(3)} frame; cropping the ${own.toFixed(3)} image to it. Upload the image at the slot's ratio (MEDIA_BRIEF).`,
      );
    }
  }
  if (matching.length === 0) {
    devWarn(
      `${options.slot}: no rendition matches the ${ratio.toFixed(3)} frame; showing the fallback. Upload the image at the slot's ratio (MEDIA_BRIEF).`,
    );
    return null;
  }

  const byFormat = new Map<string, ImageCandidate[]>();
  const seenUrls = new Set<string>();
  for (const { format, candidate } of matching) {
    const list = byFormat.get(format) ?? [];
    if (seenUrls.has(candidate.url) || list.some((item) => item.width === candidate.width))
      continue;
    seenUrls.add(candidate.url);
    list.push(candidate);
    byFormat.set(format, list);
  }
  const sentOrder = [...new Set(usable.map((entry) => entry.format))];
  const sources: ImageSourceSet[] = [...byFormat.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || sentOrder.indexOf(a) - sentOrder.indexOf(b))
    .map(([format, candidates]) => ({
      format,
      type: MIME_TYPES[format] ?? `image/${format.toLowerCase()}`,
      candidates,
    }));

  // Never empty: `matching` has at least one candidate, and each kept one lands in a set.
  const fallbackSet = sources[sources.length - 1].candidates;
  const withinLimit = fallbackSet.filter((candidate) => candidate.width <= FALLBACK_MAX_WIDTH);
  const fallback = withinLimit.length > 0 ? withinLimit[withinLimit.length - 1] : fallbackSet[0];

  const lqip = options.lqip ? reference.lqip : null;
  return {
    alt: altOf(reference)?.trim() || options.alt?.trim() || '',
    width: fallback.width,
    height: fallback.height,
    placeholderColor: colourOf(reference),
    lqip: lqip && LQIP_DATA_URI.test(lqip) ? lqip : null,
    focal: focalOf(reference),
    sources,
    src: fallback.url,
  };
}

/** AVIF first, then WebP, then any source format (in the order the API sent them). */
function rank(format: string): number {
  const index = FORMAT_ORDER.indexOf(format);
  return index === -1 ? FORMAT_ORDER.length : index;
}

/** `srcset` text for one set: each candidate's URL untouched, followed by its width. */
export function srcSetOf(set: ImageSourceSet): string {
  return set.candidates.map((candidate) => `${candidate.url} ${candidate.width}w`).join(', ');
}

/** `object-position` for a resolved focal point; centred when there is none. */
export function objectPositionOf(image: Pick<ResolvedImage, 'focal'>): string {
  return image.focal ? `${image.focal.x}% ${image.focal.y}%` : '50% 50%';
}
