'use client';

import { clsx as cn } from 'clsx';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';

import { announce } from '@/lib/announce';
import { WISHLIST_PATH } from '@/lib/urls';

import type { Notice } from './cart-view';

const PREFIX = '/_cw/wishlist/';
const subscribeNever = () => () => undefined;

/**
 * Prompt 09 B5: `/wishlist`'s island. The lists are server HTML with real forms (they work
 * without JavaScript, PRG); with JavaScript a form runs in place (`runWishlistAction`), then the
 * server renders the lists again (`router.refresh`). It also keeps the wishlist hint and badge.
 */
export function WishlistActions({
  count,
  notice: initialNotice,
  children,
}: {
  /** Saved pieces across the lists, as the server read them. */
  count: number;
  notice: Notice | null;
  children: ReactNode;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState(initialNotice);
  const [busy, setBusy] = useState(false);
  // The lists come back from the server (`router.refresh`); once they have, a control the action
  // took away (a removed piece, Share replaced by the link) leaves the keyboard on the result.
  const [refreshing, startRefresh] = useTransition();
  const origin = useRef<HTMLElement | null>(null);
  const noticeRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const from = origin.current;
    if (!from || busy || refreshing) return;
    origin.current = null;
    if (!from.isConnected || document.activeElement === document.body) noticeRef.current?.focus();
  }, [busy, refreshing]);

  useEffect(() => {
    void import('@/lib/shopper-hints').then(({ WISHLIST_HINT, setCount }) =>
      setCount(WISHLIST_HINT, count),
    );
  }, [count]);
  useEffect(() => {
    if (window.location.search) {
      window.history.replaceState(
        window.history.state,
        '',
        `${WISHLIST_PATH}${window.location.hash}`,
      );
    }
  }, []);

  const onSubmit = async (event: FormEvent<HTMLDivElement>) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    const action = new URL(form.action, window.location.href).pathname;
    if (!action.startsWith(PREFIX)) return;
    event.preventDefault();
    if (busy) return;
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fields: Record<string, string> = {};
    new FormData(form).forEach((value, name) => {
      if (typeof value === 'string') fields[name] = value;
    });
    setBusy(true);
    try {
      const { runWishlistAction } = await import('@/lib/cart/runtime');
      const result = await runWishlistAction(action.slice(PREFIX.length), fields);
      setNotice({ tone: result.tone, text: result.message });
      announce(result.message);
      startRefresh(() => router.refresh());
    } finally {
      setBusy(false);
    }
  };

  return (
    // The forms inside are the controls; this only listens to their submit events.
    <div onSubmit={onSubmit} aria-busy={busy || undefined} data-wishlist-page="">
      {/* The result of the last action: `announce()` speaks it, so this is not a live region too. */}
      <p
        ref={noticeRef}
        tabIndex={-1}
        data-wishlist-notice={notice?.tone}
        className={cn(
          'mt-3 text-body outline-none',
          !notice && 'sr-only',
          notice?.tone === 'problem' ? 'text-danger' : 'text-success',
        )}
      >
        {notice?.text}
      </p>
      {children}
    </div>
  );
}

/** "Copy link" beside a shared list's address (the address itself is always visible). */
export function CopyLink({ href }: { href: string }) {
  const [copied, setCopied] = useState(false);
  // Nothing on the server or while hydrating: without JavaScript a copy button could not work.
  const ready = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  if (!ready) return null;
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(href).then(
          () => {
            setCopied(true);
            announce('Link copied');
          },
          () => announce('Select the link to copy it'),
        );
      }}
      className="min-h-11 text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft"
    >
      {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}
