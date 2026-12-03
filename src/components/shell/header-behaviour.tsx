'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const CONDENSE_AFTER = 120;
const CONDENSED_BAR = 60;

/**
 * §5.3 condense / reveal, transforms only: past 120 px scrolling down, the header slides up until
 * only a 60 px main bar shows; scrolling up reveals it all again. One passive, rAF-throttled
 * listener; under reduced motion the header simply stays put. The page's own header also
 * publishes its height, its collapse and its condensed state on :root (`publish`), so the sticky
 * listing toolbar (Prompt 05 B4) sticks under it and moves with it.
 */
export function HeaderBehaviour({
  headerId,
  publish = false,
}: {
  headerId: string;
  publish?: boolean;
}) {
  const router = useRouter();
  useEffect(() => {
    const header = document.getElementById(headerId);
    if (!header) return;
    const root = document.documentElement;
    const bar = header.querySelector<HTMLElement>('[data-header-bar]');

    const measure = () => {
      const barHeight = bar?.offsetHeight ?? CONDENSED_BAR;
      const hide = header.offsetHeight - barHeight + Math.max(0, barHeight - CONDENSED_BAR);
      header.style.setProperty('--cw-header-collapse', `${hide}px`);
      if (publish) {
        root.style.setProperty('--cw-header-collapse', `${hide}px`);
        root.style.setProperty('--cw-header-height', `${header.offsetHeight}px`);
      }
    };
    measure();
    window.addEventListener('resize', measure, { passive: true });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => window.removeEventListener('resize', measure);
    }

    let last = window.scrollY;
    let frame = 0;
    const condense = (on: boolean) => {
      header.toggleAttribute('data-condensed', on);
      if (publish) root.toggleAttribute('data-header-condensed', on);
    };
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y > CONDENSE_AFTER && y > last) condense(true);
      else if (y < last || y <= CONDENSE_AFTER) condense(false);
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [headerId, publish]);

  // Prompt 08 B3 / Prompt 09 B3: the search link's and the shopper's wiring download after
  // hydration, so they are not part of any page's initial JavaScript (D47); until then, and
  // without JavaScript, the links simply open their pages.
  useEffect(() => {
    const header = document.getElementById(headerId);
    if (!header) return;
    let live = true;
    let detach: (() => void) | undefined;
    void import('./header-wiring').then((module) => {
      if (live) detach = module.attachHeader(header, router, publish);
    });
    return () => {
      live = false;
      detach?.();
    };
  }, [headerId, router, publish]);
  return null;
}
