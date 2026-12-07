'use client';

import {
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Heart,
  MessageCircle,
  Phone,
  Search,
  Truck,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { Icon } from '@/components/ui/icon';
import { Drawer } from '@/components/ui/overlay';
import type { DrawerEntry } from '@/lib/navigation';

export interface MobileNavData {
  menu: DrawerEntry[];
  topBar: DrawerEntry[];
  phoneHref: string | null;
  phone: string | null;
  whatsappHref: string | null;
}

const ROW =
  'flex min-h-13 w-full items-center justify-between gap-3 px-5 text-left text-body text-ink hover:bg-cream';

const UTILITIES = [
  { href: '/track-order', label: 'Track an order', icon: Truck },
  { href: '/help', label: 'Help', icon: CircleHelp },
  { href: '/account', label: 'Account', icon: User },
  { href: '/wishlist', label: 'Wishlist', icon: Heart },
] as const;

/**
 * §5.5 mobile drawer (lazy), catalog first (03B T1): search → the MAIN catalog in order (drill-down
 * panels for items with children) → a Services group of lead forms → a 2 × 2 utility grid →
 * phone/WhatsApp → TOP_BAR links. One panel per level, each with a back row and a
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
  const [trail, setTrail] = useState<DrawerEntry[]>([]);
  const current = trail[trail.length - 1];
  const close = () => onOpenChange(false);

  const catalog = data.menu.filter((item) => !item.leadFormKey);
  const forms = data.menu.filter((item) => item.leadFormKey);

  // The lists are static for the page's life, so position is a stable key.
  const entryRow = (entry: DrawerEntry, index: number) =>
    entry.children ? (
      <li key={index}>
        <button type="button" className={ROW} onClick={() => setTrail([...trail, entry])}>
          {entry.label}
          <Icon icon={ChevronRight} size={20} className="text-ink-soft" />
        </button>
      </li>
    ) : entry.href ? (
      <li key={index}>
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
        <nav key={trail.length} aria-label={current.label}>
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
            {current.children?.map(entryRow)}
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
          <nav aria-label="Shop">
            <ul className="border-b border-line pb-2">{catalog.map(entryRow)}</ul>
            {forms.length > 0 ? (
              <div className="border-b border-line pt-4 pb-2">
                <p id="drawer-services" className="px-5 pb-1 eyebrow">
                  Services
                </p>
                <ul aria-labelledby="drawer-services">
                  {forms.map((item, index) =>
                    item.leadFormKey ? (
                      <li key={index}>
                        <EnquiryButton
                          formKey={item.leadFormKey}
                          title={item.label}
                          className={ROW}
                        >
                          {item.label}
                        </EnquiryButton>
                      </li>
                    ) : null,
                  )}
                </ul>
              </div>
            ) : null}
          </nav>
          <ul aria-label="Your account" className="grid grid-cols-2 gap-2 border-b border-line p-5">
            {UTILITIES.map(({ href, label, icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  prefetch={false}
                  onClick={close}
                  className="flex min-h-12 items-center gap-2 rounded-md bg-cream px-3 text-small font-medium text-ink hover:bg-oat"
                >
                  <Icon icon={icon} size={20} className="text-ink-soft" />
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          {data.phoneHref || data.whatsappHref ? (
            <div className="flex flex-wrap gap-2 px-5 pt-4">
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
          {data.topBar.length > 0 ? (
            <ul className="flex flex-col px-5 pt-3 text-small text-ink-soft">
              {data.topBar.map((item, index) => (
                <li key={index}>
                  {item.href ? (
                    <Link
                      href={item.href}
                      prefetch={false}
                      onClick={close}
                      className="flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span className="flex min-h-11 items-center">{item.label}</span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </Drawer>
  );
}
