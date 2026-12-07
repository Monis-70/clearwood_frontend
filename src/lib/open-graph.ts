import type { Metadata } from 'next';

/**
 * 14A Q5 (D90): a public page's own Open Graph (what a link shared on WhatsApp shows): its title,
 * description, address and, where it has one, its image. Next replaces the layout's `openGraph`
 * whole when a page sets one, so the site's name and locale come along. Relative URLs resolve
 * against `metadataBase` (the site URL, `rootMetadata` in `src/lib/seo.ts`).
 */
export function pageOpenGraph(page: {
  title: string;
  description?: string | null;
  path: string;
  siteName: string | null;
  type?: 'website' | 'article';
  image?: { url: string; width?: number; height?: number; alt?: string | null } | null;
}): NonNullable<Metadata['openGraph']> {
  return {
    type: page.type ?? 'website',
    siteName: page.siteName ?? undefined,
    locale: 'en_IN',
    title: page.title,
    description: page.description ?? undefined,
    url: page.path,
    ...(page.image
      ? {
          images: [
            {
              url: page.image.url,
              width: page.image.width,
              height: page.image.height,
              alt: page.image.alt || undefined,
            },
          ],
        }
      : {}),
  };
}
