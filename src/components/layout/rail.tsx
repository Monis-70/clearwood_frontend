'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';

/** `tiles`: a flex row (children set their widths). `cards`: one grid row of product cards whose
 *  six rows align through subgrid, 2.2 visible on phones (a peek), 3 on tablets, 4 from 1024. */
const LIST = {
  tiles: 'flex gap-(--cw-grid-gap)',
  cards:
    'grid grid-flow-col grid-rows-[repeat(6,auto)] auto-cols-[calc((100%_-_(var(--rail-n)_-_1)_*_var(--cw-grid-gap))_/_var(--rail-n))] gap-x-(--cw-grid-gap) [--rail-n:2.2] md:[--rail-n:3] lg:[--rail-n:4]',
} as const;

/**
 * §6.2 rail: a scroll-snap list (server-rendered children) with prev/next buttons on fine
 * pointers only. Keyboard users tab through the links; the buttons leave the tab order when inert.
 */
export function Rail({
  label,
  variant = 'tiles',
  children,
}: {
  label: string;
  variant?: keyof typeof LIST;
  children: ReactNode;
}) {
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
    'cw-rail-button absolute top-[40%] z-10 size-11 -translate-y-1/2 items-center justify-center rounded-pill bg-porcelain text-ink shadow-1 transition-opacity duration-(--d-1) hover:bg-cream disabled:opacity-0';

  return (
    <div className="relative">
      <ul
        ref={list}
        aria-label={label}
        className={`relative ${LIST[variant]} snap-x snap-mandatory scroll-px-(--cw-gutter) [scrollbar-width:none] overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden`}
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
