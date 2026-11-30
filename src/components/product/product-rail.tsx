import type { ProductCardDto } from '@shared/types/storefront';

import { Rail } from '@/components/layout/rail';

import { CARD_ROWS, ProductCard } from './product-card';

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
