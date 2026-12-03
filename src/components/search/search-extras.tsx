import Link from 'next/link';

import { buttonClasses } from '@/components/ui/button';
import type { SearchLink } from '@/lib/data/search';
import { categoryPath, collectionPath } from '@/lib/urls';

/**
 * PAGE_BLUEPRINTS §6: the terms the API added to the query (admin synonyms, D47), then the
 * categories, collections and brands whose names matched it, as chips. A brand has no page of its
 * own: its chip opens the catalog filtered by it. Nothing at all when the API matched none.
 */
export function SearchExtras({
  alsoTerms,
  categories,
  collections,
  brands,
}: {
  alsoTerms: readonly string[];
  categories: readonly SearchLink[];
  collections: readonly SearchLink[];
  brands: readonly SearchLink[];
}) {
  const chips = [
    ...categories.map((row) => ({
      key: `c-${row.id}`,
      label: row.name,
      href: categoryPath(row.slug),
    })),
    ...collections.map((row) => ({
      key: `l-${row.id}`,
      label: row.name,
      href: collectionPath(row.slug),
    })),
    ...brands.map((row) => ({
      key: `b-${row.id}`,
      label: row.name,
      href: `/products?brandIds=${encodeURIComponent(row.id)}`,
    })),
  ];
  if (alsoTerms.length === 0 && chips.length === 0) return null;
  return (
    <div data-search-extras="" className="flex flex-col gap-3 pt-2 pb-6">
      {alsoTerms.length > 0 ? (
        <p className="text-body text-ink-soft" data-also-showing="">
          Also showing results for <span className="text-ink">{alsoTerms.join(', ')}</span>
        </p>
      ) : null}
      {chips.length > 0 ? (
        <nav aria-label="Matching categories, collections and brands">
          <ul className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={chip.href}
                  prefetch={false}
                  className={buttonClasses({ variant: 'quiet', size: 'chip' })}
                >
                  {chip.label}
                  <span aria-hidden="true"> ›</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
