import 'server-only';

import type { Metadata } from 'next';

import { config } from '@/lib/config';
import { isLoopbackOrigin } from '@/lib/config/env';
import type { SiteSettings } from '@/lib/data/settings';

/** Only the real production site is indexable; previews and local builds say noindex (B12). */
export function isIndexable(): boolean {
  return config.env === 'production' && !config.previewTools && !isLoopbackOrigin(config.siteUrl);
}

/** B12 root metadata: every value from the admin's settings; no og:image until OG media resolves. */
export function rootMetadata(settings: SiteSettings): Metadata {
  const name = settings.name ?? undefined;
  const description = settings.description ?? undefined;
  const indexable = isIndexable();
  return {
    metadataBase: new URL(config.siteUrl),
    title: { template: settings.titleTemplate ?? '%s', default: name ?? '' },
    description,
    applicationName: name,
    openGraph: { type: 'website', siteName: name, locale: 'en_IN', title: name, description },
    robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  };
}

/** 14A Q6 (D88): a page whose content the API could not give is never indexed as that page. */
export const UNAVAILABLE_METADATA: Metadata = {
  title: 'We couldn’t load this page',
  robots: { index: false, follow: true },
};

/** Organization + WebSite (with a SearchAction) JSON-LD from settings. */
export function siteStructuredData(settings: SiteSettings): Record<string, unknown> {
  const site = config.siteUrl;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${site}/#organization`,
        name: settings.name ?? undefined,
        url: site,
        email: settings.email ?? undefined,
        telephone: settings.phone ?? undefined,
        address: settings.address ?? undefined,
        sameAs: settings.social.map((social) => social.url),
      },
      {
        '@type': 'WebSite',
        '@id': `${site}/#website`,
        name: settings.name ?? undefined,
        url: site,
        inLanguage: 'en-IN',
        publisher: { '@id': `${site}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: { '@type': 'EntryPoint', urlTemplate: `${site}/search?q={search_term_string}` },
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  };
}
