'use client';

import { useSyncExternalStore } from 'react';

const subscribe = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};
const isOffline = () => !navigator.onLine;
const onServer = () => false;

/** §8 offline: a persistent warning-tinted banner under the header until the connection returns. */
export function OfflineBanner() {
  const offline = useSyncExternalStore(subscribe, isOffline, onServer);
  if (!offline) return null;
  return (
    <div
      role="status"
      className="bg-warning/10 px-(--cw-gutter) py-3 text-center text-small text-warning"
    >
      You&rsquo;re offline. We&rsquo;ll carry on as soon as your connection is back.
    </div>
  );
}
