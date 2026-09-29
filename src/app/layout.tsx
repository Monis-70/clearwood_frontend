import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { PRE_PAINT_SCRIPT } from '@/lib/preferences';

import { fontStacks } from './fonts';
import './fonts/rupee.css';
import './globals.css';

export const metadata: Metadata = {
  // No favicon exists yet (MEDIA_BRIEF: the owner supplies SVG + ICO). An empty icon stops the
  // browser's automatic /favicon.ico request, which would otherwise 404 on every page.
  icons: { icon: 'data:,' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" style={fontStacks()} suppressHydrationWarning>
      <head>
        {/* Pre-paint: html.js, the announcement dismissal, image fade-in (src/lib/preferences.ts). */}
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
