import type { Metadata } from 'next';
import Link from 'next/link';

import type { CategoryNode } from '@shared/types/catalog';
import type { CategoryLandingDto } from '@shared/types/storefront';

import { CatalogHeader, PlainDescription } from '@/components/catalog/catalog-header';
import { CategoryTile } from '@/components/catalog/category-tile';
import { ListingView } from '@/components/catalog/listing';
import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Container } from '@/components/layout/container';
import { LoadProblem, PageUnavailable } from '@/components/layout/page-message';
import { Rail } from '@/components/layout/rail';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { JsonLd } from '@/components/seo/structured-data';
import { telHref, whatsappHref } from '@/components/shell/utility-bar';
import { buttonClasses } from '@/components/ui/button';
import { NotFoundPage } from '@/components/shell/not-found-content';
import {
  expandedGroup,
  isIndexable,
  listingQuery,
  pageWindow,
  parseListingParams,
} from '@/lib/catalog/listing-params';
import { getCategoryLanding, getCategoryTree, getListing } from '@/lib/data/catalog';
import { getSettings, type SiteSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { cn } from '@/lib/cn';
import { resolveImage } from '@/lib/media/resolve';
import { pageOpenGraph } from '@/lib/open-graph';
import { UNAVAILABLE_METADATA } from '@/lib/seo';
import { absoluteJsonLd, categoryPath, lastSegment } from '@/lib/urls';

type Child = CategoryLandingDto['children'][number];

/**
 * The page blocks on its runtime data (params, searchParams) instead of streaming behind a
 * Suspense boundary, so the whole document arrives at once and works without JavaScript (D28).
 * 404s and 301s are decided before rendering, in the proxy (D27).
 */
export const instant = false;

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<'/[device]/c/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const [landing, settings] = await Promise.all([
    orUnavailable(getCategoryLanding(slug), 'category'),
    getSettings(),
  ]);
  if (landing === UNAVAILABLE) return UNAVAILABLE_METADATA;
  if (!landing) return {};
  const { params: listing } = parseListingParams(await searchParams);
  const description = landing.seo.description || landing.category.shortDescription || null;
  return {
    title: landing.seo.title ? { absolute: landing.seo.title } : landing.category.name,
    ...(description ? { description } : {}),
    alternates: { canonical: categoryPath(landing.category.slug) },
    openGraph: pageOpenGraph({
      title: landing.category.name,
      description,
      path: categoryPath(landing.category.slug),
      siteName: settings.name,
    }),
    ...(isIndexable(listing) ? {} : { robots: { index: false, follow: true } }),
  };
}

