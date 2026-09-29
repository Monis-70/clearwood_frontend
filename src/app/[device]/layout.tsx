import { notFound } from 'next/navigation';

import { DEVICES, isDevice } from '@/lib/device';

/**
 * Every page lives under the device segment that `src/proxy.ts` rewrites to, so each page is
 * prerendered once per device class and stays static (spike A10(b), DECISIONS D14).
 */
export function generateStaticParams() {
  return DEVICES.map((device) => ({ device }));
}

export default async function DeviceLayout({ children, params }: LayoutProps<'/[device]'>) {
  const { device } = await params;
  if (!isDevice(device)) notFound();
  return children;
}
