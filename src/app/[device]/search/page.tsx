import type { Metadata } from 'next';

import type { CategoryNode } from '@shared/types/catalog';

import { CatalogHeader } from '@/components/catalog/catalog-header';
import { ListingView } from '@/components/catalog/listing';
import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Container } from '@/components/layout/container';
import { LoadProblem } from '@/components/layout/page-message';
import { CategoryChips, ContactOptions, SearchForm } from '@/components/search/recovery';
import { KeepWhileQuery, RememberSearch } from '@/components/search/results-islands';
import { SearchExtras } from '@/components/search/search-extras';
import { buttonClasses } from '@/components/ui/button';
import {
  appliedCount,
  expandedGroup,
  listingQuery,
  pageWindow,
  parseListingParams,
  serializeListingParams,
} from '@/lib/catalog/listing-params';
import { getListing, getRootCategories } from '@/lib/data/catalog';
import { getMenu } from '@/lib/data/navigation';
import { searchResults, type SearchOutcome } from '@/lib/data/search';
import { getSettings, type SiteSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { toNavEntries } from '@/lib/navigation';

const TITLE = 'Search';
/** Below this the API answers 422 (fact 3): such a query always goes to `/search` for its rule. */
const MIN_LISTING_QUERY = 2;

/** Blocks on searchParams rather than streaming, so it works without JavaScript (D28). */
export const instant = false;

/** Every state is `noindex, follow` with one canonical (lead decision 1). */
export async function generateMetadata({
  searchParams,
}: PageProps<'/[device]/search'>): Promise<Metadata> {
  const { params } = parseListingParams(await searchParams, { search: true });
  return {
    title: params.q ? `Results for “${params.q}”` : TITLE,
    alternates: { canonical: '/search' },
    robots: { index: false, follow: true },
  };
}

/** The admin's first lead form in the MAIN menu: the way on when nothing matched. */
async function enquiryOffer(): Promise<{ formKey: string; label: string } | null> {
  const menu = await getMenu('MAIN').catch(() => null);
  const form = toNavEntries(menu?.items).find((entry) => entry.leadFormKey);
  return form?.leadFormKey ? { formKey: form.leadFormKey, label: form.label } : null;
}

/** The starting page and the "too short" answer: the field, then the root categories. */
function SearchStart({
  q,
  note,
  roots,
}: {
  q: string | null;
  note: string | null;
  roots: readonly CategoryNode[];
}) {
  return (
    <Container className="py-(--cw-section-hero-y)">
      <div className="max-w-2xl">
        <h1 className="font-display text-h1 text-ink">{TITLE}</h1>
        {note ? (
          <p className="mt-4 text-body-lg text-ink-soft" data-search-note="">
            {note}
          </p>
        ) : null}
        <SearchForm id="search-page-field" defaultValue={q ?? undefined} />
      </div>
      <CategoryChips id="search-categories" title="Browse by category" categories={roots} />
    </Container>
  );
}

/** §8 zero results: said plainly, a spelling hint, the root categories, then the ways to ask. */
async function SearchZero({
  q,
  alsoTerms,
  roots,
  settings,
}: {
  q: string;
  alsoTerms: readonly string[];
  roots: readonly CategoryNode[];
  settings: SiteSettings;
}) {
  const enquiry = await enquiryOffer();
  return (
    <Container className="py-(--cw-section-hero-y)">
      <RememberSearch query={q} />
      <div className="max-w-2xl" data-search-zero="">
        <h1 className="font-display text-h1 text-ink">No results for “{q}”</h1>
        <p className="mt-4 text-body-lg text-ink-soft">
          Check the spelling, or try a shorter or more general word.
          {alsoTerms.length > 0 ? ` We also looked for ${alsoTerms.join(', ')}.` : null}
        </p>
        <SearchForm id="search-page-field" defaultValue={q} />
      </div>
      <CategoryChips id="search-categories" title="Browse by category" categories={roots} />
      <ContactOptions
        title="Can’t find it? Ask us"
        settings={settings}
        first={
          enquiry ? (
            <li>
              <EnquiryButton
                formKey={enquiry.formKey}
                title={enquiry.label}
                className={buttonClasses({ variant: 'secondary', size: 'compact' })}
              >
                {enquiry.label}
              </EnquiryButton>
            </li>
          ) : null
        }
      />
    </Container>
  );
}

/**
 * Prompt 08: `/search?q=`. Page 1 of each state (a new query, filter or sort) is the one logged
 * `GET /search`; "Show more" pages (`page` ≥ 2) read the same product listing from
 * `/catalog/products?q=` without a second log row (D47). The listing is Prompt 05's.
 */
export default async function SearchPage({ searchParams }: PageProps<'/[device]/search'>) {
  const search = await searchParams;
  const { params } = parseListingParams(search, { search: true });
  const [settings, roots] = await Promise.all([
    getSettings(),
    getRootCategories().catch(() => [] as CategoryNode[]),
  ]);
  const q = params.q;
  if (q === null) return <SearchStart q={null} note={null} roots={roots} />;

  const window = pageWindow(params.page, settings.catalogPageSize);
  const query = listingQuery(params, {}, window);
  const outcome = await orUnavailable<SearchOutcome>(
    params.page === 1 || q.length < MIN_LISTING_QUERY
      ? searchResults({ ...query, q })
      : getListing(query).then(({ list }) => ({
          kind: 'results',
          list,
          alsoTerms: [],
          categories: [],
          collections: [],
          brands: [],
        })),
    'search results',
  );

  if (outcome === UNAVAILABLE) {
    return (
      <>
        <CatalogHeader
          crumbs={[
            { name: 'Home', path: '/' },
            { name: TITLE, path: '/search' },
          ]}
          eyebrow={null}
          title={`Results for “${q}”`}
          count={null}
          shortDescription={null}
          banner={null}
          mobileBanner={null}
        />
        <Container width="wide" className="pb-(--cw-section-y)">
          <LoadProblem what="the results" retry={`/search${serializeListingParams(params)}`} />
        </Container>
      </>
    );
  }
  if (outcome.kind === 'too-short') {
    return (
      <SearchStart
        q={q}
        note={`Type at least ${outcome.min} characters to search.`}
        roots={roots}
      />
    );
  }
  const { list } = outcome;
  if (list.totalCount === 0 && appliedCount(params) === 0) {
    return <SearchZero q={q} alsoTerms={outcome.alsoTerms} roots={roots} settings={settings} />;
  }
  const extras =
    outcome.alsoTerms.length +
      outcome.categories.length +
      outcome.collections.length +
      outcome.brands.length >
    0 ? (
      <SearchExtras
        alsoTerms={outcome.alsoTerms}
        categories={outcome.categories}
        collections={outcome.collections}
        brands={outcome.brands}
      />
    ) : null;

  return (
    <>
      <RememberSearch query={q} />
      <CatalogHeader
        crumbs={[
          { name: 'Home', path: '/' },
          { name: TITLE, path: '/search' },
        ]}
        eyebrow={null}
        title={`Results for “${q}”`}
        count={list.totalCount}
        shortDescription={null}
        banner={null}
        mobileBanner={null}
      />
      <Container width="wide" className="pb-(--cw-section-y)">
        <KeepWhileQuery query={q}>{extras}</KeepWhileQuery>
        <ListingView
          basePath="/search"
          params={params}
          list={list}
          pageSize={settings.catalogPageSize}
          cumulative={window.cumulative}
          showSavings={settings.showSavingsBadge}
          monogram={settings.name?.charAt(0) ?? null}
          priorityFirst
          expanded={expandedGroup(search)}
          emptyState={
            <p className="rounded-md bg-cream p-8 text-body text-ink-soft">
              Nothing matches “{q}” with these filters.
            </p>
          }
        />
      </Container>
    </>
  );
}
