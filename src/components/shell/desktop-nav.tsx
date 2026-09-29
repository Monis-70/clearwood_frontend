import Link from 'next/link';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { buttonClasses } from '@/components/ui/button';
import { megaLayout, MEGA_GROUP_LIMIT, type NavEntry } from '@/lib/navigation';
import { cn } from '@/lib/cn';

import { HoverPrefetchLink } from './hover-prefetch-link';
import { NavDisclosure } from './nav-disclosure';

const NAV_ITEM =
  'inline-flex h-11 items-center rounded-pill px-3 text-body font-medium transition-colors duration-(--d-1) hover:text-action';

/** §5.4 panel content, rendered on the server: opening the panel fetches nothing. */
function MegaPanel({ item, enquiry }: { item: NavEntry; enquiry: NavEntry | null }) {
  const { pinned, columns } = megaLayout(item);
  return (
    <div className="mx-auto max-h-[min(72vh,620px)] max-w-(--cw-container-wide) overflow-y-auto rounded-b-md bg-porcelain shadow-2">
      <div className="grid grid-cols-12 gap-x-4 px-6 pt-8 pb-10">
        <ul className="col-span-2 flex flex-col gap-3">
          {pinned.map((entry) =>
            entry.href ? (
              <li key={entry.id}>
                <Link
                  href={entry.href}
                  prefetch={false}
                  className="text-h4 font-semibold text-ink hover:text-action"
                >
                  {entry.label}
                </Link>
              </li>
            ) : null,
          )}
        </ul>
        <div className="col-span-10 grid grid-cols-10 gap-x-4">
          {columns.map(({ column, groups }) => (
            <div
              key={column}
              className="flex flex-col gap-8"
              style={{ gridColumn: String(Math.min(column, 10)) }}
            >
              {groups.map((group) => (
                <div key={group.id}>
                  {group.href ? (
                    <Link
                      href={group.href}
                      prefetch={false}
                      className="text-h4 font-semibold text-ink hover:text-action"
                    >
                      {group.label}
                    </Link>
                  ) : (
                    <p className="text-h4 font-semibold text-ink">{group.label}</p>
                  )}
                  <ul className="mt-3 flex flex-col gap-2">
                    {group.children.slice(0, MEGA_GROUP_LIMIT).map((child) =>
                      child.href ? (
                        <li key={child.id}>
                          <Link
                            href={child.href}
                            prefetch={false}
                            className="text-small text-ink-soft hover:text-ink"
                          >
                            {child.label}
                          </Link>
                        </li>
                      ) : null,
                    )}
                    {group.href ? (
                      <li>
                        <Link
                          href={group.href}
                          prefetch={false}
                          className="text-small font-medium text-action hover:text-action-hover"
                        >
                          View all {group.label}
                        </Link>
                      </li>
                    ) : null}
                  </ul>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      {enquiry?.leadFormKey ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-8 py-4">
          <p className="text-body text-ink">Can&rsquo;t find it? We build to order.</p>
          <EnquiryButton
            formKey={enquiry.leadFormKey}
            title={enquiry.label}
            className={buttonClasses({ variant: 'secondary', size: 'compact' })}
          >
            Talk to our workshop
          </EnquiryButton>
        </div>
      ) : null}
    </div>
  );
}

function ListPanel({ item }: { item: NavEntry }) {
  return (
    <ul className="flex min-w-64 flex-col gap-1 rounded-md bg-porcelain p-3 shadow-2">
      {item.href ? (
        <li>
          <Link
            href={item.href}
            prefetch={false}
            className="flex min-h-11 items-center rounded-sm px-3 text-small font-medium text-action hover:bg-cream"
          >
            View all {item.label}
          </Link>
        </li>
      ) : null}
      {item.children.map((child) =>
        child.href ? (
          <li key={child.id}>
            <Link
              href={child.href}
              prefetch={false}
              className="flex min-h-11 items-center rounded-sm px-3 text-small text-ink hover:bg-cream"
            >
              {child.label}
            </Link>
          </li>
        ) : null,
      )}
    </ul>
  );
}

/**
 * Desktop primary navigation (≥ 1024) from MAIN: an item whose children have children opens the
 * mega panel; an item with plain children opens a small list; LEAD_FORM items are buttons that
 * open the enquiry dialog (they have no URL); the rest are links.
 */
export function DesktopNav({ items }: { items: NavEntry[] }) {
  const enquiry = items.find((item) => item.leadFormKey !== null) ?? null;
  return (
    <ul className="flex items-center gap-1">
      {items.map((item) => {
        if (item.leadFormKey) {
          return (
            <li key={item.id}>
              <EnquiryButton
                formKey={item.leadFormKey}
                title={item.label}
                className={cn(NAV_ITEM, 'text-ink')}
              >
                {item.label}
              </EnquiryButton>
            </li>
          );
        }
        if (item.children.length > 0) {
          const mega = item.children.some((child) => child.children.length > 0);
          return (
            <NavDisclosure
              key={item.id}
              label={item.label}
              highlighted={item.highlighted}
              placement={mega ? 'mega' : 'list'}
            >
              {mega ? <MegaPanel item={item} enquiry={enquiry} /> : <ListPanel item={item} />}
            </NavDisclosure>
          );
        }
        return item.href ? (
          <li key={item.id}>
            <HoverPrefetchLink
              href={item.href}
              className={cn(NAV_ITEM, item.highlighted ? 'text-walnut' : 'text-ink')}
            >
              {item.label}
              {item.badge ? (
                <span className="ml-2 rounded-pill bg-cream px-2 py-0.5 text-micro font-semibold text-walnut uppercase">
                  {item.badge}
                </span>
              ) : null}
            </HoverPrefetchLink>
          </li>
        ) : null;
      })}
    </ul>
  );
}
