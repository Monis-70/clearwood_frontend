import Link from 'next/link';

import type { ProductCardDto, ProductSwatchDto } from '@shared/types/storefront';

import { ProductGridLayout } from '@/components/layout/grid';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { normaliseHex } from '@/lib/color';
import { plural } from '@/lib/format';
import { resolveImage, srcSetOf, type ResolvedImage } from '@/lib/media/resolve';
import { sizesFor } from '@/lib/media/sizes';
import { productPath } from '@/lib/urls';

/** 1 × 1 transparent GIF: what a touch device "loads" instead of the hover image. */
const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const MAX_BADGES = 2;
const MAX_SWATCHES = 4;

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

function availability(card: ProductCardDto): string | null {
  if (card.isMadeToOrder || card.stockStatus === 'MADE_TO_ORDER') {
    return card.leadTimeDays
      ? `Made to order · ships in ~${plural(card.leadTimeDays, { one: 'day', other: 'days' })}`
      : 'Made to order';
  }
  switch (card.stockStatus) {
    case 'LOW_STOCK':
      return 'Only a few left';
    case 'OUT_OF_STOCK':
      return 'Out of stock';
    case 'PREORDER':
      return 'Available to pre-order';
    default:
      return null;
  }
}

function Swatch({ swatch }: { swatch: ProductSwatchDto }) {
  const label = `${swatch.label}${swatch.isInStock ? '' : ' (out of stock)'}`;
  const image = swatch.swatchImage
    ? resolveImage(swatch.swatchImage, { frame: 1, slot: 'card-swatch' })
    : null;
  const hex = normaliseHex(swatch.colorHex);
  const faded = swatch.isInStock ? '' : 'opacity-40';
  if (image) {
    return (
      <li title={label} className={`size-5 overflow-hidden rounded-pill ring-1 ring-line ${faded}`}>
        <ResponsiveImage image={image} slot="swatch" alt={label} className="size-5" />
      </li>
    );
  }
  if (hex) {
    return (
      <li
        title={label}
        className={`size-5 rounded-pill ring-1 ring-line ${faded}`}
        style={{ backgroundColor: hex }}
      >
        <span className="sr-only">{label}</span>
      </li>
    );
  }
  return <li className={`rounded-pill bg-cream px-2 text-micro text-ink ${faded}`}>{label}</li>;
}

/**
 * B10 / §5.7 / D1: a 1:1 oat panel (SQUARE through the resolver), at most two API badges, the
 * category eyebrow, a two-line name, the price with compare-at and allowed savings, the
 * made-to-order line, and up to four swatches. One link, named by the product name. No ratings
 * (the count is 0) and no wishlist heart until Prompt 09.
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
  const nameId = `card-${card.id}-name`;
  const image = resolveImage(card.image, { frame: 1, slot: 'product-card', alt: card.name });
  const hover = image
    ? resolveImage(card.hoverImage, { frame: 1, slot: 'product-card-hover' })
    : null;
  const note = availability(card);
  const swatches = card.swatches.slice(0, MAX_SWATCHES);
  const more = card.swatches.length - swatches.length;

  return (
    <article className="group/card @container relative flex h-full flex-col">
      <Link
        href={productPath(card.slug)}
        prefetch={false}
        aria-labelledby={nameId}
        className="group flex flex-1 flex-col rounded-sm outline-offset-4"
      >
        <div className="relative aspect-square overflow-hidden rounded-sm bg-bg-media transition-colors duration-(--d-2) group-hover:bg-cream">
          {image ? (
            <>
              <ResponsiveImage
                image={image}
                slot="card"
                priority={priority}
                className={
                  hover
                    ? 'absolute inset-0 size-full'
                    : 'absolute inset-0 size-full transition-transform duration-(--d-4) ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100'
                }
              />
              {hover ? <HoverImage image={hover} /> : null}
            </>
          ) : (
            <span
              aria-hidden="true"
              className="absolute inset-0 flex items-center justify-center font-display text-[64px] text-ink/12"
            >
              {monogram ?? ''}
            </span>
          )}
          {card.badges.length > 0 ? (
            <ul className="absolute top-3 left-3 flex flex-wrap gap-1.5">
              {card.badges.slice(0, MAX_BADGES).map((badge) => (
                <li key={badge.code}>
                  <Badge label={badge.label} color={badge.color} />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-col gap-1 pt-3">
          {card.primaryCategoryName ? <p className="eyebrow">{card.primaryCategoryName}</p> : null}
          <h3
            id={nameId}
            className="line-clamp-2 text-body font-medium text-ink decoration-transparent underline-offset-4 transition-[text-decoration-color] duration-(--d-2) group-hover:underline group-hover:decoration-current"
          >
            {card.name}
          </h3>
          <Price
            pricePaise={card.pricePaise}
            compareAtPricePaise={card.compareAtPricePaise}
            savingsPercentBp={card.savingsPercentBp}
            showSavings={showSavings}
          />
          {note ? <p className="line-clamp-1 text-small text-ink-soft">{note}</p> : null}
        </div>
      </Link>
      {swatches.length > 0 ? (
        <ul aria-label="Colours" className="mt-2 flex flex-wrap items-center gap-2">
          {swatches.map((swatch) => (
            <Swatch key={swatch.attributeValueId} swatch={swatch} />
          ))}
          {more > 0 ? <li className="text-small text-ink-soft">+{more}</li> : null}
        </ul>
      ) : null}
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
        <li key={card.id}>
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
