'use client';

import { lazy, type ComponentType } from 'react';

/**
 * A component whose code downloads only when `gate` opens: on the server it renders at once, and
 * in the browser the server's HTML stays on screen (React keeps a dehydrated boundary as it is)
 * until the gate opens and the chunk arrives (Prompt 06 B11: islands below the fold do not count
 * against the page's initial JavaScript). Declare it at module level and wrap it in `<Suspense>`.
 * The gate runs once per page load, so it watches every matching element in the document.
 */
export function gatedLazy<P extends object>(
  load: () => Promise<{ default: ComponentType<P> }>,
  gate: () => Promise<void>,
) {
  return lazy(() => (typeof window === 'undefined' ? load() : gate().then(load)));
}

/** Opens when any element matching `selector` comes within `margin` of the viewport. */
export function whenNear(selector: string, margin = '600px'): Promise<void> {
  return new Promise((resolve) => {
    const elements = document.querySelectorAll(selector);
    if (elements.length === 0 || typeof IntersectionObserver === 'undefined') return resolve();
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          resolve();
        }
      },
      { rootMargin: margin },
    );
    for (const element of elements) observer.observe(element);
  });
}

/**
 * Opens on the first focus, press or touch inside an element matching `selector` (wherever it is
 * rendered later), at once when `now`, and in any case after `ms` (so a later client-side visit
 * finds the code ready).
 */
export function whenTouched(selector: string, now: boolean, ms = 4_000): Promise<void> {
  return new Promise((resolve) => {
    if (now) return resolve();
    const types = ['focusin', 'pointerdown', 'touchstart'] as const;
    const done = () => {
      for (const type of types) document.removeEventListener(type, onEvent, true);
      window.clearTimeout(timer);
      resolve();
    };
    const onEvent = (event: Event) => {
      if (event.target instanceof Element && event.target.closest(selector)) done();
    };
    for (const type of types) document.addEventListener(type, onEvent, true);
    const timer = window.setTimeout(done, ms);
  });
}
