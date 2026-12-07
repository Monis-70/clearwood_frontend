import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import type { CategoryNode } from '@shared/types/catalog';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { Icon } from '@/components/ui/icon';
import { plural } from '@/lib/format';
import { resolveImage, type MediaInput } from '@/lib/media/resolve';
import type { ImageSlot } from '@/lib/media/sizes';
import { categoryPath } from '@/lib/urls';

/**
 * 03B T4: the compact text card used when a set of categories lacks images — the name in
 * Fraunces, the count its listing shows (BC-12: `listingCount`) when above zero, and an arrow;
 * about 96 px tall.
 */
export function CategoryCard({ category }: { category: CategoryNode }) {
  return (
    <Link
      href={categoryPath(category.slug)}
      prefetch={false}
      data-prefetch=""
      className="group flex h-full min-h-24 items-center justify-between gap-3 rounded-md bg-bg-media px-4 py-3 transition-colors duration-(--d-2) hover:bg-cream"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="font-display text-body-lg leading-tight text-ink">{category.name}</span>
        {category.listingCount > 0 ? (
          <span className="text-small text-ink-soft tabular">
            {plural(category.listingCount, { one: 'product', other: 'products' })}
          </span>
        ) : null}
      </span>
      <Icon
        icon={ArrowRight}
        size={20}
        className="shrink-0 text-ink-soft transition-transform duration-(--d-2) group-hover:translate-x-0.5 motion-reduce:transition-none"
      />
    </Link>
  );
}

/** What a tile needs: a tree node, a landing child, a collection or a CMS block's category. */
export interface TileSubject {
  slug: string;
  name: string;
  iconMedia: MediaInput | null;
  shortDescription?: string | null;
  /** Shown under the name when above zero. */
  count?: number;
  href?: string;
}

/**
 * A 4:5 category tile (§3.1): the category's icon image (cropped to 4:5 when it was uploaded at
 * another ratio, D22), otherwise the typographic tile — the name in Fraunces on oat with a walnut
 * hairline (§8, D10). `hideName` keeps the name for screen readers only (an image tile whose
 * picture already says it, CATEGORY_CIRCLES `showLabels: false`). `slot` names the layout the
 * tile is drawn in, so the browser picks the rendition its real width needs (BC-11).
 */
export function CategoryTile({
  category,
  hideName = false,
  slot = 'tile',
}: {
  category: TileSubject;
  hideName?: boolean;
  slot?: Extract<ImageSlot, 'tile' | 'subTile' | 'gridTile'>;
}) {
  const image = resolveImage(category.iconMedia, {
    frame: 4 / 5,
    slot: 'category-tile',
    alt: '',
    crop: true,
  });
  const href = category.href ?? categoryPath(category.slug);
  const count =
    category.count && category.count > 0 ? (
      <span className="text-small text-ink-soft tabular">
        {plural(category.count, { one: 'product', other: 'products' })}
      </span>
    ) : null;
  if (image) {
    return (
      <Link href={href} prefetch={false} data-prefetch="" className="group flex flex-col gap-3">
        <span className="relative block aspect-[4/5] overflow-hidden rounded-md bg-bg-media">
          <ResponsiveImage
            image={image}
            slot={slot}
            alt=""
            className="absolute inset-0 size-full transition-transform duration-(--d-4) ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </span>
        <span className={hideName ? 'sr-only' : 'flex flex-col gap-1'}>
          <span className="font-display text-h3 text-ink">{category.name}</span>
          {count}
        </span>
      </Link>
    );
  }
  return (
    <Link
      href={href}
      prefetch={false}
      data-prefetch=""
      className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-md bg-bg-media p-5 transition-colors duration-(--d-2) hover:bg-cream"
    >
      <span aria-hidden="true" className="absolute inset-x-5 top-5 h-px bg-walnut/60" />
      <span className="font-display text-h3 text-ink">{category.name}</span>
      {count}
      {category.shortDescription ? (
        <span className="mt-2 line-clamp-3 text-small text-ink-soft">
          {category.shortDescription}
        </span>
      ) : null}
    </Link>
  );
}
