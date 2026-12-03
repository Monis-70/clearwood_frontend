'use client';

import { X } from 'lucide-react';
import { Dialog as Radix } from 'radix-ui';
import { useRef, type ReactNode } from 'react';

import { clsx as cn } from 'clsx';

import { IconButton } from './button';
import { Icon } from './icon';

export const OVERLAY =
  'fixed inset-0 z-40 bg-[rgba(30,26,22,0.48)] data-[state=open]:animate-[cw-fade-in_var(--d-2)_var(--ease-out)]';

/**
 * Our overlays are opened by buttons outside Radix (often after a lazy import), so Radix has no
 * trigger to return focus to. Remember whatever had focus when the overlay opened, and return it.
 */
export function useReturnFocus() {
  const previous = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      previous.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      previous.current?.focus();
    },
  };
}

/**
 * §5.14 dialog: porcelain, --r-md, --cw-shadow-2, max 560 px, labelled by its heading, focus
 * trapped and returned, Escape closes, scroll locked without a shift. Import it lazily.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  closeLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  closeLabel: string;
  children: ReactNode;
}) {
  const focus = useReturnFocus();
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={OVERLAY} />
        <Radix.Content
          {...focus}
          className={cn(
            'fixed top-1/2 left-1/2 z-50 max-h-[min(92dvh,860px)] w-[min(560px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2',
            'overflow-y-auto rounded-md bg-porcelain p-6 shadow-2 sm:p-8',
            'data-[state=open]:animate-[cw-dialog-in_var(--d-2)_var(--ease-out)]',
          )}
        >
          <div className="mb-5 flex items-start justify-between gap-4">
            <Radix.Title className="font-display text-h3 text-ink">{title}</Radix.Title>
            <Radix.Close asChild>
              <IconButton label={closeLabel} className="-mt-2 -mr-2">
                <Icon icon={X} size={20} />
              </IconButton>
            </Radix.Close>
          </div>
          {description ? (
            <Radix.Description className="mb-5 text-body text-ink-soft">
              {description}
            </Radix.Description>
          ) : (
            <Radix.Description className="sr-only">{title}</Radix.Description>
          )}
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

type Side = 'left' | 'right' | 'bottom';

const PANEL: Record<Side, string> = {
  left: 'inset-y-0 left-0 h-dvh w-[88vw] max-w-[400px] rounded-r-md data-[state=open]:animate-[cw-drawer-left_var(--d-3)_var(--ease-out)]',
  right:
    'inset-y-0 right-0 h-dvh w-[88vw] max-w-[400px] rounded-l-md data-[state=open]:animate-[cw-drawer-right_var(--d-3)_var(--ease-out)]',
  bottom:
    'inset-x-0 bottom-0 h-[min(88dvh,720px)] rounded-t-md data-[state=open]:animate-[cw-sheet-up_var(--d-3)_var(--ease-out)]',
};

/** §5.14 drawer / bottom sheet, same tokens, safe areas honoured. Import it lazily. */
export function Drawer({
  open,
  onOpenChange,
  side = 'left',
  title,
  hideTitle = false,
  closeLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  side?: Side;
  title: string;
  hideTitle?: boolean;
  closeLabel: string;
  children: ReactNode;
}) {
  const focus = useReturnFocus();
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className={OVERLAY} />
        <Radix.Content
          {...focus}
          className={cn(
            'fixed z-50 flex flex-col overflow-hidden bg-porcelain shadow-2',
            'pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]',
            PANEL[side],
          )}
        >
          <div className="flex min-h-15 items-center justify-between gap-4 border-b border-line px-4">
            <Radix.Title className={cn('text-h4 font-semibold text-ink', hideTitle && 'sr-only')}>
              {title}
            </Radix.Title>
            <Radix.Close asChild>
              <IconButton label={closeLabel}>
                <Icon icon={X} size={24} />
              </IconButton>
            </Radix.Close>
          </div>
          <Radix.Description className="sr-only">{title}</Radix.Description>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
