import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

/**
 * §2.2 product grid: 2 columns (< 768), 3 (768–1279), 4 (≥ 1280) with the per-width gaps, and a
 * row gap from the §1.3 rhythm. Columns follow the container, not the viewport, so the same grid
 * behaves inside any layout (container queries). 14C: the row gap is each card's bottom padding
 * (the last row's taken back by the list's negative margin), not the grid's `row-gap`, which
 * would also open between the six subgrid rows of every card and pad each to at least the gap.
 */
export function ProductGridLayout({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="@container w-full">
      <ul
        className={cn(
          '-mb-(--cw-grid-row-gap) grid grid-cols-2 gap-x-(--cw-grid-gap) [&>li]:pb-(--cw-grid-row-gap)',
          '@min-[44rem]:grid-cols-3 @min-[74rem]:grid-cols-4',
          className,
        )}
      >
        {children}
      </ul>
    </div>
  );
}

/** Vertical rhythm: children stacked with one scale step between them. */
export function Stack({
  gap = 'gap-4',
  className,
  children,
}: {
  gap?: `gap-${number}`;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn('flex flex-col', gap, className)}>{children}</div>;
}

/** Horizontal grouping that wraps: tags, actions, inline links. */
export function Cluster({
  gap = 'gap-3',
  className,
  children,
}: {
  gap?: `gap-${number}`;
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn('flex flex-wrap items-center', gap, className)}>{children}</div>;
}
