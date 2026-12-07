import { Heart, Search, ShoppingBag, User } from 'lucide-react';
import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';

import { Container } from '@/components/layout/container';
import { Icon } from '@/components/ui/icon';
import type { Announcement } from '@/lib/data/content';
import { toDrawerEntries, type NavEntry } from '@/lib/navigation';
import { cn } from '@/lib/cn';

import { AnnouncementBar } from './announcement';
import { DesktopNav } from './desktop-nav';
import { HeaderBehaviour } from './header-behaviour';
import { MobileNav } from './mobile-nav';
import type { MobileNavData } from './mobile-nav-drawer';
import { UtilityBar } from './utility-bar';
import { Wordmark } from './wordmark';

export const HEADER_ID = 'site-header';

function IconLink({
  href,
  label,
  icon,
  className,
  searchTrigger = false,
  counter,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  className?: string;
  /** The search link: `HeaderBehaviour` opens the search panel from it (Prompt 08). */
  searchTrigger?: boolean;
  /** Prompt 09 B3: an empty count the lazy wiring fills after hydration (no layout shift). */
  counter?: 'cart' | 'wishlist';
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-label={label}
      data-search-trigger={searchTrigger ? '' : undefined}
      data-counter={counter}
      className={cn(
        'relative inline-flex size-11 items-center justify-center rounded-pill text-ink transition-colors duration-(--d-1) hover:bg-ink/6',
        className,
      )}
    >
      <Icon icon={icon} size={24} />
      {counter ? <span aria-hidden="true" data-count="" className="cw-count" hidden /> : null}
    </Link>
  );
}

/**
 * §5.1–§5.4 / D3: a server-rendered header with small client islands (dismiss, disclosure,
 * hamburger, condense). Desktop pages carry the mega panel's HTML; mobile pages do not (the
 * drawer covers them), which keeps ~150 links out of every phone's HTML.
 */
export function SiteHeader({
  id = HEADER_ID,
  device,
  siteName,
  announcement,
  topBar,
  main,
  counts = {},
  phone,
  whatsapp,
  mobileNav,
}: {
  /** Unique per page; /_cw/design renders both variants side by side. */
  id?: string;
  device: 'desktop' | 'mobile';
  siteName: string | null;
  announcement: Announcement | null;
  topBar: NavEntry[];
  main: NavEntry[];
  /** Category slug → product count (desktop mega panel). */
  counts?: Record<string, number>;
  phone: string | null;
  whatsapp: string | null;
  /** The drawer's data as the shell has it; slimmed here, before it ships as client props. */
  mobileNav: Omit<MobileNavData, 'menu' | 'topBar'> & { menu: NavEntry[]; topBar: NavEntry[] };
}) {
  return (
    <header id={id} data-site-header>
      <AnnouncementBar announcement={announcement} />
      <UtilityBar items={topBar} phone={phone} whatsapp={whatsapp} />
      <div data-header-bar className="relative border-b border-line bg-ivory">
        <Container width="wide" className="flex h-(--cw-header-h) items-center gap-2 lg:gap-6">
          {/*
           * 13A (D82, UX_AUDIT_12 row 24): from 1024 a grid whose last track is the icons' own
           * width (four 44 px links, 11rem). A streamed page can paint before the parser reaches
           * the icons, which come after the navigation's long markup (its panels); with flex the
           * navigation first took their space too, then shrank, and its centred row jumped.
           */}
          <div
            data-header-bar-inner
            className="flex w-full items-center gap-2 transition-transform duration-(--d-2) lg:grid lg:grid-cols-[auto_minmax(0,1fr)_11rem] lg:gap-6"
          >
            <MobileNav
              data={{
                ...mobileNav,
                menu: toDrawerEntries(mobileNav.menu),
                topBar: toDrawerEntries(mobileNav.topBar),
              }}
            />
            <Wordmark name={siteName} className="max-lg:mx-auto" />
            {device === 'desktop' ? (
              <nav aria-label="Main" className="hidden min-w-0 flex-1 justify-center lg:flex">
                <DesktopNav items={main} counts={counts} />
              </nav>
            ) : (
              <div className="hidden flex-1 lg:block" />
            )}
            <div className="flex items-center">
              <IconLink href="/search" label="Search" icon={Search} searchTrigger />
              <IconLink
                href="/wishlist"
                label="Wishlist"
                icon={Heart}
                counter="wishlist"
                className="max-lg:hidden"
              />
              <IconLink href="/account" label="Account" icon={User} className="max-lg:hidden" />
              <IconLink href="/cart" label="Cart" icon={ShoppingBag} counter="cart" />
            </div>
          </div>
        </Container>
      </div>
      <HeaderBehaviour headerId={id} publish={id === HEADER_ID} />
    </header>
  );
}
