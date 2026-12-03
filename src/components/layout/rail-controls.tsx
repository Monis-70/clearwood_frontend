'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Icon } from '@/components/ui/icon';

const BUTTON =
  'cw-rail-button absolute top-[40%] z-10 size-11 -translate-y-1/2 items-center justify-center rounded-pill bg-porcelain text-ink shadow-1 transition-opacity duration-(--d-1) hover:bg-cream disabled:opacity-0';

const subscribeNever = () => () => {};

/** The rail's list: the `ul` beside the buttons. */
const listBeside = (button: HTMLButtonElement | null) =>
  button?.parentElement?.querySelector<HTMLUListElement>(':scope > ul') ?? null;

/**
 * §6.2 rail controls: prev/next buttons on fine pointers only (`.cw-rail-button`), for the list
 * beside them. They work only with JavaScript, so they render nothing on the server and while
 * hydrating: a page without JavaScript gets no dead buttons, and a lazily loaded copy's empty
 * Suspense fallback is exactly the server's HTML (fix-up 0.1). Keyboard users tab through the
 * links; the buttons leave the tab order at the ends.
 */
export function RailControls() {
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const previous = useRef<HTMLButtonElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  // Runs again once mounted: the buttons (and so the list beside them) exist from then on.
  useEffect(() => {
    const element = listBeside(previous.current);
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
  }, [mounted]);

  if (!mounted) return null;

  const step = (direction: 1 | -1) => {
    const element = listBeside(previous.current);
    if (element)
      element.scrollBy({ left: direction * element.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <>
      <button
        ref={previous}
        type="button"
        aria-label="Previous"
        disabled={edges.start}
        tabIndex={edges.start ? -1 : 0}
        onClick={() => step(-1)}
        className={`${BUTTON} -left-3`}
      >
        <Icon icon={ChevronLeft} size={20} />
      </button>
      <button
        type="button"
        aria-label="Next"
        disabled={edges.end}
        tabIndex={edges.end ? -1 : 0}
        onClick={() => step(1)}
        className={`${BUTTON} -right-3`}
      >
        <Icon icon={ChevronRight} size={20} />
      </button>
    </>
  );
}
