import { LIVE_REGION_ID } from '@/components/layout/a11y';

/**
 * Announces a message through the page's single polite live region. Clearing first makes a
 * repeated message ("Added to cart" twice) be read again.
 */
export function announce(message: string): void {
  const region = typeof document === 'undefined' ? null : document.getElementById(LIVE_REGION_ID);
  if (!region) return;
  region.textContent = '';
  window.setTimeout(() => {
    region.textContent = message;
  }, 50);
}
