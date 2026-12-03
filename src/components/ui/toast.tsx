'use client';

import { X } from 'lucide-react';
import { useEffect, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';

import { IconButton } from './button';
import { Icon } from './icon';

/**
 * §5.15 minimal toasts: ink on porcelain, bottom-centre on mobile and bottom-left on desktop,
 * polite, dismissible, gone after 5 s. `toast()` can be called from any client code. The region
 * mounts itself on the first toast (Prompt 08, D47): no page pays for it in its initial
 * JavaScript, and the empty live region is on the page before its first message, so that message
 * is announced.
 */
interface ToastItem {
  id: number;
  message: string;
}

let items: ToastItem[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());
/** Long enough for the new live region to be in the accessibility tree before it speaks. */
const FIRST_TOAST_DELAY_MS = 150;
let mounted = false;

export function toast(message: string): void {
  const show = () => {
    items = [...items, { id: nextId++, message }].slice(-3);
    emit();
  };
  // No region yet (nothing rendered a Toaster): mount one, then speak into it.
  if (!mounted && listeners.size === 0 && typeof document !== 'undefined') {
    mounted = true;
    const host = document.createElement('div');
    document.body.append(host);
    createRoot(host).render(<Toaster closeLabel="Dismiss" />);
    window.setTimeout(show, FIRST_TOAST_DELAY_MS);
    return;
  }
  show();
}

function dismiss(id: number): void {
  items = items.filter((item) => item.id !== id);
  emit();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => items;
const NO_TOASTS: ToastItem[] = [];
const serverSnapshot = () => NO_TOASTS;

function ToastRow({ item, closeLabel }: { item: ToastItem; closeLabel: string }) {
  useEffect(() => {
    const timer = window.setTimeout(() => dismiss(item.id), 5000);
    return () => window.clearTimeout(timer);
  }, [item.id]);
  return (
    <li className="flex animate-[cw-panel-in_var(--d-2)_var(--ease-out)] items-center gap-2 rounded-md bg-porcelain py-2 pr-2 pl-4 text-small text-ink shadow-1">
      <span className="flex-1">{item.message}</span>
      <IconButton label={closeLabel} onClick={() => dismiss(item.id)}>
        <Icon icon={X} size={16} />
      </IconButton>
    </li>
  );
}

export function Toaster({ closeLabel }: { closeLabel: string }) {
  const list = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4 lg:justify-start lg:px-6"
    >
      <ul className="pointer-events-auto flex w-full max-w-sm flex-col gap-2">
        {list.map((item) => (
          <ToastRow key={item.id} item={item} closeLabel={closeLabel} />
        ))}
      </ul>
    </div>
  );
}
