'use client';

import { Suspense, type ComponentProps, type ComponentType } from 'react';

import { gatedLazy, whenNear } from '@/lib/lazy-hydrate';

import type { Rail } from './rail';

/**
 * A rail far below the fold (the product page's relation rails, Prompt 06): the arrows' code
 * downloads only when a lazy rail's section (`[data-lazy-rail]`) comes within 600 px of the
 * viewport. Until then the server's markup, a working scroll-snap list of links, stays as it is.
 */
type RailProps = ComponentProps<typeof Rail>;

const Lazy = gatedLazy<RailProps>(
  () =>
    import('./rail').then((module): { default: ComponentType<RailProps> } => ({
      default: module.Rail,
    })),
  () => whenNear('[data-lazy-rail]'),
);

export function LazyRail(props: RailProps) {
  return (
    <div data-lazy-rail>
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    </div>
  );
}
