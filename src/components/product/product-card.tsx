import Link from 'next/link';

import type { ProductBadgeDto, ProductCardDto, ProductSwatchDto } from '@shared/types/storefront';

import { ProductGridLayout } from '@/components/layout/grid';
import { Rail } from '@/components/layout/rail';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { normaliseHex } from '@/lib/color';
import { plural } from '@/lib/format';
import { resolveImage, srcSetOf, type ResolvedImage } from '@/lib/media/resolve';
import { sizesFor } from '@/lib/media/sizes';
import { PRODUCT_PAGES_LIVE, productPath } from '@/lib/urls';

/** 1 × 1 transparent GIF: what a touch device "loads" instead of the hover image. */
const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const MAX_SWATCHES = 4;
/** The six rows every card occupies in its grid or rail row (CSS subgrid aligns them). */
export const CARD_ROWS = 'row-span-6 grid grid-rows-subgrid gap-y-0';

/**
 * §5.7 hover image with zero JavaScript: every `<source>` carries the fine-pointer media query and
 * the `<img>` fallback is a transparent pixel, so touch devices never download it.
 */
function HoverImage({ image }: { image: ResolvedImage }) {
  const sizes = sizesFor('card');
  return (
    <picture className="contents">
      {image.sources.map((set) => (
        <source
          key={set.format}
          media={FINE_POINTER}
          type={set.type}
          srcSet={srcSetOf(set)}
          sizes={sizes}
        />
      ))}
      <img
        src={TRANSPARENT_PIXEL}
        alt=""
        aria-hidden="true"
        width={image.width}
        height={image.height}
        loading="lazy"
        decoding="async"
        className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-(--d-3) ease-out group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
      />
    </picture>
  );
}

export interface Status {
  kind: 'out-of-stock' | 'low-stock' | 'made-to-order' | 'pre-order';
  text: string;
}

/** One status line, one message, by priority (03B T3). */
export function statusOf(card: ProductCardDto): Status | null {
  if (card.stockStatus === 'OUT_OF_STOCK') return { kind: 'out-of-stock', text: 'Out of stock' };
  if (card.stockStatus === 'LOW_STOCK') return { kind: 'low-stock', text: 'Only a few left' };
  if (card.isMadeToOrder || card.stockStatus === 'MADE_TO_ORDER') {
    const text = card.leadTimeDays
      ? `Made to order · ships in ~${plural(card.leadTimeDays, { one: 'day', other: 'days' })}`
      : 'Made to order';
    return { kind: 'made-to-order', text };
  }
  if (card.stockStatus === 'PREORDER') return { kind: 'pre-order', text: 'Available to pre-order' };
  return null;
}

/** At most one badge: the first the API lists that does not repeat the price or status row. */
export function cardBadge(card: ProductCardDto, status: Status | null): ProductBadgeDto | null {
  const discounted =
    card.compareAtPricePaise !== null && card.compareAtPricePaise > card.pricePaise;
  return (
    card.badges.find(
      (badge) =>
        !(badge.code === 'SALE' && discounted) &&
        !(badge.code === 'MADE_TO_ORDER' && status?.kind === 'made-to-order'),
    ) ?? null
  );
}

/** A dot: the swatch image, else its colour, else a neutral dot named by its label. Never text. */
function Swatch({ swatch }: { swatch: ProductSwatchDto }) {
  const label = `${swatch.label}${swatch.isInStock ? '' : ' (out of stock)'}`;
  const image = swatch.swatchImage
    ? resolveImage(swatch.swatchImage, { frame: 1, slot: 'card-swatch' })
    : null;
  const hex = normaliseHex(swatch.colorHex);
  const faded = swatch.isInStock ? '' : 'opacity-40';
  if (image) {
    return (
      <li
        title={label}
        className={`size-5 shrink-0 overflow-hidden rounded-pill ring-1 ring-line ${faded}`}
      >
        <ResponsiveImage image={image} slot="swatch" alt={label} className="size-5" />
      </li>
    );
  }
  return (
    <li
      title={label}
      className={`size-5 shrink-0 rounded-pill ring-1 ring-line ${hex ? '' : 'bg-sand'} ${faded}`}
      style={hex ? { backgroundColor: hex } : undefined}
    >
      <span className="sr-only">{label}</span>
    </li>
  );
}

/**
 * Card v2 (03B T3, §5.7, D1): six rows in a fixed order — image (1:1, 14 px radius), eyebrow,
 * name (two lines reserved), price (one line), status (one line), swatches (one 20 px row) —
 * shared across a grid or rail row through subgrid. Density follows the card's own width:
 * under 168 px no eyebrow or swatches, under 240 px no compare-at. One link, named by the
 * product name. No ratings (the count is 0) and no wishlist heart until Prompt 09.
 */
