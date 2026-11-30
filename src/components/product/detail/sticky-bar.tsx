'use client';

import { useEffect, type ReactNode } from 'react';

import { formatPaise } from '@/lib/format/number';

/**
 * §5.9 the phone's sticky add-to-cart bar (a lazy chunk: only phones ever show it). While it is
 * mounted the page reserves its height at the end, and while it is up the WhatsApp button rides
 * above it (`--cw-fab-lift`, a transform, so neither is a layout shift).
 */
export default function StickyBar({
  shown,
  name,
  pricePaise,
  action,
}: {
  shown: boolean;
  name: string;
  pricePaise: number | null;
  action: ReactNode;
}) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('cw-buybar');
    return () => root.classList.remove('cw-buybar');
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (shown) root.style.setProperty('--cw-fab-lift', '76px');
    else root.style.removeProperty('--cw-fab-lift');
    return () => {
      root.style.removeProperty('--cw-fab-lift');
    };
  }, [shown]);

  return (
    <div
      data-sticky-bar
      data-shown={shown || undefined}
      aria-hidden={!shown}
      inert={!shown}
      className="invisible fixed inset-x-0 bottom-0 z-30 translate-y-full border-t border-line bg-porcelain px-(--cw-gutter) pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2 transition-[translate,visibility] duration-(--d-2) data-shown:visible data-shown:translate-y-0 lg:hidden"
    >
      <div className="flex min-h-13 items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-small text-ink-soft">{name}</p>
          {pricePaise !== null ? (
            <p className="text-body font-medium text-ink tabular">{formatPaise(pricePaise)}</p>
          ) : null}
        </div>
        {action}
      </div>
    </div>
  );
}
