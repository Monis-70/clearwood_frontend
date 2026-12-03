import { Search } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { CategoryNode } from '@shared/types/catalog';

import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { telHref, whatsappHref } from '@/lib/contact';
import type { SiteSettings } from '@/lib/data/settings';
import { categoryPath } from '@/lib/urls';

/**
 * The ways on from a dead end (§8): the 404 (B11, Prompt 03) and search's starting, zero-results
 * and too-short states (Prompt 08) share them. Server HTML; everything but the copy is the API's.
 */

/** A GET form to `/search`: works without JavaScript. */
export function SearchForm({
  id,
  defaultValue,
  className,
}: {
  id: string;
  defaultValue?: string;
  className?: string;
}) {
  return (
    <form action="/search" role="search" className={className ?? 'mt-8 flex max-w-xl gap-2'}>
      <label htmlFor={id} className="sr-only">
        Search furniture
      </label>
      <div className="relative flex-1">
        <Icon
          icon={Search}
          size={20}
          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
        />
        <input
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          placeholder="Search furniture"
          defaultValue={defaultValue}
          className="h-13 w-full rounded-pill border border-input bg-porcelain pr-4 pl-12 text-[16px] text-ink"
        />
      </div>
      <button type="submit" className={buttonClasses({ variant: 'primary' })}>
        Search
      </button>
    </form>
  );
}

/** The root categories as chips, in the admin's order; nothing when there are none. */
export function CategoryChips({
  id,
  title,
  categories,
}: {
  id: string;
  title: string;
  categories: readonly CategoryNode[];
}) {
  if (categories.length === 0) return null;
  return (
    <nav aria-labelledby={id} className="mt-12">
      <h2 id={id} className="font-display text-h3 text-ink">
        {title}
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
  );
}

/**
 * Phone, WhatsApp and email from the settings, after `first` (search passes its enquiry CTA). The
 * 404 renders this in every page's not-found boundary, so this module imports no client code:
 * whatever it imports joins every page's initial JavaScript.
 */
export function ContactOptions({
  title,
  settings,
  first = null,
}: {
  title: string;
  settings: Pick<SiteSettings, 'phone' | 'whatsapp' | 'email'>;
  /** A list item shown first (an enquiry button). */
  first?: ReactNode;
}) {
  if (!first && !settings.phone && !settings.whatsapp && !settings.email) return null;
  return (
    <div className="mt-12">
      <h2 className="font-display text-h3 text-ink">{title}</h2>
      <ul className="mt-4 flex flex-wrap gap-2">
        {first}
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
  );
}
