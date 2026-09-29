import Link from 'next/link';

import type { CategoryNode } from '@shared/types/catalog';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { resolveImage } from '@/lib/media/resolve';
import { categoryPath } from '@/lib/urls';

/**
 * A 4:5 category tile (§3.1): the category's icon image when the admin set one at that ratio,
 * otherwise the typographic tile — the name in Fraunces on oat with a walnut hairline (§8, D10).
 */
export function CategoryTile({ category }: { category: CategoryNode }) {
  const image = resolveImage(category.iconMedia, { frame: 4 / 5, slot: 'category-tile', alt: '' });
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
