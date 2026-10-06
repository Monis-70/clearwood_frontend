import type { Metadata } from 'next';

import { DeviceShell } from '@/components/shell/device-shell';
import { NotFoundContent } from '@/components/shell/not-found-content';
import { PRE_PAINT_SCRIPT } from '@/lib/preferences';

import { fontStacks } from './fonts';
import './fonts/rupee.css';
import './globals.css';

export const metadata: Metadata = { title: 'Page not found', icons: { icon: 'data:,' } };

/**
 * Every URL no route matches (the proxy has already prefixed the device), rendered on the server
 * with a real 404 (DECISIONS D21). A root not-found.tsx would be embedded in every page's RSC
 * payload, and a catch-all calling notFound() is served as a client-rendered error shell under
 * Cache Components. It bypasses the root layout, so it repeats its document, fonts and styles.
 * The desktop shell adapts to phones by CSS.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en-IN" style={fontStacks()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body>
        <DeviceShell device="desktop">
          <NotFoundContent />
        </DeviceShell>
      </body>
    </html>
  );
}
