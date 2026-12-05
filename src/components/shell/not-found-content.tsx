import { Container } from '@/components/layout/container';
import { CategoryChips, ContactOptions, SearchForm } from '@/components/search/recovery';
import { getRootCategories } from '@/lib/data/catalog';
import { getSettings, readSettings } from '@/lib/data/settings';

/**
 * B11 / §8: the branded 404 — a search field, the root categories, and the ways to reach the
 * workshop. Everything but the copy comes from the API.
 */
export async function NotFoundContent() {
  const [settings, categories] = await Promise.all([
    getSettings().catch(() => readSettings(null)),
    getRootCategories().catch(() => []),
  ]);
  return (
    <Container className="py-(--cw-section-hero-y)">
      <div className="max-w-2xl">
        <p className="mb-(--cw-eyebrow-gap) eyebrow">Page not found</p>
        <h1 className="font-display text-h1 text-ink">We couldn&rsquo;t find that page</h1>
        <p className="mt-4 text-body-lg text-ink-soft">
          It may have moved, or the link may be out of date. Try a search, or start from a category.
        </p>
        <SearchForm id="not-found-search" />
      </div>
      <CategoryChips id="not-found-categories" title="Browse by category" categories={categories} />
      <ContactOptions title="Talk to us" settings={settings} />
    </Container>
  );
}

/**
 * The branded not-found rendered by a public page itself (12A, D65), for a record that vanished
 * between the proxy's check and the page's own read: the proxy answers every other unknown
 * address with a real 404. A `notFound()` thrown while the page streams can only send Next's
 * error document, blank without JavaScript; this is the same content, readable without it.
 */
export function NotFoundPage() {
  return (
    <>
      <meta name="robots" content="noindex" />
      <NotFoundContent />
    </>
  );
}
