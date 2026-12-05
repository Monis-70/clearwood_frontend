import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { NO_WHATSAPP_ROUTES, showsWhatsApp } from './whatsapp';

/** 12A B (D67): one route list, and the layouts that carry it out. */
describe('where the floating WhatsApp button shows', () => {
  it('never in checkout, the account (its future cancel and close pages too) or tracking', () => {
    for (const pathname of [
      '/checkout',
      '/checkout/chk123/placed',
      '/account',
      '/account/login',
      '/account/orders/CW%2F2026-27%2F000123/cancel',
      '/account/close',
      '/track-order',
    ]) {
      expect(showsWhatsApp(pathname), pathname).toBe(false);
    }
  });

  it('everywhere else, including routes whose names only start the same way', () => {
    for (const pathname of ['/', '/cart', '/products/oak-bed', '/accounts', '/track-orders']) {
      expect(showsWhatsApp(pathname), pathname).toBe(true);
    }
  });

  it('every listed route has a layout that renders NoWhatsApp', () => {
    for (const route of NO_WHATSAPP_ROUTES) {
      const segments = route.split('/').filter(Boolean);
      const file = path.join(process.cwd(), 'src', 'app', '[device]', ...segments, 'layout.tsx');
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, 'utf8'), file).toMatch(/<NoWhatsApp \/>/);
    }
  });
});
