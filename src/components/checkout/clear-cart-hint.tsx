'use client';

import { useEffect } from 'react';

import { CART_HINT, setCount } from '@/lib/shopper-hints';

/**
 * Prompt 11 decision 6: the order took the cart (the API converted it, F8), so this browser's cart
 * hint goes and every badge on the page says 0.
 */
export function ClearCartHint() {
  useEffect(() => {
    setCount(CART_HINT, 0);
  }, []);
  return null;
}
