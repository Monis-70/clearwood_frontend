import type { CSSProperties } from 'react';

import { objectPositionOf, srcSetOf, type ResolvedImage } from '@/lib/media/markup';
import { sizesFor, type ImageSlot } from '@/lib/media/sizes';
import { clsx } from 'clsx';

/** A caller's own height or width replaces the natural h-auto / w-full (as tailwind-merge did). */
const OWN_HEIGHT = /(?:^|\s)(?:size|h)-/;
const OWN_WIDTH = /(?:^|\s)(?:size|w)-/;

export interface ArtDirection {
  /** e.g. `(max-width: 767px)`, for Prompt 07's hero (DESKTOP vs MOBILE renditions). */
  media: string;
  image: ResolvedImage;
}

/**
 * B5: a `<picture>` from a resolved image (A8): AVIF and WebP `<source>`s, the source format on
 * the `<img>`, `sizes` from the slot helper, intrinsic size + aspect-ratio (no CLS), the
 * placeholder colour behind it, `object-position` from the focal point. Lazy by default;
 * `priority` (one per page) is eager with `fetchpriority="high"` and never fades.
 */
export function ResponsiveImage({
  image,
  slot,
  priority = false,
  fit = 'cover',
  art = [],
  className,
  alt,
}: {
  image: ResolvedImage;
  slot: ImageSlot;
  priority?: boolean;
  fit?: 'cover' | 'contain';
  art?: ArtDirection[];
  className?: string;
  /** Overrides the media's alt text (an empty string marks a decorative image). */
  alt?: string;
}) {
  const sizes = sizesFor(slot);
  const sourceSets = image.sources.slice(0, -1);
  const own = image.sources[image.sources.length - 1];
  const style: CSSProperties = {
    aspectRatio: `${image.width} / ${image.height}`,
    backgroundColor: image.placeholderColor,
    objectPosition: objectPositionOf(image),
    ...(image.lqip ? { backgroundImage: `url("${image.lqip}")`, backgroundSize: 'cover' } : {}),
  };
  return (
    <picture className="contents">
      {art.flatMap((alternative) =>
        alternative.image.sources.map((set) => (
          <source
            key={`${alternative.media}-${set.format}`}
            media={alternative.media}
            type={set.type}
            srcSet={srcSetOf(set)}
            sizes={sizes}
          />
        )),
      )}
      {sourceSets.map((set) => (
        <source key={set.format} type={set.type} srcSet={srcSetOf(set)} sizes={sizes} />
      ))}
      <img
        src={image.src}
        srcSet={own ? srcSetOf(own) : undefined}
        sizes={sizes}
        width={image.width}
        height={image.height}
        alt={alt ?? image.alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : undefined}
        data-fade={priority ? undefined : ''}
        // PRE_PAINT_SCRIPT (src/lib/preferences.ts) adds data-loaded before hydration on purpose.
        suppressHydrationWarning={!priority}
        // clsx, not tailwind-merge: this also renders in client islands (the PDP gallery), where
        // the merge library would cost 8.6 KB gzip; the class attribute comes out the same.
        className={clsx(
          'block',
          !OWN_HEIGHT.test(className ?? '') && 'h-auto',
          !OWN_WIDTH.test(className ?? '') && 'w-full',
          fit === 'cover' ? 'object-cover' : 'object-contain',
          className,
        )}
        style={style}
      />
    </picture>
  );
}
