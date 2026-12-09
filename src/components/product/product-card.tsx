import Link from 'next/link';

import type { ProductBadgeDto, ProductCardDto, ProductSwatchDto } from '@shared/types/storefront';

import { HeartButton } from '@/components/cart/heart-button';
import { ProductGridLayout } from '@/components/layout/grid';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { normaliseHex } from '@/lib/color';
import { resolveImage, srcSetOf, type ResolvedImage } from '@/lib/media/resolve';
import { sizesFor } from '@/lib/media/sizes';
import { leadTimeText } from '@/lib/product/display';
import { PRODUCT_PAGES_LIVE, productPath } from '@/lib/urls';

/** 1 × 1 transparent GIF: what a touch device "loads" instead of the hover image. */
const TRANSPARENT_PIXEL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const FINE_POINTER = '(hover: hover) and (pointer: fine)';
const MAX_SWATCHES = 4;
/** The six rows every card occupies in its grid or rail row (CSS subgrid aligns them). */
export const CARD_ROWS = 'cw-rows';

/** Formats every supported browser decodes: with one of them, a JPEG or PNG fallback is unreachable. */
const MODERN = new Set(['image/avif', 'image/webp']);

/**
 * §5.7 hover image with zero JavaScript: every `<source>` carries the fine-pointer media query and
 * the `<img>` fallback is a transparent pixel, so touch devices never download it. Only the modern
 * formats are offered when there is one (D45): the hover image has no `<img>` fallback to keep.
 */
function HoverImage({ image }: { image: ResolvedImage }) {
  const sizes = sizesFor('card');
  const modern = image.sources.filter((set) => MODERN.has(set.type));
  return (
    <picture className="contents">
      {(modern.length > 0 ? modern : image.sources).map((set) => (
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
        className="cw-card-hover"
      />
    </picture>
  );
}

export interface Status {
  kind: 'out-of-stock' | 'low-stock' | 'made-to-order' | 'pre-order';
  text: string;
}

/** One status line, one message, by priority (03B T3); lead times as everywhere (`leadTimeText`). */
export function statusOf(card: ProductCardDto): Status | null {
  if (card.stockStatus === 'OUT_OF_STOCK') return { kind: 'out-of-stock', text: 'Out of stock' };
  if (card.stockStatus === 'LOW_STOCK') return { kind: 'low-stock', text: 'Only a few left' };
  // 14A (UX_AUDIT_14 F6, docs/COPY_GLOSSARY.md): a card's short forms of the panel's words.
  const lead = leadTimeText(card.leadTimeDays);
  if (card.isMadeToOrder || card.stockStatus === 'MADE_TO_ORDER') {
    return { kind: 'made-to-order', text: lead ? `Made to order · ${lead}` : 'Made to order' };
  }
  if (card.stockStatus === 'PREORDER') {
    return { kind: 'pre-order', text: lead ? `Pre-order · ${lead}` : 'Pre-order' };
  }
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
  const faded = swatch.isInStock ? null : 'opacity-40';
  if (image) {
    return (
      <li title={label} className={['cw-swatch overflow-hidden', faded].filter(Boolean).join(' ')}>
        <ResponsiveImage image={image} slot="swatch" alt={label} className="size-5" />
      </li>
    );
  }
  return (
    <li
      title={label}
      className={['cw-swatch', hex ? null : 'bg-sand', faded].filter(Boolean).join(' ')}
      style={hex ? { backgroundColor: hex } : undefined}
    >
      <span className="sr-only">{label}</span>
    </li>
  );
}

/**
 * Card v2 (03B T3, §5.7, D1): six rows in a fixed order — image (1:1, 14 px radius), eyebrow,
 * name (up to two lines), price (one line), status (one line), swatches (one 20 px row) —
 * shared across a grid or rail row through subgrid, so each row is as tall as its tallest card
 * needs and no more (14C: no reserved line left empty). Density follows the card's own width:
 * under 168 px no eyebrow or swatches, under 240 px no compare-at. One link, named by the
 * product name. No ratings (the count is 0). The wishlist heart (Prompt 09) sits over the photo,
 * outside the link, and only shows with JavaScript.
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
        className="group cw-card-link"
      >
        <div className="cw-card-media">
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
            <p className="cw-card-eyebrow">{card.primaryCategoryName}</p>
          ) : null}
        </div>
        <div className="min-w-0 pt-1">
          <h3 id={nameId} className="cw-card-name">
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
          {status ? (
            <p data-card-status="" className="line-clamp-2 text-small text-ink-soft">
              {status.text}
            </p>
          ) : null}
        </div>
      </Link>
      <HeartButton productId={card.id} name={card.name} />
      <div className="@container min-w-0">
        {swatches.length > 0 ? (
          <ul aria-label="Colours" className="mt-2 cw-swatches">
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