export function ProductCard({
  card,
  showSavings,
  priority = false,
  monogram,
}: {
  card: ProductCardDto;
  showSavings: boolean;
  /** The first card of the page only (§5.7). */
  priority?: boolean;
  /** The wordmark's initial, shown on the panel when the product has no image (§8). */
  monogram?: string | null;
}) {
  // The slug, not the id: it is already in the href, so it costs next to nothing in gzip.
  const nameId = `card-${card.slug}-name`;
  const image = resolveImage(card.image, { frame: 1, slot: 'product-card', alt: card.name });
  const hover = image
    ? resolveImage(card.hoverImage, { frame: 1, slot: 'product-card-hover' })
    : null;
  const status = statusOf(card);
  const badge = cardBadge(card, status);
  const swatches = card.swatches.slice(0, MAX_SWATCHES);
  const more = card.swatches.length - swatches.length;

  return (
    <article data-product-card className={`group/card relative ${CARD_ROWS}`}>
      <Link
        href={productPath(card.slug)}
        prefetch={false}
        aria-labelledby={nameId}
        data-prefetch={PRODUCT_PAGES_LIVE ? '' : undefined}
        className="group row-span-5 grid grid-rows-subgrid gap-y-0 rounded-md outline-offset-4"
      >
        <div className="relative aspect-square overflow-hidden rounded-md bg-bg-media transition-colors duration-(--d-2) group-hover:bg-cream">
          {image && hover ? (
            // Touch (B1): a two-slide scroll-snap track; mouse: the zero-JavaScript crossfade.
            <>
              <div data-track="" className="absolute inset-0">
                <ResponsiveImage
                  image={image}
                  slot="card"
                  priority={priority}
                  className="absolute inset-0 size-full"
                />
                <HoverImage image={hover} />
              </div>
              <span aria-hidden="true" className="cw-dots">
                <i />
                <i />
              </span>
            </>
          ) : image ? (
            <ResponsiveImage
              image={image}
              slot="card"
              priority={priority}
              className="absolute inset-0 size-full transition-transform duration-(--d-4) ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center font-display text-[64px] text-ink/12"
            >
              {monogram ?? ''}
            </span>
          )}
          {badge ? (
            <span data-badge className="absolute top-3 left-3">
              <Badge label={badge.label} color={badge.color} />
            </span>
          ) : null}
        </div>
        <div className="@container min-w-0 pt-3">
          {card.primaryCategoryName ? (
            <p className="truncate eyebrow @max-[10.5rem]:hidden">{card.primaryCategoryName}</p>
          ) : null}
        </div>
        <div className="min-w-0 pt-1">
          <h3
            id={nameId}
            className="line-clamp-2 min-h-[2lh] text-body font-medium text-ink decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--d-2) group-hover:underline group-hover:decoration-current"
          >
            {card.name}
          </h3>
        </div>
        <div data-card-price className="@container min-w-0 pt-1">
          <Price
            pricePaise={card.pricePaise}
            compareAtPricePaise={card.compareAtPricePaise}
            savingsPercentBp={card.savingsPercentBp}
            showSavings={showSavings}
            className="flex-nowrap overflow-hidden whitespace-nowrap"
            compareClassName="@max-[15rem]:hidden"
          />
        </div>
        <div className="min-w-0">
          {status ? <p className="truncate text-small text-ink-soft">{status.text}</p> : null}
        </div>
      </Link>
      <div className="@container min-w-0 pt-2">
        {swatches.length > 0 ? (
          <ul
            aria-label="Colours"
            className="flex h-5 items-center gap-2 overflow-hidden @max-[10.5rem]:hidden"
          >
            {swatches.map((swatch) => (
              <Swatch key={swatch.attributeValueId} swatch={swatch} />
            ))}
            {more > 0 ? <li className="text-small text-ink-soft tabular">+{more}</li> : null}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

/** §2.2 grid of cards: 2 / 3 / 4 columns by container width; only the first card is eager. */
export function ProductGrid({
  cards,
  showSavings,
  monogram,
  priorityFirst = false,
}: {
  cards: ProductCardDto[];
  showSavings: boolean;
  monogram?: string | null;
  priorityFirst?: boolean;
}) {
  return (
    <ProductGridLayout>
      {cards.map((card, index) => (
        <li key={card.slug} className={CARD_ROWS}>
          <ProductCard
            card={card}
            showSavings={showSavings}
            monogram={monogram}
            priority={priorityFirst && index === 0}
          />
        </li>
      ))}
    </ProductGridLayout>
  );
}

/** One row of cards that scrolls (03B T4): 4 visible on desktop, 3 on tablets, 2.2 on phones. */
export function ProductRail({
  label,
  cards,
  showSavings,
  monogram,
}: {
  label: string;
  cards: ProductCardDto[];
  showSavings: boolean;
  monogram?: string | null;
}) {
  return (
    <Rail label={label} variant="cards">
      {cards.map((card) => (
        <li key={card.slug} className={`snap-start ${CARD_ROWS}`}>
          <ProductCard card={card} showSavings={showSavings} monogram={monogram} />
        </li>
      ))}
    </Rail>
  );
}
