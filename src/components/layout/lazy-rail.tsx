import type { ReactNode } from 'react';

import { LazyRailControls } from './lazy-rail-controls';
import { RailFrame, type RailVariant } from './rail-frame';

/**
 * A rail far below the fold (the product page's relation rails, Prompt 06). The list is plain
 * server HTML, outside any Suspense boundary, so every render shows it, a server's first one
 * included (fix-up 0.1: when the whole rail was lazy, a freshly started server's first render put
 * it in a hidden chunk that only JavaScript reveals, and that HTML kept being served). Only the
 * arrows' code waits until the rail (`[data-lazy-rail]`) comes within 600 px of the viewport.
 */
export function LazyRail({
  label,
  variant = 'tiles',
  children,
}: {
  label: string;
  variant?: RailVariant;
  children: ReactNode;
}) {
  return (
    <div data-lazy-rail="">
      <RailFrame label={label} variant={variant} controls={<LazyRailControls />}>
        {children}
      </RailFrame>
    </div>
  );
}
