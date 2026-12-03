/**
 * Browser-side preferences: the ONLY module allowed to touch localStorage (eslint). Today that is
 * the announcement dismissal, applied before first paint by `PRE_PAINT_SCRIPT`, the delivery
 * pincode (RULES §8 allows it: a UI preference, never personal data beyond the PIN) and the last
 * five searches (Prompt 08: shown in the search field, cleared by the shopper, never sent).
 */
export const ANNOUNCEMENT_KEY = 'cw:announcement-dismissed';
export const PINCODE_KEY = 'cw:pincode';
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

export function rememberedPincode(): string | null {
  try {
    return window.localStorage.getItem(PINCODE_KEY);
  } catch {
    return null;
  }
}

export function rememberPincode(pincode: string): void {
  try {
    window.localStorage.setItem(PINCODE_KEY, pincode);
  } catch {
    // Storage disabled: the check still works, it is just not remembered.
  }
}

export function dismissAnnouncement(id: string): void {
  try {
    window.localStorage.setItem(ANNOUNCEMENT_KEY, id);
  } catch {
    // Private mode or storage disabled: the bar simply hides for this page view.
  }
  document.documentElement.setAttribute('data-announcement-dismissed', id);
}

/**
 * Runs in <head> before the body paints (DESIGN_LANGUAGE §5.1, B5):
 * 1. marks `html.js`, so progressive enhancements (image fade-in) never hide content without JS;
 * 2. applies a stored announcement dismissal, so the bar never appears and then vanishes;
 * 3. fades each `img[data-fade]` in once it has decoded (one capture listener, no island).
 */
export const PRE_PAINT_SCRIPT = `(function(){var d=document.documentElement;d.classList.add('js');try{var a=localStorage.getItem('${ANNOUNCEMENT_KEY}');if(a)d.setAttribute('data-announcement-dismissed',a)}catch(e){}function done(t){t.setAttribute('data-loaded','')}document.addEventListener('load',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.hasAttribute('data-fade')){(t.decode?t.decode():Promise.resolve()).then(function(){done(t)},function(){done(t)})}},true);document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.hasAttribute('data-fade'))done(t)},true)})();`;
