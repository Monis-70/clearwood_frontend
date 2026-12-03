'use client';

import { Suspense, type ComponentType } from 'react';

import { gatedLazy, whenNear } from '@/lib/lazy-hydrate';

const Controls = gatedLazy<object>(
  () =>
    import('./rail-controls').then((module): { default: ComponentType<object> } => ({
      default: module.RailControls,
    })),
  () => whenNear('[data-lazy-rail]'),
);

/**
 * A lazy rail's prev/next controls: their code downloads when a lazy rail comes within 600 px of
 * the viewport. They render nothing on the server, so the empty fallback is the same HTML.
 */
export function LazyRailControls() {
  return (
    <Suspense fallback={null}>
      <Controls />
    </Suspense>
  );
}
