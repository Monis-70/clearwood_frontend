'use client';

import { useEffect, type ReactNode } from 'react';

import { cn } from '@/lib/cn';
import { formatPaise } from '@/lib/format/number';
import type { AvailabilityTone } from '@/lib/product/display';

/**
 * 13A (D82, UX_AUDIT_12 row 27): the stock word beside the price. On a phone the panel's stock
 * line sits just below the first screen; the bar is up there. Short forms of the panel's words.
 */
const STOCK: Record<AvailabilityTone, { word: string; className: string }> = {
  'in-stock': { word: 'In stock', className: 'text-success' },
  'low-stock': { word: 'Only a few left', className: 'text-warning' },
  'out-of-stock': { word: 'Out of stock', className: 'text-danger' },
  'made-to-order': { word: 'Made to order', className: 'text-ink-soft' },
  'pre-order': { word: 'Pre-order', className: 'text-ink-soft' },
};

/**
 * §5.9 the phone's sticky add-to-cart bar (a lazy chunk: only phones ever show it). While it is
 * mounted the page reserves its height at the end, and while it is up the WhatsApp button rides
 * above it (`--cw-fab-lift`, a transform, so neither is a layout shift).
 */
export default function StickyBar({
  shown,
  name,
  pricePaise,
  stock = null,
  action,
}: {
  shown: boolean;
  name: string;
  pricePaise: number | null;
  /** The chosen option's availability (the panel's own), said as a short word. */
  stock?: AvailabilityTone | null;
  action: ReactNode;
}) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('cw-buybar');
    return () => root.classList.remove('cw-buybar');
  }, []);
  const said = stock ? STOCK[stock] : null;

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
          {/* 14A (UX_AUDIT_14 F5): below 360 px the price and the stock word take both lines
              (the name, cut to a few letters there, is the page's own heading). */}
          <p className="truncate text-small text-ink-soft max-[359.98px]:hidden">{name}</p>
          {pricePaise !== null || said ? (
            <p className="flex flex-wrap items-baseline gap-x-2">
              {pricePaise !== null ? (
                <span className="text-body font-medium text-ink tabular">
                  {formatPaise(pricePaise)}
                </span>
              ) : null}
              {said ? (
                <span
                  data-sticky-stock={stock ?? undefined}
                  className={cn('text-small font-medium whitespace-nowrap', said.className)}
                >
                  {said.word}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
        {action}
      </div>
    </div>
  );
}
