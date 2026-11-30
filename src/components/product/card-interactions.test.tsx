import { render, screen } from '@testing-library/react';
import Link from 'next/link';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { cardImage } from '@/tests/fixtures/media';
import { productCard } from '@/tests/fixtures/product';

import { CardInteractions } from './card-interactions';
import { ProductCard } from './product-card';

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ prefetch }) }));

afterEach(() => vi.unstubAllGlobals());

const pointer = (type: string, target: Element, pointerType: string, init: MouseEventInit = {}) => {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  Object.defineProperty(event, 'pointerId', { value: 1 });
  target.dispatchEvent(event);
  return event;
};

describe('CardInteractions (Prompt 05 B1)', () => {
  it("fetches a card's room shot only when a swipe starts, follows the finger and snaps", () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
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
    Object.defineProperty(track, 'clientWidth', { value: 300, configurable: true });
    const touch = (type: string, x: number, y = 100) =>
      pointer(type, track, 'touch', { clientX: x, clientY: y });
    const webp = hover.parentElement?.querySelector('source[type="image/webp"]');
    expect(hover.getAttribute('src')).toMatch(/^data:image\/gif/);

    // A finger that scrolls the page past the card costs nothing.
    touch('pointerdown', 200);
    touch('pointermove', 203, 160);
    touch('pointerup', 203, 160);
    expect(hover).not.toHaveAttribute('srcset');

    touch('pointerdown', 250);
    touch('pointermove', 230);
    expect(hover.getAttribute('srcset')).toBe(webp?.getAttribute('srcset'));
    expect(hover.getAttribute('srcset')).toMatch(/\.webp \d+w/);
    expect(hover).toHaveAttribute('loading', 'eager');
    expect(track.style.getPropertyValue('--cw-shift')).toBe('-20px');
    touch('pointermove', 60);
    touch('pointerup', 60);
    expect(track.style.getPropertyValue('--cw-shift')).toBe('-100%');
    expect(track.parentElement).toHaveAttribute('data-slide');
    // The click that ends the swipe does not open the product.
    expect(pointer('click', track, 'touch').defaultPrevented).toBe(true);

    touch('pointerdown', 60);
    touch('pointermove', 260);
    touch('pointerup', 260);
    expect(track.style.getPropertyValue('--cw-shift')).toBe('0%');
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
