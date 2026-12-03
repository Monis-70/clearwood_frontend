/**
 * Prompt 08 A4: the last five searches made in this browser, shown when the search field is empty,
 * cleared by the shopper and never sent anywhere (RULES §8: a UI preference). The second module
 * allowed to touch localStorage (eslint), kept apart from `preferences.ts` because the shell
 * loads that one on every page and these belong to the search panel and the results page only.
 */
export const RECENT_SEARCHES_KEY = 'cw:recent-searches';
export const MAX_RECENT_SEARCHES = 5;
const MAX_SEARCH_LENGTH = 120;

/** The last searches made in this browser, most recent first. */
export function recentSearches(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY) ?? '[]');
    return Array.isArray(value)
      ? value
          .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
          .slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

/** Puts a search first (once, whatever its case) and keeps five; returns the new list. */
export function rememberSearch(query: string): string[] {
  const term = query.replace(/\s+/g, ' ').trim().slice(0, MAX_SEARCH_LENGTH).trim();
  if (!term) return recentSearches();
  const key = term.toLowerCase();
  const next = [term, ...recentSearches().filter((known) => known.toLowerCase() !== key)].slice(
    0,
    MAX_RECENT_SEARCHES,
  );
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Storage disabled: searching still works, it is just not remembered.
  }
  return next;
}

export function clearRecentSearches(): void {
  try {
    window.localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // Nothing was stored.
  }
}
