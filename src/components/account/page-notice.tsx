'use client';

import { clsx } from 'clsx';
import { useEffect } from 'react';

const RESULT_PARAMS = ['welcome', 'signed', 'done', 'problem', 'field', 'max', 'wait', 'form'];

/**
 * Prompt 10 B4: a personal page's one-time result (a closed code the server put into words). It is
 * rendered by the server, so it shows without JavaScript; with it, the address drops the result
 * codes (a reload does not repeat them), and after sign-in the header's badges count the
 * customer's own cart and lists (D55).
 */
export function PageNotice({
  text,
  tone,
  signedIn = false,
}: {
  text: string | null;
  tone: 'done' | 'problem';
  signedIn?: boolean;
}) {
  useEffect(() => {
    if (signedIn) {
      void import('@/lib/shopper-hints').then(({ expectShopperData }) => expectShopperData());
    }
    const url = new URL(window.location.href);
    const before = url.search;
    for (const name of RESULT_PARAMS) url.searchParams.delete(name);
    if (url.search !== before) {
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
  }, [signedIn]);

  if (!text) return null;
  return (
    <p
      role={tone === 'problem' ? 'alert' : 'status'}
      data-page-notice={tone}
      className={clsx(
        'rounded-sm border-l-3 bg-cream px-4 py-3 text-body text-ink',
        tone === 'problem' ? 'border-danger' : 'border-success',
      )}
    >
      {text}
    </p>
  );
}
