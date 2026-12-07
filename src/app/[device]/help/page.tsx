import type { Metadata } from 'next';
import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { LoadProblem } from '@/components/layout/page-message';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { getHelpOverview } from '@/lib/data/cms';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';
import { HELP_PATH, helpArticlePath, helpCategoryPath } from '@/lib/urls';

/**
 * Prompt 07: the help centre (lead decision 6): the admin's help categories, each to its list of
 * articles, and the articles the admin features. One API read, cached with the `cms` tag.
 */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  return {
    title: 'Help centre',
    alternates: { canonical: HELP_PATH },
    openGraph: pageOpenGraph({
      title: 'Help centre',
      description: settings.description,
      path: HELP_PATH,
      siteName: settings.name,
    }),
  };
}

export default async function HelpPage() {
  const overview = await orUnavailable(getHelpOverview(), 'help centre');
  if (overview === UNAVAILABLE) {
    return (
      <Container className="pt-6 pb-(--cw-section-y)">
        <Breadcrumbs
          trail={[
            { name: 'Home', path: '/' },
            { name: 'Help centre', path: HELP_PATH },
          ]}
        />
        <h1 className="mt-6 font-display text-h1 text-ink">Help centre</h1>
        <LoadProblem what="the help centre" retry={HELP_PATH} className="mt-8 max-w-(--cw-prose)" />
      </Container>
    );
  }
  const { categories, featured } = overview;
  return (
    <Container className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Help centre', path: HELP_PATH },
        ]}
      />
      <h1 className="mt-6 font-display text-h1 text-ink">Help centre</h1>
      {categories.length === 0 && featured.length === 0 ? (
        <p className="mt-8 text-body-lg text-ink-soft">There are no help articles here yet.</p>
      ) : null}
      {featured.length > 0 ? (
        <section aria-labelledby="help-featured" className="mt-10">
          <h2 id="help-featured" className="font-display text-h2 text-ink">
            Popular articles
          </h2>
          <ul className="mt-4 grid gap-x-8 md:grid-cols-2">
            {featured.map((article) => (
              <li key={article.id} className="border-b border-line">
                <Link
                  href={helpArticlePath(article.slug)}
                  prefetch={false}
                  data-prefetch=""
                  className="flex min-h-13 flex-col justify-center gap-1 py-3 text-body text-ink hover:text-action"
                >
                  <span className="font-medium">{article.title}</span>
                  {article.excerpt ? (
                    <span className="line-clamp-2 text-small text-ink-soft">{article.excerpt}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {categories.length > 0 ? (
        <section aria-labelledby="help-topics" className="mt-12">
          <h2 id="help-topics" className="font-display text-h2 text-ink">
            Topics
          </h2>
          <ul className="mt-4 grid gap-(--cw-grid-gap) sm:grid-cols-2 lg:grid-cols-3">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={helpCategoryPath(category.slug)}
                  prefetch={false}
                  data-prefetch=""
                  className="flex h-full flex-col gap-2 rounded-md bg-bg-media p-5 transition-colors duration-(--d-2) hover:bg-cream"
                >
                  <span className="font-display text-h4 text-ink">{category.name}</span>
                  {category.description ? (
                    <span className="text-small text-ink-soft">{category.description}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Container>
  );
}
