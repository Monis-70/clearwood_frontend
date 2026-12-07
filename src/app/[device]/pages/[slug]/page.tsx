import type { Metadata } from 'next';

import { CmsBlocks } from '@/components/cms/cms-blocks';
import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { renders } from '@/lib/cms/blocks';
import { cmsPageMetadata } from '@/lib/cms/seo';
import { config } from '@/lib/config';
import { getCmsPage } from '@/lib/data/cms';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { isDevice } from '@/lib/device';
import { formatDate } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';
import { isIndexable, UNAVAILABLE_METADATA } from '@/lib/seo';
import { pagePath } from '@/lib/urls';

/**
 * Prompt 07: a CMS page at the root (`/{slug}`), rewritten here by the proxy only when the page is
 * live (D27); the page blocks on its data instead of streaming, so it works without JavaScript
 * (D28). The header shows the title, the excerpt and the page's own hero image, unless the page
 * opens with a hero slider; POLICY pages read as documents, with the date they last changed.
 */
export const instant = false;

const deviceOf = (device: string) => (isDevice(device) ? device : 'desktop');

export async function generateMetadata({
  params,
}: PageProps<'/[device]/pages/[slug]'>): Promise<Metadata> {
  const { device, slug } = await params;
  const [page, settings] = await Promise.all([
    orUnavailable(getCmsPage(slug, deviceOf(device)), 'page'),
    getSettings(),
  ]);
  if (page === UNAVAILABLE) return UNAVAILABLE_METADATA;
  return page
    ? cmsPageMetadata(page, {
        indexable: isIndexable(),
        siteUrl: config.siteUrl,
        siteName: settings.name,
      })
    : {};
}

export default async function CmsPageRoute({ params }: PageProps<'/[device]/pages/[slug]'>) {
  const { device, slug } = await params;
  const page = await orUnavailable(getCmsPage(slug, deviceOf(device)), 'page');
  if (page === UNAVAILABLE) return <PageUnavailable what="this page" retry={pagePath(slug)} />;
  if (!page) return <NotFoundPage />;

  const opensWithHero = page.blocks.find(renders)?.type === 'HERO_SLIDER';
  const policy = page.type === 'POLICY';
  const hero = opensWithHero
    ? null
    : resolveImage(page.heroMedia, {
        frame: 21 / 9,
        slot: 'page-hero',
        crop: true,
        lqip: true,
        alt: '',
      });

  return (
    <>
      {opensWithHero ? (
        <h1 className="sr-only">{page.title}</h1>
      ) : (
        <header className="pt-6 pb-(--cw-section-y)">
          <Container>
            <Breadcrumbs
              trail={[
                { name: 'Home', path: '/' },
                { name: page.title, path: pagePath(page.slug) },
              ]}
            />
            <div className="mt-6 max-w-(--cw-prose)">
              <h1 className="font-display text-h1 text-ink">{page.title}</h1>
              {page.excerpt ? (
                <p className="mt-4 text-body-lg text-ink-soft">{page.excerpt}</p>
              ) : null}
              {policy && page.updatedAt ? (
                <p className="mt-4 text-small text-ink-soft">
                  Last updated <time dateTime={page.updatedAt}>{formatDate(page.updatedAt)}</time>
                </p>
              ) : null}
            </div>
          </Container>
          {hero ? (
            <Container width="wide" className="mt-8">
              <div className="relative aspect-[21/9] overflow-hidden rounded-md bg-oat">
                <ResponsiveImage
                  image={hero}
                  slot="hero"
                  priority
                  alt=""
                  className="absolute inset-0 size-full"
                />
              </div>
            </Container>
          ) : null}
        </header>
      )}
      <div
        data-cms-page={page.type}
        // Under a page header the first block needs no top padding of its own.
        className={opensWithHero ? undefined : '[&>[data-block]:first-child]:pt-0'}
      >
        <CmsBlocks blocks={page.blocks} priority={!hero} pageTitle={page.title} />
      </div>
    </>
  );
}
