import type { Metadata } from 'next';

import type { CmsPage } from '@/lib/data/cms';
import { resolveImage } from '@/lib/media/resolve';
import { pageOpenGraph } from '@/lib/open-graph';
import { pagePath } from '@/lib/urls';

/**
 * A CMS page's SEO (Prompt 07, A5): the API's `seo.title` (the admin's SEO title, else the page
 * title) is used as written when it differs from the page title, else the site's title template
 * applies; the description falls back to the excerpt. The canonical is the page's own path unless
 * the admin set one on this site (a path or an absolute URL of the site); another host is ignored,
 * so a typo cannot hand the page's ranking away. `noIndex` keeps links followed, and never turns
 * indexing on where the site as a whole is not indexable (previews, local builds).
 */
export function cmsPageMetadata(
  page: Pick<CmsPage, 'slug' | 'title' | 'excerpt' | 'seo'>,
  options: { indexable: boolean; siteUrl: string; siteName: string | null },
): Metadata {
  const title =
    page.seo.title && page.seo.title !== page.title ? { absolute: page.seo.title } : page.title;
  const description = page.seo.description ?? page.excerpt ?? null;
  const og = resolveImage(page.seo.ogImage, { frame: 'natural', slot: 'og-image' });
  const canonical = canonicalFor(page, options.siteUrl);
  return {
    title,
    ...(description ? { description } : {}),
    keywords: page.seo.keywords ?? undefined,
    alternates: { canonical },
    // 14A Q5 (D90): always the page's own; `openGraph: undefined` used to drop every og tag.
    openGraph: pageOpenGraph({
      title: typeof title === 'string' ? title : title.absolute,
      description,
      path: canonical,
      siteName: options.siteName,
      image: og ? { url: og.src, width: og.width, height: og.height, alt: og.alt } : null,
    }),
    robots: page.seo.noIndex ? { index: false, follow: options.indexable } : undefined,
  };
}

function canonicalFor(page: Pick<CmsPage, 'slug' | 'seo'>, siteUrl: string): string {
  const own = pagePath(page.slug);
  const given = page.seo.canonicalUrl?.trim();
  if (!given) return own;
  if (/^\/(?![/\\])/.test(given)) return given;
  try {
    const url = new URL(given);
    return url.origin === new URL(siteUrl).origin ? `${url.pathname}${url.search}` : own;
  } catch {
    return own;
  }
}
