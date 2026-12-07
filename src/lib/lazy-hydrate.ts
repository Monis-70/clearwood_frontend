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
 * The text field whose touch or focus opened a `whenTouched` gate: the island that loads may
 * replace the server's form, field and all (`restoreTouchedFocus`).
 */
let touchedField: HTMLInputElement | null = null;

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
      if (!(event.target instanceof Element) || !event.target.closest(selector)) return;
      // On a phone the touch comes before the focus: either one names the field.
      if (event.target instanceof HTMLInputElement && event.target.id) touchedField = event.target;
      done();
    };
    for (const type of types) document.addEventListener(type, onEvent, true);
    const timer = window.setTimeout(done, ms);
  });
}

/**
 * 14A (UX_AUDIT_14 F12): when an island has replaced the server's form, field and all, its own
 * field (the same id) takes over from the one whose touch or focus opened the gate: what the
 * shopper typed meanwhile (the replaced node still holds it), and the keyboard, if it fell to the
 * page with the old field. Else the first tap on a field closed a phone's keyboard and lost the
 * first digits. Call it from a layout effect: a passive one may run a task after the swap, and a
 * key pressed in between reaches the page.
 */
export function restoreTouchedFocus(field: HTMLInputElement | null): void {
  const old = touchedField;
  if (!field || !old || old.id !== field.id) return;
  touchedField = null;
  // Hydrated in place (the same node, still in the page): nothing was lost.
  if (old === field || old.isConnected) return;
  if (!field.value && old.value) field.value = old.value;
  const active = document.activeElement;
  if (active !== null && active !== document.body) return;
  field.focus({ preventScroll: true });
  try {
    field.setSelectionRange(field.value.length, field.value.length);
  } catch {
    // A field type without a caret (none here): the focus is what matters.
  }
}
