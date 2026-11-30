'use client';

import { clsx as cn } from 'clsx';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { Icon } from '@/components/ui/icon';

const FADE_MS = 420;
const REDUCED = '(prefers-reduced-motion: reduce)';

const subscribeMotion = (onChange: () => void) => {
  const query = matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/**
 * The hero's controls (Prompt 07, lead decision 3; WCAG 2.2.2): autoplay after `autoplayMs`, a
 * visible pause/play button, previous/next and dots. Autoplay never starts under reduced motion
 * (the shopper can still press play), and it waits while the pointer or focus is on the hero,
 * while the hero is off screen and while the tab is hidden. The slides are server-rendered; this
 * island only moves `data-active`, `hidden` and `inert` between them, and primes the next slide so
 * its image is loaded before its turn.
 */
export function HeroControls({
  count,
  autoplayMs,
  showDots,
}: {
  count: number;
  autoplayMs: number;
  showDots: boolean;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  // The shopper's own choice wins; until they choose, play unless motion is reduced. The server
  // (and hydration) treat motion as reduced, so nothing moves before the island is live.
  const [choice, setChoice] = useState<boolean | null>(null);
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => matchMedia(REDUCED).matches,
    () => true,
  );
  const [held, setHeld] = useState(false);
  const autoplay = autoplayMs > 0;
  const playing = autoplay && (choice ?? !reduced);

  const slides = useCallback(
    () => [
      ...(bar.current?.closest('[data-hero]')?.querySelectorAll<HTMLElement>('[data-hero-slide]') ??
        []),
    ],
    [],
  );

  const show = useCallback(
    (next: number, announce: boolean) => {
      const all = slides();
      const target = all[next];
      if (!target) return;
      const frame = target.parentElement;
      frame?.setAttribute('aria-live', announce ? 'polite' : 'off');
      target.hidden = false;
      target.inert = false;
      // A reflow, so a slide that was not primed starts from opacity 0 and fades in.
      void target.offsetWidth;
      all.forEach((slide, position) => {
        const active = position === next;
        slide.toggleAttribute('data-active', active);
        if (!active) slide.inert = true;
      });
      window.setTimeout(() => {
        all.forEach((slide, position) => {
          // Keep the slide after the new one ready (its image loads before its turn).
          if (position !== next && position !== (next + 1) % all.length) slide.hidden = true;
        });
      }, FADE_MS);
      const following = all[(next + 1) % all.length];
      if (following && following !== target) {
        following.hidden = false;
        following.inert = true;
      }
      setIndex(next);
    },
    [slides],
  );

  // Hydrated: prime the second slide, so its image is loaded before its turn.
  useEffect(() => {
    const second = slides()[1];
    if (second) {
      second.hidden = false;
      second.inert = true;
    }
  }, [slides]);

  // Hold while the pointer or focus is on the hero, or while it is off screen or the tab hidden.
  useEffect(() => {
    const hero = bar.current?.closest<HTMLElement>('[data-hero]');
    if (!hero) return;
    let pointer = false;
    let focus = false;
    let visible = true;
    const update = () =>
      setHeld(pointer || focus || !visible || document.visibilityState === 'hidden');
    const enter = () => {
      pointer = true;
      update();
    };
    const leave = () => {
      pointer = false;
      update();
    };
    const focusIn = () => {
      focus = true;
      update();
    };
    const focusOut = (event: FocusEvent) => {
      if (hero.contains(event.relatedTarget as Node | null)) return;
      focus = false;
      update();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
      update();
    });
    observer.observe(hero);
    hero.addEventListener('pointerenter', enter);
    hero.addEventListener('pointerleave', leave);
    hero.addEventListener('focusin', focusIn);
    hero.addEventListener('focusout', focusOut);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      hero.removeEventListener('pointerenter', enter);
      hero.removeEventListener('pointerleave', leave);
      hero.removeEventListener('focusin', focusIn);
      hero.removeEventListener('focusout', focusOut);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    if (!playing || held) return;
    const timer = window.setTimeout(() => show((index + 1) % count, false), autoplayMs);
    return () => window.clearTimeout(timer);
  }, [playing, held, index, count, autoplayMs, show]);

  const go = (next: number) => show((next + count) % count, true);
  const button =
    'inline-flex size-11 items-center justify-center rounded-pill text-ink hover:bg-ink/6';
  // Phones (down to 320 px) fit four dots beside the buttons; beyond that, a counter.
  const dotsOnPhones = showDots && count <= 4;

  return (
    <div ref={bar} className="flex w-full items-center justify-between gap-4">
      {showDots ? (
        <div className={cn('items-center', dotsOnPhones ? 'flex' : 'hidden md:flex')}>
          {Array.from({ length: count }, (_, position) => (
            <button
              key={position}
              type="button"
              aria-label={`Show slide ${position + 1}`}
              aria-current={position === index ? 'true' : undefined}
              onClick={() => go(position)}
              className="group inline-flex size-8 items-center justify-center md:size-11"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block h-1.5 rounded-pill transition-[width,background-color] duration-(--d-2) motion-reduce:transition-none',
                  position === index ? 'w-6 bg-ink' : 'w-1.5 bg-ink/30 group-hover:bg-ink/60',
                )}
              />
            </button>
          ))}
        </div>
      ) : null}
      {!dotsOnPhones ? (
        <p
          className={cn('text-small text-ink-soft tabular', showDots && 'md:hidden')}
          aria-hidden="true"
        >
          {index + 1} / {count}
        </p>
      ) : null}
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => go(index - 1)}
          className={button}
        >
          <Icon icon={ChevronLeft} size={20} />
        </button>
        {autoplay ? (
          <button
            type="button"
            aria-label={playing ? 'Pause slides' : 'Play slides'}
            onClick={() => setChoice(!playing)}
            className={button}
          >
            <Icon icon={playing ? Pause : Play} size={20} />
          </button>
        ) : null}
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => go(index + 1)}
          className={button}
        >
          <Icon icon={ChevronRight} size={20} />
        </button>
      </div>
    </div>
  );
}
