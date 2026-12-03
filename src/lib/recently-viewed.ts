/**
 * Prompt 09 A4 (lead decision 8): the product pages viewed in this browser, most recent first,
 * once each, at most 12. Slugs only (the API's public product address), never sent anywhere but
 * to ask for their cards. Its own module, never imported by the shell: the header's lazy wiring
 * records a product page and draws the rail.
 */
export const RECENTLY_VIEWED_KEY = 'cw:recently-viewed';
export const MAX_RECENTLY_VIEWED = 12;
const SLUG = /^[a-z0-9][a-z0-9-]{0,190}$/;

export function recentlyViewed(): string[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(RECENTLY_VIEWED_KEY) ?? '[]');
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter((slug): slug is string => typeof slug === 'string' && SLUG.test(slug)),
          ),
        ].slice(0, MAX_RECENTLY_VIEWED)
      : [];
  } catch {
    return [];
  }
}

/** Puts a product first; returns the list as it was before (what the rail shows). */
export function rememberViewed(slug: string): string[] {
  const before = recentlyViewed();
  if (!SLUG.test(slug)) return before;
  const next = [slug, ...before.filter((known) => known !== slug)].slice(0, MAX_RECENTLY_VIEWED);
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(next));
  } catch {
    // Storage disabled: nothing is remembered.
  }
  return before;
}
