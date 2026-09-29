'use client';

import { useEffect } from 'react';

const CONDENSE_AFTER = 120;
const CONDENSED_BAR = 60;

/**
 * §5.3 condense / reveal, transforms only: past 120 px scrolling down, the header slides up until
 * only a 60 px main bar shows; scrolling up reveals it all again. One passive, rAF-throttled
 * listener; nothing happens under reduced motion (the header simply stays put).
 */
export function HeaderBehaviour({ headerId }: { headerId: string }) {
  useEffect(() => {
    const header = document.getElementById(headerId);
    if (!header || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bar = header.querySelector<HTMLElement>('[data-header-bar]');

    const measure = () => {
      const barHeight = bar?.offsetHeight ?? CONDENSED_BAR;
      const hide = header.offsetHeight - barHeight + Math.max(0, barHeight - CONDENSED_BAR);
      header.style.setProperty('--cw-header-collapse', `${hide}px`);
    };

    let last = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y > CONDENSE_AFTER && y > last) header.setAttribute('data-condensed', '');
      else if (y < last || y <= CONDENSE_AFTER) header.removeAttribute('data-condensed');
      last = y;
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [headerId]);
  return null;
}
