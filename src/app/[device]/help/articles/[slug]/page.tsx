import type { Metadata } from 'next';
import Link from 'next/link';

import { CmsHtml } from '@/components/cms/cms-html';
import { Container } from '@/components/layout/container';
import { Breadcrumbs } from '@/components/seo/structured-data';
import { NotFoundPage } from '@/components/shell/not-found-content';
import { repeatsBody } from '@/lib/cms/excerpt';
import { getHelpArticle, getHelpOverview, type HelpCategory } from '@/lib/data/cms';
import { formatDate } from '@/lib/format';
import { HELP_PATH, helpArticlePath, helpCategoryPath } from '@/lib/urls';

/**
 * Prompt 07: a help article (lead decision 6). Its body is HTML the backend rendered from Markdown
 * and sanitised; it is sanitised again here, without iframes (D38). Unknown and draft slugs 404 in
 * the proxy.
 */
export const instant = false;

export async function generateMetadata({
  params,
}: PageProps<'/[device]/help/articles/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const article = await getHelpArticle(slug);
  return article
    ? {
        title: article.seoTitle ? { absolute: article.seoTitle } : article.title,
        description: article.seoDescription ?? article.excerpt ?? undefined,
        alternates: { canonical: helpArticlePath(article.slug) },
      }
    : {};
}

function findCategory(nodes: readonly HelpCategory[], id: string | null): HelpCategory | null {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const child = findCategory(node.children, id);
    if (child) return child;
  }
  return null;
}

export default async function HelpArticlePage({
  params,
}: PageProps<'/[device]/help/articles/[slug]'>) {
  const { slug } = await params;
  const [article, overview] = await Promise.all([getHelpArticle(slug), getHelpOverview()]);
  if (!article) return <NotFoundPage />;
  const category = findCategory(overview.categories, article.categoryId);
  return (
    <Container className="pt-6 pb-(--cw-section-y)">
      <Breadcrumbs
        trail={[
          { name: 'Home', path: '/' },
          { name: 'Help centre', path: HELP_PATH },
          ...(category ? [{ name: category.name, path: helpCategoryPath(category.slug) }] : []),
          { name: article.title, path: helpArticlePath(article.slug) },
        ]}
      />
      <article className="mt-6 max-w-(--cw-prose)">
        <h1 className="font-display text-h1 text-ink">{article.title}</h1>
        {article.excerpt && !repeatsBody(article.excerpt, article.bodyHtml) ? (
          <p className="mt-4 text-body-lg text-ink-soft">{article.excerpt}</p>
        ) : null}
        {article.publishedAt ? (
          <p className="mt-4 text-small text-ink-soft">
            Published <time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
          </p>
        ) : null}
        <CmsHtml
          html={article.bodyHtml}
          allowIframes={false}
          pageTitle={article.title}
          className="mt-8"
        />
      </article>
      {article.related.length > 0 ? (
        <section aria-labelledby="help-related" className="mt-12 max-w-(--cw-prose)">
          <h2 id="help-related" className="font-display text-h3 text-ink">
            Related articles
          </h2>
          <ul className="mt-3 border-t border-line">
            {article.related.map((related) => (
              <li key={related.id} className="border-b border-line">
                <Link
                  href={helpArticlePath(related.slug)}
                  prefetch={false}
                  data-prefetch=""
                  className="flex min-h-13 items-center py-3 text-body text-ink hover:text-action"
                >
                  {related.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </Container>
  );
}
