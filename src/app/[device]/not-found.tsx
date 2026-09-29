import { Search } from 'lucide-react';
import Link from 'next/link';

import { Container } from '@/components/layout/container';
import { telHref, whatsappHref } from '@/components/shell/utility-bar';
import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { getRootCategories } from '@/lib/data/catalog';
import { getSettings, readSettings } from '@/lib/data/settings';
import { categoryPath } from '@/lib/urls';

/**
 * B11 / §8: the branded 404 inside the shell — a search field, the root categories, and the ways
 * to reach the workshop. Everything but the copy comes from the API.
 */
export default async function NotFound() {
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
        <form action="/search" role="search" className="mt-8 flex max-w-xl gap-2">
          <label htmlFor="not-found-search" className="sr-only">
            Search furniture
          </label>
          <div className="relative flex-1">
            <Icon
              icon={Search}
              size={20}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
            />
            <input
              id="not-found-search"
              name="q"
              type="search"
              enterKeyHint="search"
              placeholder="Search furniture"
              className="h-13 w-full rounded-pill border border-input bg-porcelain pr-4 pl-12 text-[16px] text-ink"
            />
          </div>
          <button type="submit" className={buttonClasses({ variant: 'primary' })}>
            Search
          </button>
        </form>
      </div>
      {categories.length > 0 ? (
        <nav aria-labelledby="not-found-categories" className="mt-12">
          <h2 id="not-found-categories" className="font-display text-h3 text-ink">
            Browse by category
          </h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {categories.map((category) => (
              <li key={category.id}>
                <Link
                  href={categoryPath(category.slug)}
                  prefetch={false}
                  className={buttonClasses({ variant: 'quiet', size: 'chip' })}
                >
                  {category.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {settings.phone || settings.whatsapp || settings.email ? (
        <div className="mt-12">
          <h2 className="font-display text-h3 text-ink">Talk to us</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {settings.phone ? (
              <li>
                <a
                  href={telHref(settings.phone)}
                  className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                >
                  Call {settings.phone}
                </a>
              </li>
            ) : null}
            {settings.whatsapp ? (
              <li>
                <a
                  href={whatsappHref(settings.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                >
                  WhatsApp
                </a>
              </li>
            ) : null}
            {settings.email ? (
              <li>
                <a
                  href={`mailto:${settings.email}`}
                  className={buttonClasses({ variant: 'secondary', size: 'compact' })}
                >
                  Email {settings.email}
                </a>
              </li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </Container>
  );
}
