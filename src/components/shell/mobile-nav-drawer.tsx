'use client';

import { ChevronLeft, ChevronRight, MessageCircle, Phone, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Icon } from '@/components/ui/icon';
import { Drawer } from '@/components/ui/overlay';
import type { NavEntry } from '@/lib/navigation';

export interface MobileNavData {
  menu: NavEntry[];
  topBar: NavEntry[];
  phoneHref: string | null;
  phone: string | null;
  whatsappHref: string | null;
}

const ROW =
  'flex min-h-13 w-full items-center justify-between gap-3 px-5 text-left text-body text-ink hover:bg-cream';

/**
 * §5.5 mobile drawer (lazy): search → service links → phone/WhatsApp → the category drill-down →
 * lead forms → list menus → TOP_BAR text. One panel per level, each with a back row and a
 * "View all {name}" row. Links never prefetch.
 */
export default function MobileNavDrawer({
  data,
  open,
  onOpenChange,
}: {
  data: MobileNavData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [trail, setTrail] = useState<NavEntry[]>([]);
  const current = trail[trail.length - 1];
  const close = () => onOpenChange(false);

  const drill = data.menu.filter(
    (item) =>
      !item.leadFormKey &&
      (item.children.some((c) => c.children.length > 0) || item.children.length === 0),
  );
  const forms = data.menu.filter((item) => item.leadFormKey);
  const lists = data.menu.filter(
    (item) =>
      !item.leadFormKey &&
      item.children.length > 0 &&
      !item.children.some((c) => c.children.length > 0),
  );

  const entryRow = (entry: NavEntry) =>
    entry.children.length > 0 ? (
      <li key={entry.id}>
        <button type="button" className={ROW} onClick={() => setTrail([...trail, entry])}>
          {entry.label}
          <Icon icon={ChevronRight} size={20} className="text-ink-soft" />
        </button>
      </li>
    ) : entry.href ? (
      <li key={entry.id}>
        <Link href={entry.href} prefetch={false} className={ROW} onClick={close}>
          <span>
            {entry.label}
            {entry.badge ? (
              <span className="ml-2 text-micro font-semibold text-walnut uppercase">
                {entry.badge}
              </span>
            ) : null}
          </span>
        </Link>
      </li>
    ) : null;

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : (setTrail([]), onOpenChange(false)))}
      title="Menu"
      closeLabel="Close menu"
    >
      {current ? (
        <nav aria-label={current.label}>
          <button
            type="button"
            className={`${ROW} border-b border-line font-medium`}
            onClick={() => setTrail(trail.slice(0, -1))}
          >
            <span className="inline-flex items-center gap-2">
              <Icon icon={ChevronLeft} size={20} />
              {trail.length > 1 ? trail[trail.length - 2]?.label : 'Menu'}
            </span>
          </button>
          <ul>
            {current.href ? (
              <li>
                <Link
                  href={current.href}
                  prefetch={false}
                  className={`${ROW} font-medium text-action`}
                  onClick={close}
                >
                  View all {current.label}
                </Link>
              </li>
            ) : null}
            {current.children.map(entryRow)}
          </ul>
        </nav>
      ) : (
        <div className="flex flex-col pb-6">
          <form action="/search" role="search" className="p-5">
            <label htmlFor="drawer-search" className="sr-only">
              Search furniture
            </label>
            <div className="relative">
              <Icon
                icon={Search}
                size={20}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
              />
              <input
                id="drawer-search"
                name="q"
                type="search"
                enterKeyHint="search"
                placeholder="Search furniture"
                className="h-13 w-full rounded-pill border border-input bg-porcelain pr-4 pl-12 text-[16px] text-ink"
              />
            </div>
          </form>
          <ul className="border-b border-line pb-2">
            {[
              ['/track-order', 'Track order'],
              ['/help', 'Help'],
              ['/account', 'Account'],
              ['/wishlist', 'Wishlist'],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href ?? '/'} prefetch={false} className={ROW} onClick={close}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          {data.phoneHref || data.whatsappHref ? (
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-4">
              {data.phoneHref ? (
                <a
                  href={data.phoneHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-cream px-4 text-small text-ink tabular"
                >
                  <Icon icon={Phone} size={16} />
                  {data.phone ?? 'Call'}
                </a>
              ) : null}
              {data.whatsappHref ? (
                <a
                  href={data.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-pill bg-cream px-4 text-small text-ink"
                >
                  <Icon icon={MessageCircle} size={16} />
                  WhatsApp
                </a>
              ) : null}
            </div>
          ) : null}
          <nav aria-label="Shop">
            <ul className="border-b border-line py-2">{drill.map(entryRow)}</ul>
            {forms.length > 0 ? (
              <ul className="border-b border-line py-2">
                {forms.map((item) =>
                  item.leadFormKey ? (
                    <li key={item.id}>
                      <EnquiryButton formKey={item.leadFormKey} title={item.label} className={ROW}>
                        {item.label}
                      </EnquiryButton>
                    </li>
                  ) : null,
                )}
              </ul>
            ) : null}
            {lists.length > 0 ? (
              <ul className="border-b border-line py-2">{lists.map(entryRow)}</ul>
            ) : null}
          </nav>
          {data.topBar.length > 0 ? (
            <ul className="flex flex-col gap-2 px-5 pt-4 text-small text-ink-soft">
              {data.topBar.map((item) => (
                <li key={item.id}>
                  {item.label}
                  {item.badge ? ` · ${item.badge}` : ''}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
