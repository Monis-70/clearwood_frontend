'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const HOVER_INTENT_MS = 150;

/** A path on this site: one leading slash, never `//`, a scheme, tel: or mailto:. */
const isSitePath = (href: string | null): href is string => Boolean(href && /^\/(?!\/)/.test(href));

/**
 * Prompt 05 B1, one island and one set of delegated listeners for every card and tile on the
 * page (cards stay Server Components):
 * - touch: a card's room shot (`[data-track]`, a scroll-snap track on coarse pointers) is fetched
 *   only when that track is first swiped (a finger that merely scrolls the page past a card costs
 *   nothing), by copying the `srcset` its fine-pointer `<source>` already carries onto the hover
 *   `<img>`; the dots follow the visible slide;
 * - mouse: a link marked `data-prefetch` is prefetched after 150 ms of hover intent, once, and
 *   only when it is a site path (never on viewport entry, never tel:, mailto: or another host).
 */
export function CardInteractions() {
  const router = useRouter();

  useEffect(() => {
    const prefetched = new Set<string>();
    let timer: number | undefined;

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

    const onScroll = (event: Event) => {
      const track = event.target as HTMLElement;
      if (!(track instanceof HTMLElement) || !track.hasAttribute('data-track')) return;
      arm(track);
      const second = track.scrollLeft > track.clientWidth / 2;
      track.parentElement?.toggleAttribute('data-slide', second);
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

    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('scroll', onScroll, { capture: true });
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
    };
  }, [router]);

  return null;
}
