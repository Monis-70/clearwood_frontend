import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DeviceShell } from '@/components/shell/device-shell';
import { getSettings, readSettings } from '@/lib/data/settings';
import { DEVICES, isDevice } from '@/lib/device';
import { rootMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return rootMetadata(await getSettings().catch(() => readSettings(null)));
}

/**
 * Every page lives under the device segment that `src/proxy.ts` rewrites to, so each page is
 * prerendered once per device class and stays static (spike A10(b), DECISIONS D14).
 */
export function generateStaticParams() {
  return DEVICES.map((device) => ({ device }));
}

/**
 * The device is not URL data a shared App Shell could skip: the proxy chooses it, every link on a
 * page stays within it, and both values are prerendered. The shell therefore reads it directly,
 * and this segment opts out of the dev-only instant-shell validation (DECISIONS D14).
 */
export const instant = false;

export default async function DeviceLayout({ children, params }: LayoutProps<'/[device]'>) {
  const { device } = await params;
  if (!isDevice(device)) notFound();
  return <DeviceShell device={device}>{children}</DeviceShell>;
}
