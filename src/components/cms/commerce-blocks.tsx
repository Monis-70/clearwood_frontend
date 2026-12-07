import Link from 'next/link';

import { CategoryTile } from '@/components/catalog/category-tile';
import { ProductGridLayout } from '@/components/layout/grid';
import { Rail } from '@/components/layout/rail';
import { Section } from '@/components/layout/section';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { CARD_ROWS, ProductCard } from '@/components/product/product-card';
import { ProductRail } from '@/components/product/product-rail';
import { buttonClasses } from '@/components/ui/button';
import type { BlockOf } from '@/lib/cms/blocks';
import { deadlineText } from '@/lib/cms/countdown';
import { renderClock } from '@/lib/data/clock';
import { resolveImage } from '@/lib/media/resolve';
import { categoryPath, collectionPath } from '@/lib/urls';

import type { BlockContext } from './context';
import { CountdownLive } from './countdown-live';

function ViewAll({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      data-prefetch=""
      className={buttonClasses({ variant: 'tertiary' })}
    >
      View all<span className="sr-only"> {label}</span>
    </Link>
  );
}

/**
 * CATEGORY_CIRCLES, drawn as the home's "Shop by category" (DESIGN_LANGUAGE §6.4, D22): 4:5 tiles
 * in a rail as soon as one category has an image (the others keep their typographic tile), else
 * compact text cards. `showLabels: false` hides the names under images, never the accessible name.
 */
export function CategoryCircles({
  block,
  ctx,
}: {
  block: BlockOf<'CATEGORY_CIRCLES'>;
  ctx: BlockContext;
}) {
  const someImage = block.categories.some((category) => category.icon !== null);
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      width="wide"
      block={block.type}
    >
      {someImage ? (
        <Rail label={block.title ?? 'Categories'}>
          {block.categories.map((category) => (
            <li
              key={category.id}
              className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-3*var(--cw-grid-gap))/4.5)]"
            >
              <CategoryTile
                category={{ slug: category.slug, name: category.name, iconMedia: category.icon }}
                hideName={!block.showLabels && category.icon !== null}
              />
            </li>
          ))}
        </Rail>
      ) : (
        <ul className="grid grid-cols-2 gap-(--cw-grid-gap) md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {block.categories.map((category) => (
            <li key={category.id}>
              <Link
                href={categoryPath(category.slug)}
                prefetch={false}
                data-prefetch=""
                className="flex h-full min-h-20 items-center rounded-md bg-bg-media px-4 py-3 font-display text-body-lg leading-tight text-ink transition-colors duration-(--d-2) hover:bg-cream"
              >
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** FEATURED_COLLECTION: the collection's banner when it has one, its description, a row of cards. */
export function FeaturedCollection({
  block,
  ctx,
}: {
  block: BlockOf<'FEATURED_COLLECTION'>;
  ctx: BlockContext;
}) {
  const collection = block.collection;
  if (!collection) return null;
  const banner = resolveImage(collection.banner, {
    frame: 21 / 9,
    slot: 'collection-banner',
    crop: true,
    alt: '',
  });
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? collection.name}
      lead={collection.description ?? undefined}
      width="wide"
      action={
        block.showViewAll ? (
          <ViewAll href={collectionPath(collection.slug)} label={collection.name} />
        ) : null
      }
      block={block.type}
    >
      {banner ? (
        <div className="relative mb-(--cw-heading-gap) aspect-[21/9] overflow-hidden rounded-md bg-oat">
          <ResponsiveImage
            image={banner}
            slot="footerPanel"
            alt=""
            className="absolute inset-0 size-full"
          />
        </div>
      ) : null}
      <ProductRail
        label={collection.name}
        cards={block.products}
        showSavings={ctx.showSavings}
        monogram={ctx.monogram}
      />
    </Section>
  );
}

/** The `columns` setting applies from 1280 (§2.2 keeps 2 and 3 columns below). */
const COLUMNS: Readonly<Record<number, string>> = {
  2: '@min-[74rem]:grid-cols-2',
  3: '@min-[74rem]:grid-cols-3',
  4: '@min-[74rem]:grid-cols-4',
  5: '@min-[74rem]:grid-cols-5',
  6: '@min-[74rem]:grid-cols-6',
};

export function ProductGrid({ block, ctx }: { block: BlockOf<'PRODUCT_GRID'>; ctx: BlockContext }) {
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      lead={block.subtitle ?? undefined}
      width="wide"
      block={block.type}
    >
      <ProductGridLayout className={COLUMNS[block.columns]}>
        {block.products.map((card) => (
          <li key={card.slug} className={CARD_ROWS}>
            <ProductCard card={card} showSavings={ctx.showSavings} monogram={ctx.monogram} />
          </li>
        ))}
      </ProductGridLayout>
    </Section>
  );
}

export function ProductCarousel({
  block,
  ctx,
}: {
  block: BlockOf<'PRODUCT_CAROUSEL'>;
  ctx: BlockContext;
}) {
  const source = block.collectionId
    ? ctx.collectionSlugs.get(block.collectionId)
    : block.categoryId
      ? ctx.categorySlugs.get(block.categoryId)
      : undefined;
  const href = source ? (block.collectionId ? collectionPath(source) : categoryPath(source)) : null;
  const label = block.title ?? 'Products';
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      lead={block.subtitle ?? undefined}
      width="wide"
      action={block.showViewAll && href ? <ViewAll href={href} label={label} /> : null}
      block={block.type}
    >
      <ProductRail
        label={label}
        cards={block.products}
        showSavings={ctx.showSavings}
        monogram={ctx.monogram}
      />
    </Section>
  );
}

/**
 * COUNTDOWN_DEAL (lead decision 3): the deadline is the block's `endsAt`; a deal already over when
 * the page renders is left out; the live timer counts against the API's clock.
 */
export async function CountdownDeal({
  block,
  ctx,
}: {
  block: BlockOf<'COUNTDOWN_DEAL'>;
  ctx: BlockContext;
}) {
  const now = await renderClock();
  if (block.endsAt === null || block.endsAt <= now) return null;
  const title = block.headline ?? block.collection?.name ?? undefined;
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={title}
      lead={block.subheadline ?? undefined}
      width="wide"
      action={
        block.collection ? (
          <ViewAll href={collectionPath(block.collection.slug)} label={block.collection.name} />
        ) : null
      }
      block={block.type}
    >
      <div className="mb-6">
        <CountdownLive endsAt={block.endsAt} deadline={deadlineText(block.endsAt)} />
      </div>
      <ProductRail
        label={title ?? 'Deal'}
        cards={block.products}
        showSavings={ctx.showSavings}
        monogram={ctx.monogram}
      />
    </Section>
  );
}
