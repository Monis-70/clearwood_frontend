import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { cardImage, source } from '@/tests/fixtures/media';
import { productCard } from '@/tests/fixtures/product';

import { ProductCard, cardBadge, statusOf } from './product-card';

const SALE = { code: 'SALE', label: 'Sale', color: null } as const;
const BEST = { code: 'BEST_SELLER', label: 'Bestseller', color: null } as const;
const MADE = { code: 'MADE_TO_ORDER', label: 'Made to order', color: null } as const;

describe('card v2 rules (03B T3)', () => {
  it('shows one status, by priority', () => {
    expect(statusOf(productCard({ stockStatus: 'OUT_OF_STOCK', isMadeToOrder: true }))?.text).toBe(
      'Out of stock',
    );
    expect(statusOf(productCard({ stockStatus: 'LOW_STOCK', isMadeToOrder: true }))?.text).toBe(
      'Only a few left',
    );
    expect(statusOf(productCard({ isMadeToOrder: true, leadTimeDays: 21 }))?.text).toBe(
      'Made to order · about 3 weeks',
    );
    // 14A (UX_AUDIT_14 F6): the panel's lead-time words, in a card's short form.
    expect(statusOf(productCard({ isMadeToOrder: true, leadTimeDays: 10 }))?.text).toBe(
      'Made to order · about 10 days',
    );
    expect(statusOf(productCard({ stockStatus: 'PREORDER', leadTimeDays: 10 }))?.text).toBe(
      'Pre-order · about 10 days',
    );
    expect(statusOf(productCard({ stockStatus: 'PREORDER' }))?.text).toBe('Pre-order');
    expect(statusOf(productCard())).toBeNull();
  });

  it('keeps at most one badge and never one the price or status row repeats', () => {
    const discounted = productCard({ compareAtPricePaise: 1_200_000, badges: [SALE, BEST] });
    expect(cardBadge(discounted, null)?.code).toBe('BEST_SELLER');
    const full = productCard({ badges: [SALE, BEST] });
    expect(cardBadge(full, null)?.code).toBe('SALE');
    const made = productCard({ isMadeToOrder: true, badges: [MADE] });
    expect(cardBadge(made, statusOf(made))).toBeNull();
  });

  it('renders one badge, a dot (never a text chip) and the no-image panel', () => {
    render(
      <ProductCard
        card={productCard({
          compareAtPricePaise: 1_200_000,
          badges: [SALE, BEST],
          swatches: [
            {
              attributeValueId: 'v-1',
              label: 'Teak',
              colorHex: null,
              swatchMediaId: null,
              swatchImage: null,
              isInStock: true,
            },
          ],
        })}
        showSavings={false}
        monogram="C"
      />,
    );
    const article = screen.getByRole('article');
    expect(article.querySelectorAll('[data-badge]')).toHaveLength(1);
    expect(within(article).getByText('Bestseller')).toBeInTheDocument();
    const dot = within(screen.getByRole('list', { name: 'Colours' })).getByRole('listitem');
    expect(dot).toHaveAttribute('title', 'Teak');
    expect(dot.querySelector('.sr-only')).toHaveTextContent('Teak');
    expect(screen.getByRole('link', { name: 'Test chair' })).toBeInTheDocument();
    expect(article.querySelector('.cw-card-media')).toHaveTextContent('C');
  });

  it('offers the hover image only in the modern formats it has (D45)', () => {
    const jpegOnly = cardImage({
      mediaId: 'media-hover-jpeg',
      sources: [source('SQUARE', 'JPEG', 800, 800)],
    });
    const { container, rerender } = render(
      <ProductCard
        card={productCard({
          image: cardImage(),
          hoverImage: cardImage({ mediaId: 'media-hover' }),
        })}
        showSavings={false}
      />,
    );
    const hoverTypes = () =>
      [
        ...(container
          .querySelector('img[aria-hidden="true"]')
          ?.parentElement?.querySelectorAll('source') ?? []),
      ].map((element) => element.getAttribute('type'));
    expect(hoverTypes()).toEqual(['image/webp']);
    rerender(
      <ProductCard
        card={productCard({ image: cardImage(), hoverImage: jpegOnly })}
        showSavings={false}
      />,
    );
    expect(hoverTypes()).toEqual(['image/jpeg']);
  });
});
