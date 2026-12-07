import type { Metadata } from 'next';
import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { PageUnavailable } from '@/components/layout/page-message';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { getHelpCategory } from '@/lib/data/cms';
import { getSettings } from '@/lib/data/settings';
import { orUnavailable, UNAVAILABLE } from '@/lib/data/unavailable';
import { pageOpenGraph } from '@/lib/open-graph';
import { UNAVAILABLE_METADATA } from '@/lib/seo';
import { HELP_PATH, helpArticlePath, helpCategoryPath } from '@/lib/urls';

/** Prompt 07: one help category, its sub-topics and its articles (unknown slugs 404 in the proxy). */
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<'/[device]/help/[categorySlug]'>): Promise<Metadata> {
  const { categorySlug } = await params;
  const [found, settings] = await Promise.all([
    orUnavailable(getHelpCategory(categorySlug), 'help topic'),
    getSettings(),
  ]);
  if (found === UNAVAILABLE) return UNAVAILABLE_METADATA;
  if (!found) return {};
  const description = found.category.description ?? null;
  return {
    title: found.category.name,
    ...(description ? { description } : {}),
    alternates: { canonical: helpCategoryPath(found.category.slug) },
    openGraph: pageOpenGraph({
      title: found.category.name,
      description: description ?? settings.description,
      path: helpCategoryPath(found.category.slug),
      siteName: settings.name,
    }),
  };
}

export default async function HelpCategoryPage({
  params,
}: PageProps<'/[device]/help/[categorySlug]'>) {
  const { categorySlug } = await params;
  const found = await orUnavailable(getHelpCategory(categorySlug), 'help topic');
  if (found === UNAVAILABLE) {
    return <PageUnavailable what="this help topic" retry={helpCategoryPath(categorySlug)} />;
  }
  if (!found) return <NotFoundPage />;
  const { category, articles } = found;
  return (
    <Container className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Help centre', path: HELP_PATH },
          { name: category.name, path: helpCategoryPath(category.slug) },
        ]}
      />
      <div className="mt-6 max-w-(--cw-prose)">
        <h1 className="font-display text-h1 text-ink">{category.name}</h1>
        {category.description ? (
          <p className="mt-4 text-body-lg text-ink-soft">{category.description}</p>
        ) : null}
      </div>
      {category.children.length > 0 ? (
        <nav aria-label="Related topics" className="mt-8">
          <ul className="flex flex-wrap gap-2">
            {category.children.map((child) => (
              <li key={child.id}>
                <Link
                  href={helpCategoryPath(child.slug)}
                  prefetch={false}
                  className="inline-flex min-h-11 items-center rounded-pill bg-cream px-4 text-small text-ink hover:bg-oat"
                >
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {articles.length > 0 ? (
        <ul className="mt-8 max-w-(--cw-prose) border-t border-line">
          {articles.map((article) => (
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
      ) : (
        <p className="mt-8 text-body-lg text-ink-soft">There are no articles in this topic yet.</p>
      )}
    </Container>
  );
}
