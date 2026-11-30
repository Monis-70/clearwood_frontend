import { fireEvent, render, screen } from '@testing-library/react';
import Link from 'next/link';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { cardImage } from '@/tests/fixtures/media';
import { productCard } from '@/tests/fixtures/product';

import { CardInteractions } from './card-interactions';
import { ProductCard } from './product-card';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));

const pointer = (type: string, target: Element, pointerType: string, init: MouseEventInit = {}) => {
  const event = new MouseEvent(type, { bubbles: true, ...init });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  target.dispatchEvent(event);
};

const scrollTo = (track: HTMLElement, left: number) => {
  Object.defineProperty(track, 'scrollLeft', { value: left, configurable: true });
  fireEvent.scroll(track);
};

describe('CardInteractions (Prompt 05 B1)', () => {
  it("loads a card's room shot only once its track is swiped, then follows the slide", () => {
    const card = productCard({
      image: cardImage(),
      hoverImage: cardImage({ mediaId: 'media-hover', alt: 'In a room' }),
    });
    const { container } = render(
      <>
        <ProductCard card={card} showSavings={false} monogram="C" />
        <CardInteractions />
      </>,
    );
    const track = container.querySelector<HTMLElement>('[data-track]');
    const hover = track?.querySelector<HTMLImageElement>('img[aria-hidden="true"]');
    if (!track || !hover) throw new Error('a card with a hover image renders a track');
    const webp = hover.parentElement?.querySelector('source[type="image/webp"]');
    expect(hover.getAttribute('src')).toMatch(/^data:image\/gif/);
    expect(hover).not.toHaveAttribute('srcset');

    // A finger that only scrolls the page past the card costs nothing.
    pointer('pointerdown', track, 'touch');
    expect(hover).not.toHaveAttribute('srcset');

    Object.defineProperty(track, 'clientWidth', { value: 300, configurable: true });
    scrollTo(track, 240);
    expect(hover.getAttribute('srcset')).toBe(webp?.getAttribute('srcset'));
    expect(hover.getAttribute('srcset')).toMatch(/\.webp \d+w/);
    expect(hover).toHaveAttribute('loading', 'eager');
    expect(track.parentElement).toHaveAttribute('data-slide');

    scrollTo(track, 0);
    expect(track.parentElement).not.toHaveAttribute('data-slide');
  });

  it('prefetches a marked site path after 150 ms of mouse hover, once, and nothing else', () => {
    vi.useFakeTimers();
    try {
      render(
        <>
          <Link href="/sofas" data-prefetch="">
            Sofas
          </Link>
          <Link href="/beds" data-prefetch="">
            Beds
          </Link>
          <Link href="/tables">Tables</Link>
          <a href="tel:+919876543210" data-prefetch="">
            Call
          </a>
          <a href="mailto:hello@example.com" data-prefetch="">
            Mail
          </a>
          <a href="https://other.example/x" data-prefetch="">
            Other
          </a>
          <a href="//other.example/x" data-prefetch="">
            Protocol-relative
          </a>
          <CardInteractions />
        </>,
      );
      const hoverFor = (name: string, ms: number, pointerType = 'mouse') => {
        pointer('pointerover', screen.getByText(name), pointerType);
        act(() => vi.advanceTimersByTime(ms));
      };

      hoverFor('Sofas', 149);
      expect(prefetch).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(1));
      expect(prefetch).toHaveBeenCalledExactlyOnceWith('/sofas');
      hoverFor('Sofas', 200);

      for (const name of ['Tables', 'Call', 'Mail', 'Other', 'Protocol-relative']) {
        hoverFor(name, 200);
      }
      hoverFor('Beds', 200, 'touch');
      pointer('pointerover', screen.getByText('Beds'), 'mouse');
      pointer('pointerout', screen.getByText('Beds'), 'mouse', { relatedTarget: document.body });
      act(() => vi.advanceTimersByTime(200));

      expect(prefetch).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
