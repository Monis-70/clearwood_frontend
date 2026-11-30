import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { AdminLink } from '@/components/ui/admin-link';
import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { plural } from '@/lib/format';
import { megaLayout, type NavEntry } from '@/lib/navigation';
import { cn } from '@/lib/cn';

import { HoverPrefetchLink } from './hover-prefetch-link';
import { MegaTabs } from './mega-tabs';
import { NavDisclosure } from './nav-disclosure';
import { NAV_FIT_SCRIPT, navFitCss } from './nav-fit';

const NAV_ITEM =
  'inline-flex h-11 items-center rounded-pill px-3 text-body font-medium whitespace-nowrap transition-colors duration-(--d-1) hover:text-action';

const MORE_ROW =
  'flex min-h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-small text-ink hover:bg-cream';

/** A group's pane: name (+ the tree's product count), children in balanced columns, "View all". */
function GroupPane({ group, count }: { group: NavEntry; count: number | null }) {
  const children = group.children.filter((child) => child.href);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-baseline gap-3">
        <p className="font-display text-h3 text-ink">{group.label}</p>
        {count ? (
          <p className="text-small text-ink-soft tabular">
            {plural(count, { one: 'product', other: 'products' })}
          </p>
        ) : null}
      </div>
      {children.length > 0 ? (
        <ul className="columns-2 gap-x-8 xl:columns-3">
          {children.map((child) =>
            child.href ? (
              <li key={child.id} className="break-inside-avoid">
                <Link
                  href={child.href}
                  prefetch={false}
                  className="flex min-h-9 items-center text-body text-ink-soft hover:text-ink"
                >
                  {child.label}
                </Link>
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
      {group.href ? (
        <Link
          href={group.href}
          prefetch={false}
          className="inline-flex items-center gap-1 self-start text-small font-medium text-action hover:text-action-hover"
        >
          View all {group.label}
          <Icon icon={ChevronRight} size={16} />
        </Link>
      ) : null}
    </div>
  );
}

/**
 * §5.4 as amended by 03B T2: two panes instead of a wall of links. Left: "All products", then the
 * groups ordered by `menuColumn` and position (vertical tabs); right: the active group's pane.
 * Every pane is rendered here on the server, so opening or switching fetches nothing.
 */
function MegaPanel({
  item,
  enquiry,
  counts,
}: {
  item: NavEntry;
  enquiry: NavEntry | null;
  counts: Record<string, number>;
}) {
  const { pinned, columns } = megaLayout(item);
  const groups = columns.flatMap((column) => column.groups);
  return (
    <div className="mx-auto max-w-(--cw-container) overflow-hidden rounded-b-md bg-porcelain shadow-2">
      <MegaTabs
        label={item.label}
        lead={pinned.map((entry) =>
          entry.href ? (
            <Link
              key={entry.id}
              href={entry.href}
              prefetch={false}
              className="flex h-10 shrink-0 items-center px-5 text-[15px] font-semibold text-ink hover:text-action"
            >
              {entry.label}
            </Link>
          ) : null,
        )}
        tabs={groups.map((group) => ({ id: group.id, label: group.label }))}
        panes={groups.map((group) => (
          <GroupPane
            key={group.id}
            group={group}
            count={group.categorySlug ? (counts[group.categorySlug] ?? null) : null}
          />
        ))}
      />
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
 * "More" (D25): every top-level item in order, as a vertical list; the row's CSS hides the ones
 * still visible in the row, so the panel holds exactly the items that did not fit. A list item's
 * children follow it one level deep; a mega item is one link to its own page.
 */
function MorePanel({ items }: { items: NavEntry[] }) {
  return (
    <ul
      data-nav-overflow
      className="flex max-h-[min(70vh,36rem)] w-72 flex-col gap-1 overflow-y-auto rounded-md bg-porcelain p-3 shadow-2"
    >
      {items.map((item) => (
        <li key={item.id}>
          {item.leadFormKey ? (
            <EnquiryButton formKey={item.leadFormKey} title={item.label} className={MORE_ROW}>
              {item.label}
            </EnquiryButton>
          ) : item.href ? (
            <AdminLink
              href={item.href}
              className={cn(
                MORE_ROW,
                item.children.length > 0 && 'font-medium',
                item.highlighted && 'text-walnut',
              )}
            >
              {item.label}
              {item.badge ? (
                <span className="text-micro font-semibold text-walnut uppercase">{item.badge}</span>
              ) : null}
            </AdminLink>
          ) : (
            <p className="px-3 pt-2 pb-1 text-small font-medium text-ink">{item.label}</p>
          )}
          {item.children.length > 0 &&
          // A mega item is reached through its own page; its 100+ links are not repeated here.
          (!item.href || !item.children.some((child) => child.children.length > 0)) ? (
            <ul aria-label={item.label} className="mb-1 ml-3 border-l border-line pl-1">
              {item.children.map((child) =>
                child.href ? (
                  <li key={child.id}>
                    <AdminLink href={child.href} className={cn(MORE_ROW, 'text-ink-soft')}>
                      {child.label}
                    </AdminLink>
                  </li>
                ) : null,
              )}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Desktop primary navigation (≥ 1024) from MAIN: an item whose children have children opens the
 * mega panel; an item with plain children opens a small list; LEAD_FORM items are buttons that
 * open the enquiry dialog (they have no URL); the rest are links. Labels never wrap: what does
 * not fit moves into "More", measured before the first paint (nav-fit.ts, D25).
 */
export function DesktopNav({
  items,
  counts = {},
}: {
  items: NavEntry[];
  counts?: Record<string, number>;
}) {
  const enquiry = items.find((item) => item.leadFormKey !== null) ?? null;
  const shown = items.filter(
    (item) => item.leadFormKey !== null || item.children.length > 0 || item.href !== null,
  );
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: navFitCss(shown.length) }} />
      <ul data-nav-row suppressHydrationWarning className="flex items-center gap-1">
        {shown.map((item) => {
          if (item.leadFormKey) {
            return (
              <li key={item.id} data-nav-item="" className="shrink-0">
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
                itemData={{ 'data-nav-item': '' }}
              >
                {mega ? (
                  <MegaPanel item={item} enquiry={enquiry} counts={counts} />
                ) : (
                  <ListPanel item={item} />
                )}
              </NavDisclosure>
            );
          }
          return item.href ? (
            <li key={item.id} data-nav-item="" className="shrink-0">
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
        <NavDisclosure label="More" placement="list" align="end" itemData={{ 'data-nav-more': '' }}>
          <MorePanel items={shown} />
        </NavDisclosure>
      </ul>
      <script dangerouslySetInnerHTML={{ __html: NAV_FIT_SCRIPT }} />
    </>
  );
}
