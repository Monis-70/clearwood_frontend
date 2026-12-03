'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { rememberSearch } from '@/lib/recent-searches';

/**
 * The expanded terms and the matched categories, collections and brands come only from page 1's
 * `GET /search` (D47). "Show more" renders the next pages without calling it (`children` is then
 * null), so what is on screen stays while the query is the same: nothing above the grid moves.
 */
export function KeepWhileQuery({ query, children }: { query: string; children: ReactNode }) {
  const [kept, setKept] = useState({ query, children });
  if (children != null && (kept.query !== query || kept.children !== children)) {
    setKept({ query, children });
  }
  if (children != null) return children;
  return kept.query === query ? kept.children : null;
}

/** A search reached without the header's field (a GET form, a shared link) is remembered too. */
export function RememberSearch({ query }: { query: string }) {
  useEffect(() => {
    rememberSearch(query);
  }, [query]);
  return null;
}
