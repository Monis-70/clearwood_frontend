import type { Metadata } from 'next';
import Link from 'next/link';

import { CmsBlocks } from '@/components/cms/cms-blocks';
import { CategoryCard, CategoryTile } from '@/components/catalog/category-tile';
import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { Rail } from '@/components/layout/rail';
import { Section } from '@/components/layout/section';
import { ProductRail } from '@/components/product/product-rail';
import { buttonClasses } from '@/components/ui/button';
import { isSubstantive } from '@/lib/cms/blocks';
import { getBestSellers, getNewArrivals, getRootCategories } from '@/lib/data/catalog';
import { getCmsHome } from '@/lib/data/cms';
import { getMenu } from '@/lib/data/navigation';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { isDevice } from '@/lib/device';
import { devWarn } from '@/lib/log';
import { megaLayout, toNavEntries } from '@/lib/navigation';
import { pageOpenGraph } from '@/lib/open-graph';

const RAIL_SIZE = 8;

/** 03B T4: the headline's size follows its length, so a long one stays within 4 lines on a phone. */
function headlineSize(text: string): string {
  if (text.length <= 40) return 'text-display';
  if (text.length <= 80) return 'text-display-l';
  return 'text-display-m';
}

async function soft<T>(what: string, read: Promise<T>, fallback: T): Promise<T> {
  try {
    return await read;
  } catch {
    devWarn(`home: ${what} could not be loaded; the section is hidden.`);
    return fallback;
  }
}

export async function generateMetadata({ params }: PageProps<'/[device]'>): Promise<Metadata> {
  const { device } = await params;
  const [home, settings] = await Promise.all([
    isDevice(device) ? soft('home', getCmsHome(device), null) : null,
    getSettings(),
  ]);
  const description = home?.seo.description ?? settings.description;
  return {
    title: home?.seo.title ? { absolute: home.seo.title } : undefined,
    ...(home?.seo.description ? { description: home.seo.description } : {}),
    alternates: { canonical: '/' },
    openGraph: pageOpenGraph({
      title: home?.seo.title ?? settings.name ?? '',
      description,
      path: '/',
      siteName: settings.name,
    }),
  };
}

/**
 * Prompt 07, lead decision 1: the CMS home when any of its blocks renders something (in the
 * admin's order, on the server; the first hero slide is the one priority image), otherwise the
 * fallback below, unchanged. One `h1`: the home page's title, for screen readers, above the blocks.
 * No `loading.tsx` (as for every content page, D28): its Suspense fallback put the whole home in a
 * hidden chunk that only JavaScript reveals, so without it a shopper saw the skeleton forever.
 */
export default async function HomePage({ params }: PageProps<'/[device]'>) {
  const { device } = await params;
  const safeDevice = isDevice(device) ? device : 'desktop';
  const home = await orUnavailable(getCmsHome(safeDevice), 'home content');
  if (home !== UNAVAILABLE && home && home.blocks.some(isSubstantive)) {
    return (
      <>
        <h1 className="sr-only">{home.title}</h1>
        <CmsBlocks blocks={home.blocks} />
      </>
    );
  }
  return (
    <FallbackHome
      description={home === UNAVAILABLE ? null : (home?.seo.description ?? null)}
      contentFailed={home === UNAVAILABLE}
    />
  );
}

/**
 * B13 as amended by 03B T4: the PAGE_BLUEPRINTS §3b fallback, shorter. A two-column hero carries
 * the selling points (no separate "Why" section), categories are text cards until one has an image
 * (D22), and both product sections are one-row rails. Every section hides itself when its
 * data is empty; nothing is invented.
 */
