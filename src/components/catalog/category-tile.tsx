import { ArrowRight } from 'lucide-react';
import Link from 'next/link';

import type { CategoryNode } from '@shared/types/catalog';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { Icon } from '@/components/ui/icon';
import { plural } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';
import { categoryPath } from '@/lib/urls';

/**
 * 03B T4: the compact text card used when a set of categories lacks images — the name in
 * Fraunces, the tree's product count when it has one, and an arrow; about 96 px tall.
 */
export function CategoryCard({ category }: { category: CategoryNode }) {
  return (
    <Link
      href={categoryPath(category.slug)}
      prefetch={false}
      className="group flex h-full min-h-24 items-center justify-between gap-3 rounded-md bg-bg-media px-4 py-3 transition-colors duration-(--d-2) hover:bg-cream"
    >
      <span className="flex min-w-0 flex-col gap-1">
        <span className="font-display text-[17px] leading-tight text-ink">{category.name}</span>
        {category.productCountCache > 0 ? (
          <span className="text-small text-ink-soft tabular">
            {plural(category.productCountCache, { one: 'product', other: 'products' })}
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

/**
 * A 4:5 category tile (§3.1): the category's icon image (cropped to 4:5 when it was uploaded at
 * another ratio, D22), otherwise the typographic tile — the name in Fraunces on oat with a walnut
 * hairline (§8, D10).
 */
export function CategoryTile({ category }: { category: CategoryNode }) {
  const image = resolveImage(category.iconMedia, {
    frame: 4 / 5,
    slot: 'category-tile',
    alt: '',
    crop: true,
  });
  if (image) {
    return (
      <Link
        href={categoryPath(category.slug)}
        prefetch={false}
        className="group flex flex-col gap-3"
      >
        <span className="relative block aspect-[4/5] overflow-hidden rounded-sm bg-bg-media">
          <ResponsiveImage
            image={image}
            slot="tile"
            alt=""
            className="absolute inset-0 size-full transition-transform duration-(--d-4) ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        </span>
        <span className="font-display text-h3 text-ink">{category.name}</span>
      </Link>
    );
  }
  return (
    <Link
      href={categoryPath(category.slug)}
      prefetch={false}
      className="group relative flex aspect-[4/5] flex-col justify-end overflow-hidden rounded-sm bg-bg-media p-5 transition-colors duration-(--d-2) hover:bg-cream"
    >
      <span aria-hidden="true" className="absolute inset-x-5 top-5 h-px bg-walnut/60" />
      <span className="font-display text-h3 text-ink">{category.name}</span>
      {category.shortDescription ? (
        <span className="mt-2 line-clamp-3 text-small text-ink-soft">
          {category.shortDescription}
        </span>
      ) : null}
    </Link>
  );
}
