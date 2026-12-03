import type { ReactNode } from 'react';

/** `tiles`: a flex row (children set their widths). `cards`: one grid row of product cards whose
 *  six rows align through subgrid, 2.2 visible on phones (a peek), 3 on tablets, 4 from 1024. */
const LIST = {
  tiles: 'flex gap-(--cw-grid-gap)',
  cards:
    'grid grid-flow-col grid-rows-[repeat(6,auto)] auto-cols-[calc((100%_-_(var(--rail-n)_-_1)_*_var(--cw-grid-gap))_/_var(--rail-n))] gap-x-(--cw-grid-gap) [--rail-n:2.2] md:[--rail-n:3] lg:[--rail-n:4]',
} as const;

export type RailVariant = keyof typeof LIST;

/**
 * §6.2 rail: a scroll-snap list of server-rendered children, always in the server's HTML (it
 * works without JavaScript), with its prev/next controls beside it. Server-safe: the controls are
 * the only client code, eager (`Rail`) or downloaded near the viewport (`LazyRail`).
 */
export function RailFrame({
  label,
  variant,
  controls,
  children,
}: {
  label: string;
  variant: RailVariant;
  controls: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <ul
        aria-label={label}
        className={`relative ${LIST[variant]} snap-x snap-mandatory scroll-px-(--cw-gutter) [scrollbar-width:none] overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden`}
      >
        {children}
      </ul>
      {controls}
    </div>
  );
}
