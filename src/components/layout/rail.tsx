import type { ReactNode } from 'react';

import { RailControls } from './rail-controls';
import { RailFrame, type RailVariant } from './rail-frame';

/**
 * §6.2 rail: a scroll-snap list (server-rendered children) with prev/next buttons on fine
 * pointers only, added once hydrated. Keyboard users tab through the links.
 */
export function Rail({
  label,
  variant = 'tiles',
  children,
}: {
  label: string;
  variant?: RailVariant;
  children: ReactNode;
}) {
  return (
    <RailFrame label={label} variant={variant} controls={<RailControls />}>
      {children}
    </RailFrame>
  );
}
