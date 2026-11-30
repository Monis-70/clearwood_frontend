/**
 * Small POSTs that must survive the page being left (the product view beacon, lead decision 2):
 * `navigator.sendBeacon`, else a `keepalive` fetch. Fire and forget: the answer (including a 429
 * from the backend's `product-view` limiter) is never read.
 */
export function sendBeacon(url: string, body: unknown): void {
  const payload = new Blob([JSON.stringify(body)], { type: 'application/json' });
  try {
    if (typeof navigator.sendBeacon === 'function' && navigator.sendBeacon(url, payload)) return;
  } catch {
    // Fall through to fetch.
  }
  fetch(url, { method: 'POST', body: payload, keepalive: true }).catch(() => undefined);
}
