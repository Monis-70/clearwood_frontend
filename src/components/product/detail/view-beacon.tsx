'use client';

import { useEffect, useRef } from 'react';

import { sendBeacon } from '@/lib/api/beacon';

/**
 * Counts one product view per page view (`POST …/view`, no session id: nothing is stored in the
 * browser for it). The ref keeps React's development double-run to one beacon.
 */
export function ViewBeacon({ url, variantId }: { url: string; variantId: string | null }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    sendBeacon(url, variantId ? { variantId } : {});
  }, [url, variantId]);
  return null;
}
