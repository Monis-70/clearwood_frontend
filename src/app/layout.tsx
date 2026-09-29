import type { Metadata } from 'next';
import type { ReactNode } from 'react';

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
    <html lang="en-IN" style={fontStacks()}>
      <body>{children}</body>
    </html>
  );
}
