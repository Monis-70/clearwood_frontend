import type { Metadata } from 'next';

import { DeviceShell } from '@/components/shell/device-shell';
import { NotFoundContent } from '@/components/shell/not-found-content';

export const metadata: Metadata = { title: 'Page not found' };

/**
 * Every URL no route matches (the proxy has already prefixed the device). Next renders this on
 * the server with a real 404; a catch-all page calling notFound() was served as a client-rendered
 * error shell under Cache Components. The desktop shell adapts to phones by CSS.
 */
export default function RootNotFound() {
  return (
    <DeviceShell device="desktop">
      <NotFoundContent />
    </DeviceShell>
  );
}
