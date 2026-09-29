'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';

/**
 * §6.2 rail: a scroll-snap list (server-rendered children) with prev/next buttons on fine
 * pointers only. Keyboard users tab through the links; the buttons leave the tab order when inert.
 */
export function Rail({ label, children }: { label: string; children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const element = list.current;
    if (!element) return;
    const update = () =>
      setEdges({
        start: element.scrollLeft <= 1,
        end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 1,
      });
    update();
    element.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    return () => {
      element.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const step = (direction: 1 | -1) => {
    const element = list.current;
    if (element)
      element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };

  const button =
    'pointer-coarse:hidden absolute top-[40%] z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-pill bg-porcelain text-ink shadow-1 transition-opacity duration-(--d-1) hover:bg-cream disabled:opacity-0 [@media(hover:hover)_and_(pointer:fine)]:flex';

  return (
    <div className="relative">
      <ul
        ref={list}
        aria-label={label}
        className="relative flex snap-x snap-mandatory scroll-px-(--cw-gutter) [scrollbar-width:none] gap-(--cw-grid-gap) overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      <button
        type="button"
        aria-label="Previous"
        disabled={edges.start}
        tabIndex={edges.start ? -1 : 0}
        onClick={() => step(-1)}
        className={`${button} -left-3`}
      >
        <Icon icon={ChevronLeft} size={20} />
      </button>
      <button
        type="button"
        aria-label="Next"
        disabled={edges.end}
        tabIndex={edges.end ? -1 : 0}
        onClick={() => step(1)}
        className={`${button} -right-3`}
      >
        <Icon icon={ChevronRight} size={20} />
      </button>
    </div>
  );
}
