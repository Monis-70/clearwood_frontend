/**
 * Browser-side preferences: with `recent-searches.ts`, the only modules allowed to touch
 * localStorage (eslint). Here: the announcement dismissal, applied before first paint by
 * `PRE_PAINT_SCRIPT`, and the delivery pincode (RULES §8 allows it: a UI preference, never
 * personal data beyond the PIN). The recent searches live apart: the shell loads this module on
 * every page, and they belong to the search panel and the results page only.
 */
export const ANNOUNCEMENT_KEY = 'cw:announcement-dismissed';
export const PINCODE_KEY = 'cw:pincode';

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
