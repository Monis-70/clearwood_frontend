import type { ElementType, ReactNode } from 'react';

/** Text for assistive technology only. `position: absolute` needs a positioned parent (§2.3). */
export function VisuallyHidden({ as, children }: { as?: ElementType; children: ReactNode }) {
  const Tag: ElementType = as ?? 'span';
  return <Tag className="sr-only">{children}</Tag>;
}

/** The first tab stop on every page (§10): visible on focus, jumps to `<main id="main">`. */
export function SkipLink({ label }: { label: string }) {
  return (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-pill focus:bg-ink focus:px-5 focus:py-3 focus:text-small focus:font-medium focus:text-ivory"
    >
      {label}
    </a>
  );
}

export const LIVE_REGION_ID = 'cw-live-region';

/** The single polite live region (§5.15). Client code writes into it with `announce()`. */
export function LiveRegion() {
  return (
    <div
      id={LIVE_REGION_ID}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    />
  );
}