async function FallbackHome({
  description,
  contentFailed,
}: {
  description: string | null;
  contentFailed: boolean;
}) {
  const [settings, rootRead, arrivalsRead, sellersRead, mainRead] = await Promise.all([
    getSettings(),
    orUnavailable(getRootCategories(), 'categories'),
    orUnavailable(getNewArrivals(RAIL_SIZE), 'new arrivals'),
    orUnavailable(getBestSellers(RAIL_SIZE), 'best sellers'),
    orUnavailable(getMenu('MAIN'), 'menu'),
  ]);
  const failed =
    contentFailed ||
    [rootRead, arrivalsRead, sellersRead, mainRead].some((read) => read === UNAVAILABLE);
  const categories = rootRead === UNAVAILABLE ? [] : rootRead;
  const newArrivals = arrivalsRead === UNAVAILABLE ? [] : arrivalsRead;
  const bestSellers = sellersRead === UNAVAILABLE ? [] : sellersRead;
  const main = mainRead === UNAVAILABLE ? null : mainRead;

  const items = toNavEntries(main?.items);
  const mega = items.find((item) => item.children.some((child) => child.children.length > 0));
  const allProducts = mega ? (megaLayout(mega).pinned.find((entry) => entry.href) ?? null) : null;
  const enquiry = items.find((item) => item.leadFormKey !== null) ?? null;
  const newArrivalsLink =
    items.find((item) => item.highlighted && item.href && item.children.length === 0) ?? null;
  const monogram = settings.name?.charAt(0) ?? null;
  const headline = description ?? settings.description ?? settings.name;
  const usp = settings.uspLines;
  // New Arrivals has its own rail below and a SERVICE root opens an enquiry: neither is a shelf.
  const shelves = categories.filter(
    (category) => category.kind !== 'NEW_ARRIVALS' && category.kind !== 'SERVICE',
  );
  // Tiles as soon as one category has an image; the others keep their typographic tile (D22).
  const someCategoryHasImage = shelves.some((category) => category.iconMedia !== null);
  // 14A Q6 (D88): with the API down nothing above has anything to show; say so, never a blank page.
  if (
    failed &&
    !headline &&
    shelves.length === 0 &&
    newArrivals.length === 0 &&
    bestSellers.length === 0
  ) {
    return <PageUnavailable what="the shop" retry="/" />;
  }

  return (
    <>
      <section aria-labelledby="home-hero" className="bg-bg-alt py-(--cw-section-hero-y)">
        <Container className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-center lg:gap-16">
          <div>
            <h1
              id="home-hero"
              className={`font-display text-ink ${headline ? headlineSize(headline) : ''}`}
            >
              {headline}
            </h1>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {allProducts?.href ? (
                <Link
                  href={allProducts.href}
                  prefetch={false}
                  className={buttonClasses({ variant: 'primary' })}
                >
                  Shop all furniture
                </Link>
              ) : null}
              {enquiry?.leadFormKey ? (
                <EnquiryButton
                  formKey={enquiry.leadFormKey}
                  title={enquiry.label}
                  className={buttonClasses({ variant: 'secondary' })}
                >
                  Enquire now
                </EnquiryButton>
              ) : null}
            </div>
          </div>
          {usp.length > 0 ? (
            <ol
              aria-label={settings.name ? `Why ${settings.name}` : 'Why us'}
              className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-1 lg:gap-y-0 lg:divide-y lg:divide-walnut/25"
            >
              {usp.map((line, index) => (
                <li key={line} className="flex items-baseline gap-2 lg:gap-5 lg:py-4">
                  <span aria-hidden="true" className="font-display text-h4 text-walnut tabular">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="text-small text-ink lg:text-body">{line}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </Container>
      </section>

      {shelves.length > 0 ? (
        <Section id="home-categories" title="Shop by category" width="wide">
          {someCategoryHasImage ? (
            <Rail label="Categories">
              {shelves.map((category) => (
                <li
                  key={category.id}
                  className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-3*var(--cw-grid-gap))/4.5)]"
                >
                  <CategoryTile category={category} />
                </li>
              ))}
            </Rail>
          ) : (
            <ul className="grid grid-cols-2 gap-(--cw-grid-gap) md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {shelves.map((category) => (
                <li key={category.id}>
                  <CategoryCard category={category} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      ) : null}

      {newArrivals.length > 0 ? (
        <Section
          id="home-new"
          title="New arrivals"
          width="wide"
          action={
            newArrivalsLink?.href ? (
              <Link
                href={newArrivalsLink.href}
                prefetch={false}
                className={buttonClasses({ variant: 'tertiary' })}
              >
                View all
              </Link>
            ) : null
          }
        >
          <ProductRail
            label="New arrivals"
            cards={newArrivals}
            showSavings={settings.showSavingsBadge}
            monogram={monogram}
          />
        </Section>
      ) : null}

      {bestSellers.length > 0 ? (
        <Section id="home-best" title="Best sellers" width="wide">
          <ProductRail
            label="Best sellers"
            cards={bestSellers}
            showSavings={settings.showSavingsBadge}
            monogram={monogram}
          />
        </Section>
      ) : null}
    </>
  );
}
