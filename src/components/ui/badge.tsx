import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { AA_TEXT, contrastRatio, normaliseHex } from '@/lib/color';
import { cn } from '@/lib/cn';

/** §5.13 chip: 36 px pill; selected = ink with ivory text; disabled stays focusable. */
export function Chip({
  selected = false,
  disabledReason,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean;
  disabledReason?: string;
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      aria-disabled={disabledReason ? true : undefined}
      title={disabledReason}
      className={cn(
        'inline-flex min-h-9 items-center gap-2 rounded-pill border border-transparent px-3.5 text-small transition-colors duration-(--d-1)',
        selected ? 'bg-ink text-ivory' : 'bg-cream text-ink hover:bg-oat',
        disabledReason && 'opacity-40',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/**
 * §5.13 badge: 22 px pill, `--t-micro`. The API colour is honoured only when white text on it
 * reaches 4.5:1; otherwise walnut on cream.
 */
export function Badge({ label, color }: { label: string; color?: string | null }) {
  const hex = normaliseHex(color);
  const useApiColour = hex !== null && contrastRatio('#ffffff', hex) >= AA_TEXT;
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center rounded-pill px-2.5 text-micro font-semibold uppercase',
        useApiColour ? 'text-white' : 'bg-cream text-walnut',
      )}
      style={useApiColour ? { backgroundColor: hex } : undefined}
    >
      {label}
    </span>
  );
}

type Status = 'success' | 'warning' | 'danger' | 'info';
const STATUS: Record<Status, string> = {
  success: 'text-success bg-success/10',
  warning: 'text-warning bg-warning/10',
  danger: 'text-danger bg-danger/10',
  info: 'text-info bg-info/10',
};

/** Stock and order status: colour plus a word, never colour alone. */
export function StatusPill({ status, children }: { status: Status; children: ReactNode }) {
  return (
    <span
      className={cn('inline-flex items-center rounded-sm px-2 py-0.5 text-small', STATUS[status])}
    >
      {children}
    </span>
  );
}
