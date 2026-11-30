'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const HOVER_INTENT_MS = 150;
/** The same query as the track's CSS: only there is a card's frame a slider. */
const TOUCH = '(hover: none), (pointer: coarse)';
/** Movement before a gesture counts as a swipe (horizontal) or a page scroll (vertical). */
const SWIPE_START_PX = 8;

/** A path on this site: one leading slash, never `//`, a scheme, tel: or mailto:. */
const isSitePath = (href: string | null): href is string => Boolean(href && /^\/(?!\/)/.test(href));

interface Drag {
  track: HTMLElement;
  pointer: number;
  x: number;
  y: number;
  width: number;
  base: number;
  shift: number;
  swiping: boolean;
}

/**
 * Prompt 05 B1, one island and one set of delegated listeners for every card and tile on the
 * page (cards stay Server Components):
 * - touch: a card with a room shot (`[data-track]`) slides between its two images under a
 *   horizontal swipe, with transforms, not a scroll container: a scrollable region would need its
 *   own tab stop (axe `scrollable-region-focusable`) inside the card's link. Vertical scrolling and
 *   pinch-zoom stay the browser's (`touch-action`). The room shot is fetched only when a swipe
 *   starts, by copying the `srcset` its fine-pointer `<source>` carries onto the hover `<img>`; the
 *   dots follow the slide; the click that ends a swipe does not open the product;
 * - mouse: a link marked `data-prefetch` is prefetched after 150 ms of hover intent, once, and
 *   only when it is a site path (never on viewport entry, never tel:, mailto: or another host).
 */
export function CardInteractions() {
  const router = useRouter();

  useEffect(() => {
    const prefetched = new Set<string>();
    let timer: number | undefined;
    let drag: Drag | null = null;
    let swallowClick = false;

    const arm = (track: HTMLElement) => {
      if (track.hasAttribute('data-armed')) return;
      track.setAttribute('data-armed', '');
      const img = track.querySelector<HTMLImageElement>('img[aria-hidden="true"]');
      const picture = img?.parentElement;
      const source =
        picture?.querySelector('source[type="image/webp"]') ?? picture?.querySelector('source');
      const srcset = source?.getAttribute('srcset');
      if (!img || !srcset) return;
      img.setAttribute('loading', 'eager');
      img.setAttribute('sizes', source?.getAttribute('sizes') ?? '100vw');
      img.setAttribute('srcset', srcset);
    };

    const slideOf = (track: HTMLElement) =>
      track.parentElement?.hasAttribute('data-slide') ? 1 : 0;
    const settle = (track: HTMLElement, slide: number) => {
      track.removeAttribute('data-dragging');
      track.style.setProperty('--cw-shift', `${-100 * slide}%`);
      track.parentElement?.toggleAttribute('data-slide', slide === 1);
    };

    const onPointerDown = (event: PointerEvent) => {
      swallowClick = false;
      if (event.pointerType === 'mouse' || !window.matchMedia?.(TOUCH).matches) return;
      const track = (event.target as Element | null)?.closest?.<HTMLElement>('[data-track]');
      if (!track) return;
      const width = track.clientWidth;
      drag = {
        track,
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        width,
        base: -slideOf(track) * width,
        shift: 0,
        swiping: false,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.swiping) {
        if (Math.abs(dy) > SWIPE_START_PX && Math.abs(dy) >= Math.abs(dx)) {
          drag = null; // a page scroll: the browser has it
          return;
        }
        if (Math.abs(dx) < SWIPE_START_PX) return;
        drag.swiping = true;
        arm(drag.track);
        drag.track.setAttribute('data-dragging', '');
      }
      drag.shift = Math.max(-drag.width, Math.min(0, drag.base + dx));
      drag.track.style.setProperty('--cw-shift', `${drag.shift}px`);
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      const { track, swiping, shift, width } = drag;
      drag = null;
      if (!swiping) return;
      if (event.type === 'pointerup') {
        // The click that may end this gesture must not open the product (only this one).
        swallowClick = true;
        window.setTimeout(() => {
          swallowClick = false;
        }, 400);
      }
      settle(track, event.type === 'pointerup' ? (shift < -width / 2 ? 1 : 0) : slideOf(track));
    };

    const onClick = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>(
        'a[data-prefetch]',
      );
      const href = link?.getAttribute('href') ?? null;
      if (!isSitePath(href) || prefetched.has(href)) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        prefetched.add(href);
        router.prefetch(href);
      }, HOVER_INTENT_MS);
    };

    const onPointerOut = (event: PointerEvent) => {
      const link = (event.target as Element | null)?.closest?.('a[data-prefetch]');
      if (link && !link.contains(event.relatedTarget as Node | null)) window.clearTimeout(timer);
    };

    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerup', onPointerEnd);
    document.addEventListener('pointercancel', onPointerEnd);
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerEnd);
      document.removeEventListener('pointercancel', onPointerEnd);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
    };
  }, [router]);

  return null;
}
