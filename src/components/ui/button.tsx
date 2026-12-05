import type { ButtonHTMLAttributes, MouseEvent, ReactNode } from 'react';

import { announce } from '@/lib/announce';
import { clsx as cn } from 'clsx';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'quiet' | 'destructive';
export type ButtonSize = 'default' | 'compact' | 'chip';

const BASE =
  'relative inline-flex select-none items-center justify-center gap-2 rounded-pill font-medium whitespace-nowrap ' +
  'transition-[color,background-color,text-decoration-color,transform] duration-(--d-1) ease-out ' +
  'active:scale-[0.98] aria-disabled:opacity-50 aria-disabled:active:scale-100 data-[loading]:cursor-progress';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-action text-on-action hover:bg-action-hover aria-disabled:hover:bg-action',
  secondary: 'border border-ink text-ink hover:bg-ink/6 aria-disabled:hover:bg-transparent',
  tertiary:
    'rounded-none px-0 text-action underline decoration-transparent decoration-1 underline-offset-4 hover:decoration-current',
  quiet: 'bg-cream text-ink hover:bg-oat aria-disabled:hover:bg-cream',
  destructive:
    'border border-danger text-danger hover:bg-danger/8 aria-disabled:hover:bg-transparent',
};

/**
 * On a panel in the admin's own colours (a banner whose pair passed AA), which sets
 * `--cw-panel-bg` and `--cw-panel-fg`: the buttons are drawn in those two colours, so they stay
 * readable on any background the admin picks.
 */
const ON_PANEL: Partial<Record<ButtonVariant, string>> = {
  primary: 'bg-(--cw-panel-fg) text-(--cw-panel-bg) hover:opacity-90',
  secondary: 'border border-current text-current hover:bg-current/10',
  tertiary:
    'rounded-none px-0 text-current underline decoration-1 underline-offset-4 hover:decoration-2',
};

const SIZE: Record<ButtonSize, string> = {
  default: 'min-h-13 px-6 text-body',
  compact: 'min-h-11 px-5 text-body',
  // 36 px to the eye, a 44 px touch target (`cw-hit`, 12A C): chips wrap 8 px apart.
  chip: 'cw-hit min-h-9 px-3.5 text-small',
};

/** §5.11 classes, for links that look like buttons. */
export function buttonClasses({
  variant = 'primary',
  size = 'default',
  tone = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** `panel`: on an admin-coloured panel (see ON_PANEL); other variants ignore it. */
  tone?: 'default' | 'panel';
  className?: string;
} = {}): string {
  return cn(
    BASE,
    (tone === 'panel' ? ON_PANEL[variant] : undefined) ?? VARIANT[variant],
    variant === 'tertiary' ? 'min-h-11 text-body' : SIZE[size],
    className,
  );
}

/** Inline text links in body copy. */
export const textLinkClasses =
  'text-action underline decoration-1 underline-offset-4 transition-colors duration-(--d-1) hover:text-action-hover';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Label replaced by a spinner, width kept, `aria-busy`. */
  loading?: boolean;
  /** Focusable but inert; activation announces why (§5.11). */
  disabledReason?: string;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'default',
  loading = false,
  disabledReason,
  className,
  type = 'button',
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const inert = Boolean(disabledReason) || loading;
  const handleClick = onClick
    ? (event: MouseEvent<HTMLButtonElement>) => {
        if (inert) {
          event.preventDefault();
          if (disabledReason) announce(disabledReason);
          return;
        }
        onClick(event);
      }
    : undefined;
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      aria-disabled={disabledReason ? true : undefined}
      aria-busy={loading || undefined}
      data-loading={loading ? '' : undefined}
      title={disabledReason}
      onClick={handleClick}
      {...rest}
    >
      <span className={cn('inline-flex items-center gap-2', loading && 'opacity-0')}>
        {children}
      </span>
      {loading ? (
        <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <span className="size-5 animate-spin rounded-pill border-2 border-current border-r-transparent" />
        </span>
      ) : null}
    </button>
  );
}

/** Icon-only control: always 44 × 44 and always named (§1.6). */
export function IconButton({
  label,
  tone = 'ink',
  className,
  type = 'button',
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
  label: string;
  /** `inherit` takes the surrounding text colour (on an announcement's own colours). */
  tone?: 'ink' | 'inherit';
  children: ReactNode;
}) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-pill transition-colors duration-(--d-1)',
        tone === 'ink' ? 'text-ink hover:bg-ink/6' : 'text-current hover:bg-current/10',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