/** A compact chip rail (a 40 px round thumbnail when there is an image, name, count). */
function SubcategoryChips({ items, className }: { items: Child[]; className?: string }) {
  return (
    <ul
      aria-label="Sub-categories"
      className={cn(
        'flex snap-x [scrollbar-width:none] gap-2 overflow-x-auto pb-1 [&::-webkit-scrollbar]:hidden',
        className,
      )}
    >
      {items.map((child) => {
        const thumb = resolveImage(child.iconMedia, { frame: 1, slot: 'chip', crop: true });
        return (
          <li key={child.id} className="shrink-0 snap-start">
            <Link
              href={categoryPath(child.slug)}
              prefetch={false}
              data-prefetch=""
              className="flex min-h-11 items-center gap-2 rounded-pill bg-cream py-1 pr-4 pl-1 text-small text-ink hover:bg-oat"
            >
              {thumb ? (
                <span className="relative size-10 overflow-hidden rounded-pill bg-bg-media">
                  <ResponsiveImage
                    image={thumb}
                    slot="icon"
                    alt=""
                    className="absolute inset-0 size-full"
                  />
                </span>
              ) : (
                <span className="w-2" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap">{child.name}</span>
              {child.listingCount > 0 ? (
                <span className="text-ink-soft tabular">{child.listingCount}</span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** ≥ 768: 4:5 tiles in a rail (the image when there is one, otherwise the typographic tile). */
function SubcategoryTiles({ items }: { items: Child[] }) {
  return (
    <div className="hidden md:block">
      <Rail label="Sub-categories">
        {items.map((child) => (
          <li
            key={child.id}
            className="w-[30%] shrink-0 snap-start lg:w-[calc((100%-4*var(--cw-grid-gap))/5.5)]"
          >
            <CategoryTile
              slot="subTile"
              category={{
                slug: child.slug,
                name: child.name,
                iconMedia: child.iconMedia,
                count: child.listingCount,
              }}
            />
          </li>
        ))}
      </Rail>
    </div>
  );
}

/** The enquiry panel of SERVICE, INTERIOR_SOLUTION and MAKE_YOUR_OWN categories (B7). */
function EnquiryPanel({
  title,
  formKey,
  slug,
  settings,
}: {
  title: string;
  formKey: string | null;
  slug: string;
  settings: SiteSettings;
}) {
  if (!formKey && !settings.phone && !settings.whatsapp) return null;
  return (
    <Container width="wide" className="pb-(--cw-section-y)">
      <section
        aria-labelledby="enquire-heading"
        className="flex flex-col gap-5 rounded-md bg-cream p-6 lg:flex-row lg:items-center lg:justify-between lg:p-10"
      >
        <div className="max-w-(--cw-prose)">
          <h2 id="enquire-heading" className="font-display text-h3 text-ink">
            Want it your way?
          </h2>
          <p className="mt-2 text-body text-ink-soft">
            Tell our workshop what you have in mind, and we will get back to you.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {formKey ? (
            <EnquiryButton
              formKey={formKey}
              title={title}
              context={{ categorySlug: slug }}
              className={buttonClasses()}
            >
              Enquire now
            </EnquiryButton>
          ) : null}
          {settings.phone ? (
            <a href={telHref(settings.phone)} className={buttonClasses({ variant: 'secondary' })}>
              Call {settings.phone}
            </a>
          ) : null}
          {settings.whatsapp ? (
            <a
              href={whatsappHref(settings.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: 'secondary' })}
            >
              WhatsApp
            </a>
          ) : null}
        </div>
      </section>
    </Container>
  );
}

function siblingsOf(tree: CategoryNode[], slug: string): CategoryNode[] {
  const walk = (nodes: CategoryNode[]): CategoryNode[] | null => {
    for (const node of nodes) {
      if (node.children.some((child) => child.slug === slug)) return node.children;
      const found = walk(node.children);
      if (found) return found;
    }
    return null;
  };
  const level = tree.some((node) => node.slug === slug) ? tree : (walk(tree) ?? []);
  return level.filter((node) => node.slug !== slug && node.isActive && node.showInMenu);
}

/**
 * Prompt 05: a category landing and its listing at the canonical `/{slug}` (the proxy rewrites
 * live categories here, D27). Landing and listing load in parallel; the listing is the backend's
 * answer for the exact URL; SERVICE categories enquire instead of listing (B7).
 */
export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<'/[device]/c/[slug]'>) {
  const { slug } = await params;
  const search = await searchParams;
  const { params: listingParams } = parseListingParams(search);
  const expanded = expandedGroup(search);
  const settings = await getSettings();
  const window = pageWindow(listingParams.page, settings.catalogPageSize);
  const [landing, listing, tree] = await Promise.all([
    orUnavailable(getCategoryLanding(slug), 'category'),
    getListing(listingQuery(listingParams, { categorySlug: slug }, window)).catch(() => null),
    getCategoryTree().catch((): CategoryNode[] => []),
  ]);
  if (landing === UNAVAILABLE) {
    // "page", not "category": with the resolver down the proxy sends any one-segment path here.
    return <PageUnavailable what="this page" retry={categoryPath(slug)} />;
  }
  if (!landing) return <NotFoundPage />;

  const { category } = landing;
  const basePath = categoryPath(category.slug);
  const crumbs = [
    { name: 'Home', path: '/' },
    ...landing.breadcrumbs.map((crumb) => ({
      name: crumb.name,
      path: categoryPath(lastSegment(crumb.path) || crumb.slug),
    })),
  ];
  const parent = landing.breadcrumbs.length > 1 ? (landing.breadcrumbs.at(-2)?.name ?? null) : null;
  const children = landing.children.filter((child) => child.slug !== category.slug);
  const service = category.kind === 'SERVICE';
  const siblings = siblingsOf(tree, category.slug);
  const hasBanner = Boolean(category.bannerMedia?.sources.length);

  return (
    <>
      <CatalogHeader
        crumbs={crumbs}
        eyebrow={parent}
        title={category.name}
        count={service ? null : landing.productCount}
        shortDescription={category.shortDescription}
        banner={category.bannerMedia}
        mobileBanner={category.mobileBannerMedia}
      >
        {children.length > 0 ? (
          <div className="pt-2">
            {/* §12: 4:5 tiles only when a child has an image; never empty 4:5 frames. */}
            {children.some((child) => child.iconMedia) ? (
              <>
                <SubcategoryChips items={children} className="md:hidden" />
                <SubcategoryTiles items={children} />
              </>
            ) : (
              <SubcategoryChips items={children} />
            )}
          </div>
        ) : null}
      </CatalogHeader>

      {service ? null : (
        <Container width="wide" className="pb-(--cw-section-y)">
          {listing ? (
            <ListingView
              basePath={basePath}
              params={listingParams}
              list={listing.list}
              pageSize={settings.catalogPageSize}
              cumulative={window.cumulative}
              showSavings={settings.showSavingsBadge}
              monogram={settings.name?.charAt(0) ?? null}
              priorityFirst={!hasBanner}
              expanded={expanded}
              emptyState={
                <div className="flex flex-col items-start gap-4 rounded-md bg-cream p-8">
                  <p className="font-display text-h3 text-ink">
                    Nothing in {category.name} just yet
                  </p>
                  <p className="text-body text-ink-soft">
                    New pieces are added often. Meanwhile, browse the whole collection.
                  </p>
                  <Link
                    href="/products"
                    prefetch={false}
                    className={buttonClasses({ size: 'compact' })}
                  >
                    See all products
                  </Link>
                </div>
              }
            />
          ) : (
            <LoadProblem what="these products" retry={basePath} />
          )}
        </Container>
      )}

      {service || category.kind === 'INTERIOR_SOLUTION' || category.kind === 'MAKE_YOUR_OWN' ? (
        <EnquiryPanel
          title={category.name}
          formKey={category.leadFormKey}
          slug={category.slug}
          settings={settings}
        />
      ) : null}

      <PlainDescription title={category.name} text={category.description} />

      {siblings.length > 0 ? (
        <Container width="wide" className="pb-(--cw-section-y)">
          <nav aria-labelledby="related-categories" className="border-t border-line pt-8">
            <h2
              id="related-categories"
              className="text-small font-semibold tracking-[0.06em] text-ink uppercase"
            >
              Related categories
            </h2>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
              {siblings.map((sibling) => (
                <li key={sibling.id}>
                  <Link
                    href={categoryPath(sibling.slug)}
                    prefetch={false}
                    data-prefetch=""
                    className="inline-flex min-h-11 items-center text-small text-ink-soft hover:text-ink"
                  >
                    {sibling.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      ) : null}

      {landing.jsonLd.map((entry, index) => (
        <JsonLd key={index} data={absoluteJsonLd(entry)} />
      ))}
    </>
  );
}
