'use client';

import { useEffect } from 'react';

/**
 * BC-29: the account is gone, so this browser forgets what it knew of it, as at sign-out (D56):
 * the session's refresh time and the cart and wishlist counts. Recently viewed stays.
 */
export function SignedOutHere() {
  useEffect(() => {
    void import('@/lib/session/browser-session').then(({ noteSignedOut }) => noteSignedOut());
  }, []);
  return null;
}
