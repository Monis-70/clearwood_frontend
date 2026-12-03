'use client';

import { createRoot } from 'react-dom/client';

import type { ProductCardDto } from '@shared/types/storefront';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { browserRequest } from '@/lib/api/browser';
import { catalogRoutes } from '@/lib/api/endpoints';
import { formatPaise } from '@/lib/format/number';
import { resolveImage } from '@/lib/media/resolve';
import { productPath } from '@/lib/urls';

const TITLE_ID = 'recently-viewed-title';

/** A compact card (it renders in a root of its own, so its links are plain links). */
function RecentCard({ card }: { card: ProductCardDto }) {
  const image = resolveImage(card.image, { frame: 1, slot: 'product-card', alt: card.name });
  return (
    <li className="w-[calc((100%-1.2*var(--cw-grid-gap))/2.2)] shrink-0 snap-start md:w-[calc((100%-2*var(--cw-grid-gap))/3)] lg:w-[calc((100%-3*var(--cw-grid-gap))/4)]">
      <a href={productPath(card.slug)} className="group block rounded-md outline-offset-4">
        <span className="relative block aspect-square overflow-hidden rounded-md bg-oat">
          {image ? (
            <ResponsiveImage image={image} slot="card" className="absolute inset-0 size-full" />
          ) : null}
        </span>
        <span className="mt-3 line-clamp-2 block text-body font-medium text-ink group-hover:underline">
          {card.name}
        </span>
        <span className="mt-1 block text-body text-ink tabular">
          {formatPaise(card.pricePaise)}
        </span>
      </a>
    </li>
  );
}

function RecentlyViewedRail({ cards }: { cards: ProductCardDto[] }) {
  return (
    <div className="mx-auto w-full max-w-(--cw-container-wide) px-(--cw-gutter) py-(--cw-section-y)">
      <h2 id={TITLE_ID} className="mb-(--cw-heading-gap) font-display text-h2 text-text">
        Recently viewed
      </h2>
      <ul
        aria-label="Recently viewed"
        className="flex snap-x snap-mandatory [scrollbar-width:none] gap-(--cw-grid-gap) overflow-x-auto overscroll-x-contain [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((card) => (
          <RecentCard key={card.slug} card={card} />
        ))}
      </ul>
    </div>
  );
}

/**
 * Prompt 09 B7 (lead decision 8): the pieces this browser viewed before, as a rail in the product
 * page's empty slot, drawn when the slot nears the viewport (`shell/shopper.tsx`). One
 * `POST /catalog/products/batch`; the browser's own order; pieces the API no longer returns are
 * left out. Nothing is drawn, and the slot stays hidden at zero height, without a card to show.
 */
export async function mountRail(slot: HTMLElement, slugs: string[]): Promise<void> {
  let cards: ProductCardDto[] = [];
  try {
    cards = (await browserRequest<ProductCardDto[]>(catalogRoutes.batch, { body: { slugs } })).data;
  } catch {
    // Nothing to draw: the slot goes back to hidden below.
  }
  const bySlug = new Map((Array.isArray(cards) ? cards : []).map((card) => [card.slug, card]));
  const ordered = slugs
    .map((slug) => bySlug.get(slug))
    .filter((card): card is ProductCardDto => card !== undefined);
  if (!slot.isConnected) return;
  if (ordered.length === 0) {
    slot.hidden = true;
    return;
  }
  // A node of its own: the page's React tree never sees (or removes) what this root renders.
  const mount = document.createElement('div');
  slot.append(mount);
  createRoot(mount).render(<RecentlyViewedRail cards={ordered} />);
  slot.setAttribute('aria-labelledby', TITLE_ID);
  slot.hidden = false;
}
