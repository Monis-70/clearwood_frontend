import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { LiveRegion, SkipLink } from '@/components/layout/a11y';
import { JsonLd } from '@/components/seo/structured-data';
import { SiteFooter } from '@/components/shell/footer';
import { SiteHeader } from '@/components/shell/header';
import { OfflineBanner } from '@/components/shell/offline-banner';
import { telHref, whatsappHref } from '@/components/shell/utility-bar';
import { WhatsAppButton } from '@/components/shell/whatsapp-button';
import { Toaster } from '@/components/ui/toast';
import { getSettings, readSettings } from '@/lib/data/settings';
import { getShellData, shopLinks } from '@/lib/data/shell';
import { DEVICES, isDevice } from '@/lib/device';
import { rootMetadata, siteStructuredData } from '@/lib/seo';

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
  const shell = await getShellData(device);
  const { settings } = shell;

  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink label="Skip to content" />
      <SiteHeader
        device={device}
        siteName={settings.name}
        announcement={shell.announcement}
        topBar={shell.topBar}
        main={shell.main}
        phone={settings.phone}
        whatsapp={settings.whatsapp}
        mobileNav={{
          menu: shell.mobile,
          topBar: shell.topBar,
          phone: settings.phone,
          phoneHref: settings.phone ? telHref(settings.phone) : null,
          whatsappHref: settings.whatsapp ? whatsappHref(settings.whatsapp) : null,
        }}
      />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <OfflineBanner />
        {children}
      </main>
      <SiteFooter
        settings={settings}
        shop={shopLinks(shell.main)}
        primaryName={shell.footerPrimaryName}
        primary={shell.footerPrimary}
        legal={shell.footerSecondary}
        stores={shell.stores}
        banner={shell.footerBanner}
      />
      <WhatsAppButton number={settings.whatsapp} siteName={settings.name} />
      <LiveRegion />
      <Toaster closeLabel="Dismiss" />
      <JsonLd data={siteStructuredData(settings)} />
    </div>
  );
}
