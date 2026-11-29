'use client';

import { ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type LiHTMLAttributes,
  type ReactNode,
} from 'react';

import { Icon } from '@/components/ui/icon';
import { clsx as cn } from 'clsx';

const OPEN_DELAY = 150;
const CLOSE_GRACE = 300;

/** Data attributes for the item's `<li>` (the priority+ row marks its items with them). */
export type NavItemData = { [key: `data-${string}`]: string | number | boolean | undefined };

/**
 * §5.4 disclosure navigation (not `role="menu"`): a button with `aria-expanded` that shows a
 * server-rendered panel. Click toggles; on fine pointers hover intent opens (150 ms in, 300 ms
 * grace out); Escape and a click outside close; focus returns to the trigger. Not a focus trap.
 */
export function NavDisclosure({
  label,
  highlighted = false,
  placement = 'mega',
  align = 'start',
  itemData,
  children,
}: {
  label: string;
  highlighted?: boolean;
  /** `mega`: full width under the header bar; `list`: a small panel under the trigger. */
  placement?: 'mega' | 'list';
  /** A `list` panel's edge: under the trigger's start, or its end (the last item, "More"). */
  align?: 'start' | 'end';
  itemData?: NavItemData;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLLIElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const clear = () => window.clearTimeout(timer.current);
  const later = (next: boolean, delay: number) => {
    clear();
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };
  const finePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open, close]);

  useEffect(() => clear, []);

  return (
    <li
      ref={rootRef}
      {...(itemData as LiHTMLAttributes<HTMLLIElement>)}
      className={cn('shrink-0', placement === 'list' && 'relative')}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' && finePointer()) later(true, OPEN_DELAY);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' && finePointer()) later(false, CLOSE_GRACE);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          clear();
          setOpen((value) => !value);
        }}
        className={cn(
          'inline-flex h-11 items-center gap-1 rounded-pill px-3 text-body font-medium whitespace-nowrap transition-colors duration-(--d-1) hover:text-action',
          highlighted ? 'text-walnut' : 'text-ink',
          open && 'text-action',
        )}
      >
        {label}
        <span
          className={cn('transition-transform duration-(--d-2) ease-out', open && 'rotate-180')}
        >
          <Icon icon={ChevronDown} size={16} />
        </span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={cn(
          'z-40 animate-[cw-panel-in_var(--d-2)_var(--ease-out)]',
          placement === 'mega'
            ? 'absolute inset-x-0 top-full px-(--cw-gutter)'
            : cn('absolute top-full pt-2', align === 'end' ? 'right-0' : 'left-0'),
        )}
      >
        {children}
      </div>
    </li>
  );
}
