import type { Metadata } from 'next';
import Link from 'next/link';

import { CategoryTile } from '@/components/catalog/category-tile';
import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Container } from '@/components/layout/container';
import { Rail } from '@/components/layout/rail';
import { Section } from '@/components/layout/section';
import { ProductGrid } from '@/components/product/product-card';
import { buttonClasses } from '@/components/ui/button';
import { getBestSellers, getNewArrivals, getRootCategories } from '@/lib/data/catalog';
import { getHomeSummary } from '@/lib/data/content';
import { getMenu } from '@/lib/data/navigation';
import { getSettings } from '@/lib/data/settings';
import { isDevice } from '@/lib/device';
import { devWarn } from '@/lib/log';
import { megaLayout, toNavEntries } from '@/lib/navigation';

const RAIL_SIZE = 8;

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
  const home = isDevice(device) ? await soft('home', getHomeSummary(device), null) : null;
  return {
    title: home?.title ? { absolute: home.title } : undefined,
    description: home?.description ?? undefined,
    alternates: { canonical: '/' },
  };
}

/**
 * B13: the PAGE_BLUEPRINTS §3b fallback, only what this foundation can power: the typographic
 * hero, Shop by category, New arrivals, Why us, Best sellers. Every section hides itself when its
 * data is empty; nothing is invented. The CMS composition replaces it in Prompt 07.
 */
export default async function HomePage({ params }: PageProps<'/[device]'>) {
  const { device } = await params;
  const safeDevice = isDevice(device) ? device : 'desktop';
  const [settings, home, categories, newArrivals, bestSellers, main] = await Promise.all([
    getSettings(),
    soft('home content', getHomeSummary(safeDevice), null),
    soft('categories', getRootCategories(), []),
    soft('new arrivals', getNewArrivals(RAIL_SIZE), []),
    soft('best sellers', getBestSellers(RAIL_SIZE), []),
    soft('menu', getMenu('MAIN'), null),
  ]);

  const items = toNavEntries(main?.items);
  const mega = items.find((item) => item.children.some((child) => child.children.length > 0));
  const allProducts = mega ? (megaLayout(mega).pinned.find((entry) => entry.href) ?? null) : null;
  const enquiry = items.find((item) => item.leadFormKey !== null) ?? null;
  const newArrivalsLink =
    items.find((item) => item.highlighted && item.href && item.children.length === 0) ?? null;
  const monogram = settings.name?.charAt(0) ?? null;
  const headline = home?.description ?? settings.description ?? settings.name;
  const eyebrow = settings.uspLines[0] ?? null;

  return (
    <>
      <section aria-labelledby="home-hero" className="bg-bg-alt py-(--cw-section-hero-y)">
        <Container>
          <div className="max-w-3xl">
            {eyebrow ? <p className="mb-(--cw-eyebrow-gap) eyebrow">{eyebrow}</p> : null}
            <h1 id="home-hero" className="font-display text-display text-ink">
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
                  Talk to our workshop
                </EnquiryButton>
              ) : null}
            </div>
          </div>
        </Container>
      </section>

      {categories.length > 0 ? (
        <Section id="home-categories" title="Shop by category" width="wide">
          <Rail label="Categories">
            {categories.map((category) => (
              <li
                key={category.id}
                className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[calc((100%-3*var(--cw-grid-gap))/4.5)]"
              >
                <CategoryTile category={category} />
              </li>
            ))}
          </Rail>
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
          <ProductGrid
            cards={newArrivals}
            showSavings={settings.showSavingsBadge}
            monogram={monogram}
          />
        </Section>
      ) : null}

      {settings.uspLines.length > 0 ? (
        <Section id="home-why" band="alt" title={settings.name ? `Why ${settings.name}` : 'Why us'}>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {settings.uspLines.map((line, index) => (
              <li key={line} className="flex flex-col gap-3 border-t border-walnut/40 pt-5">
                <span aria-hidden="true" className="font-display text-h3 text-walnut tabular">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <p className="text-body text-ink">{line}</p>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {bestSellers.length > 0 ? (
        <Section id="home-best" title="Best sellers" width="wide">
          <ProductGrid
            cards={bestSellers}
            showSavings={settings.showSavingsBadge}
            monogram={monogram}
          />
        </Section>
      ) : null}
    </>
  );
}
