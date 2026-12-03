import type { ReactNode } from 'react';

import { EnquiryContactProvider } from '@/components/enquiry/enquiry-contact';
import { LiveRegion, SkipLink } from '@/components/layout/a11y';
import { CardInteractions } from '@/components/product/card-interactions';
import { JsonLd } from '@/components/seo/structured-data';
import { Toaster } from '@/components/ui/toast';
import { getShellData, shopLinks } from '@/lib/data/shell';
import type { Device } from '@/lib/device';
import { siteStructuredData } from '@/lib/seo';

import { SiteFooter } from './footer';
import { SiteHeader } from './header';
import { OfflineBanner } from './offline-banner';
import { telHref, whatsappHref } from './utility-bar';
import { WhatsAppButton } from './whatsapp-button';

/**
 * The frame every page renders in: header, the `main` landmark, footer and the site-wide islands.
 * Shared by the device layout and the root not-found page, so a 404 keeps the full shell.
 */
export async function DeviceShell({ device, children }: { device: Device; children: ReactNode }) {
  const shell = await getShellData(device);
  const { settings } = shell;

  return (
    <EnquiryContactProvider
      value={{
        phone: settings.phone,
        phoneHref: settings.phone ? telHref(settings.phone) : null,
        hours: settings.businessHours,
      }}
    >
      {/* `data-fab`: the floating WhatsApp button is on the page (globals.css keeps its lane clear). */}
      <div className="flex min-h-dvh flex-col" data-fab={settings.whatsapp ? '' : undefined}>
        <SkipLink label="Skip to content" />
        <SiteHeader
          device={device}
          siteName={settings.name}
          announcement={shell.announcement}
          topBar={shell.topBar}
          main={shell.main}
          counts={shell.counts}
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
        <CardInteractions />
        <LiveRegion />
        <Toaster closeLabel="Dismiss" />
        <JsonLd data={siteStructuredData(settings)} />
      </div>
    </EnquiryContactProvider>
  );
}
