import { cacheLife } from 'next/cache';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

import { Container } from '@/components/layout/container';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { AdminLink } from '@/components/ui/admin-link';
import { buttonClasses } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { bannerCta } from '@/lib/banner';
import { cn } from '@/lib/cn';
import { readableColours } from '@/lib/color';
import type { Banner, Store } from '@/lib/data/content';
import type { SiteSettings, SocialNetwork } from '@/lib/data/settings';
import { plural } from '@/lib/format';
import { devWarn } from '@/lib/log';
import { resolveImage } from '@/lib/media/resolve';
import type { NavEntry } from '@/lib/navigation';
import { STORES_PATH } from '@/lib/urls';

import { telHref, whatsappHref } from './utility-bar';
import { Wordmark } from './wordmark';

const SOCIAL_LABEL: Record<SocialNetwork, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  pinterest: 'Pinterest',
  linkedin: 'LinkedIn',
};

/** The © year, cached like other page data (Cache Components forbids reading the clock in a prerender). */
async function currentYear(): Promise<number> {
  'use cache';
  cacheLife('days');
  return new Date().getFullYear();
}

interface Column {
  id: string;
  title: string;
  links: NavEntry[];
}

/**
 * FOOTER_PRIMARY: a top-level item with children becomes a headed column; a flat menu becomes
 * one column headed by the menu's name (§5.6).
 */
export function footerColumns(menuName: string | null, entries: NavEntry[]): Column[] {
  const grouped = entries.filter((entry) => entry.children.length > 0);
  const flat = entries.filter((entry) => entry.children.length === 0);
  const columns = grouped.map((entry) => ({
    id: entry.id,
    title: entry.label,
    links: entry.children,
  }));
  if (flat.length > 0) {
    columns.push({ id: 'footer-flat', title: shortMenuName(menuName), links: flat });
  }
  return columns;
}

/** "Footer — Customer care" → "Customer care" (the admin prefixes menu names with their area). */
function shortMenuName(name: string | null): string {
  const title = name
    ?.split(/\s+[—–-]\s+/)
    .pop()
    ?.trim();
  return title && title.length > 0 ? title : 'Help';
}

function LinkList({ links }: { links: NavEntry[] }) {
  return (
    <ul
      className={
        links.length > 8
          ? 'flex flex-col gap-1 lg:block lg:columns-2 lg:gap-x-6'
          : 'flex flex-col gap-1'
      }
    >
      {links.map((link) =>
        link.href ? (
          <li key={link.id}>
            <AdminLink href={link.href} newTab={link.newTab} className="cw-foot-link">
              {link.label}
            </AdminLink>
          </li>
        ) : null,
      )}
    </ul>
  );
}

/** A link column: an accordion on phones, an open column from 768 (§5.6, zero JavaScript). */
export function FooterColumn({ column }: { column: Column }) {
  return (
    <div className={column.links.length > 8 ? 'lg:col-span-2' : undefined}>
      <details className="group border-b border-line md:hidden">
        <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between text-body font-semibold text-ink [&::-webkit-details-marker]:hidden">
          {column.title}
          <span
            aria-hidden="true"
            className="text-ink-soft transition-transform duration-(--d-2) group-open:rotate-180"
          >
            ▾
          </span>
        </summary>
        <div className="pb-4">
          <LinkList links={column.links} />
        </div>
      </details>
      <div className="hidden md:block">
        <h2 className="mb-3 text-small font-semibold tracking-[0.06em] text-ink uppercase">
          {column.title}
        </h2>
        <LinkList links={column.links} />
      </div>
    </div>
  );
}

/**
 * One contact line. A link's line is a 44 px touch target below 1024 px (12A C, D68): the lines
 * stack, so only real height keeps neighbouring targets apart; from 1024 it is as before.
 */
function ContactRow({
  icon,
  link = false,
  children,
}: {
  icon: typeof Phone;
  link?: boolean;
  children: ReactNode;
}) {
  return (
    <li
      className={cn(
        'flex gap-3 text-small text-ink-soft',
        link ? 'max-lg:items-center lg:items-start' : 'items-start',
      )}
    >
      <Icon icon={icon} size={16} className={cn('shrink-0', link ? 'lg:mt-1' : 'mt-1')} />
      <span>{children}</span>
    </li>
  );
}

const CONTACT_LINK = 'max-lg:inline-flex max-lg:min-h-11 max-lg:items-center hover:text-ink';

/**
 * The FOOTER banner above the columns (§5.6 as amended, DECISIONS D23): the 3:2 image, then its
 * headline, subheadline and button, each only when the admin set it. With any text, the image
 * takes 7 of 12 columns and the text sits beside it (below it on phones) in the banner's own
 * colours when that pair is AA, else on oat. With a button, the image links to the same place
 * (hidden from assistive technology and the tab order: the button is the one named link).
 */
export function FooterBanner({ banner }: { banner: Banner }) {
  const headline = banner.headline?.trim() || null;
  const subheadline = banner.subheadline?.trim() || null;
  const cta = bannerCta(banner);
  const hasText = Boolean(headline || subheadline || cta);
  const image = resolveImage(banner.media, {
    frame: 3 / 2,
    slot: 'footer-panel',
    alt: banner.altText ?? '',
    crop: true,
  });
  if (!image && !hasText) return null;

  const colours = readableColours(banner.backgroundHex, banner.textHex);
  if (!colours && (banner.backgroundHex || banner.textHex)) {
    devWarn('footer banner: its colours are below 4.5:1 (or not colours); using ink on oat.');
  }
  const panelStyle = colours
    ? ({
        backgroundColor: colours.background,
        color: colours.text,
        '--cw-panel-bg': colours.background,
        '--cw-panel-fg': colours.text,
      } as CSSProperties)
    : undefined;

  const picture = image ? (
    <span className="relative block aspect-[3/2] overflow-hidden bg-bg-media">
      <ResponsiveImage
        image={image}
        slot={hasText ? 'footerPanelSplit' : 'footerPanel'}
        className="absolute inset-0 size-full"
      />
    </span>
  ) : null;

  return (
    <Container width="wide" className="pt-10">
      <div
        data-footer-banner
        className={cn(
          'overflow-hidden rounded-sm',
          image && hasText && 'grid md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]',
        )}
      >
        {picture && cta ? (
          <AdminLink href={cta.href} tabIndex={-1} aria-hidden="true" className="block">
            {picture}
          </AdminLink>
        ) : (
          picture
        )}
        {hasText ? (
          <div
            className={cn(
              'flex flex-col justify-center gap-4 p-6 md:p-10',
              !colours && 'bg-oat text-ink',
            )}
            style={panelStyle}
          >
            {headline ? <p className="font-display text-h2">{headline}</p> : null}
            {subheadline ? (
              <p className={cn('max-w-(--cw-prose) text-body', !colours && 'text-ink-soft')}>
                {subheadline}
              </p>
            ) : null}
            {cta ? (
              <AdminLink
                href={cta.href}
                className={buttonClasses({
                  variant: cta.variant,
                  size: 'compact',
                  tone: colours ? 'panel' : 'default',
                  className: 'self-start',
                })}
              >
                {cta.label}
              </AdminLink>
            ) : null}
          </div>
        ) : null}
      </div>
    </Container>
  );
}

export const FOOTER_STORE_LIMIT = 3;

/** The flagship first, then the API's order; at most three, and how many more there are. */
export function footerStores(stores: readonly Store[]): { visible: Store[]; more: number } {
  const ordered = [
    ...stores.filter((store) => store.isFlagship),
    ...stores.filter((store) => !store.isFlagship),
  ];
  return {
    visible: ordered.slice(0, FOOTER_STORE_LIMIT),
    more: Math.max(0, ordered.length - FOOTER_STORE_LIMIT),
  };
}

/**
 * "Visit us" (§5.6 as amended, D23): up to three stores, then "+N more showrooms", which links
 * to the store list only once that page exists (`STORES_PATH`).
 */
export function FooterStores({
  stores,
  moreHref = STORES_PATH,
}: {
  stores: readonly Store[];
  moreHref?: string | null;
}) {
  const { visible, more } = footerStores(stores);
  if (visible.length === 0) return null;
  const moreLabel = `+${plural(more, { one: 'more showroom', other: 'more showrooms' })}`;
  return (
    <div>
      <h2 className="mb-3 text-small font-semibold tracking-[0.06em] text-ink uppercase">
        Visit us
      </h2>
      <ul className="flex flex-col gap-4">
        {visible.map((store) => (
          <li key={store.id} className="text-small text-ink-soft">
            <p className="font-medium text-ink">{store.name}</p>
            {store.city ? <p>{store.city}</p> : null}
            {store.mapsUrl ? (
              <a
                href={store.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-action underline underline-offset-4 md:min-h-9"
              >
                Directions
              </a>
            ) : null}
          </li>
        ))}
      </ul>
      {more > 0 ? (
        moreHref ? (
          <Link
            href={moreHref}
            prefetch={false}
            className="mt-3 inline-flex min-h-11 items-center text-small font-medium text-action underline underline-offset-4 md:min-h-9"
          >
            {moreLabel}
          </Link>
        ) : (
          <p className="mt-3 text-small text-ink-soft">{moreLabel}</p>
        )
      ) : null}
    </div>
  );
}

/**
 * §5.6 / D4 / PAGE_BLUEPRINTS §2, entirely data-driven: brand, Shop (MAIN groups), FOOTER_PRIMARY
 * columns, Visit us (stores), Contact (settings), the optional image panel (FOOTER banner) and the
 * legal strip (FOOTER_SECONDARY). Every region disappears when its data does.
 */
export async function SiteFooter({
  settings,
  shop,
  primaryName,
  primary,
  legal,
  stores,
  banner,
}: {
  settings: SiteSettings;
  shop: NavEntry[];
  primaryName: string | null;
  primary: NavEntry[];
  legal: NavEntry[];
  stores: Store[];
  banner: Banner | null;
}) {
  const year = await currentYear();
  const columns = [
    ...(shop.length > 0 ? [{ id: 'footer-shop', title: 'Shop', links: shop }] : []),
    ...footerColumns(primaryName, primary),
  ];
  const hasStores = stores.length > 0;
  const middle =
    columns.reduce((tracks, column) => tracks + (column.links.length > 8 ? 2 : 1), 0) +
    (hasStores ? 1 : 0);

  return (
    <footer className="mt-auto border-t border-line bg-cream">
      {banner ? <FooterBanner banner={banner} /> : null}
      <Container
        width="wide"
        className="grid gap-x-10 gap-y-8 py-12 md:grid-cols-2 lg:grid-cols-(--cw-footer-grid) lg:py-18"
        style={{
          '--cw-footer-grid': `minmax(0,1.5fr) repeat(${Math.max(middle, 1)}, minmax(0,1fr)) minmax(0,1.5fr)`,
        }}
      >
        <div className="flex flex-col gap-4 md:col-span-2 lg:col-span-1">
          <Wordmark name={settings.name} />
          {settings.uspLines.length > 0 ? (
            <ul className="flex flex-col gap-1.5 text-small text-ink">
              {settings.uspLines.map((line) => (
                <li key={line} className="flex gap-2">
                  <span aria-hidden="true" className="text-walnut">
                    •
                  </span>
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
          {settings.description ? (
            <p className="max-w-(--cw-prose) text-small text-ink-soft">{settings.description}</p>
          ) : null}
        </div>

        {columns.map((column) => (
          <FooterColumn key={column.id} column={column} />
        ))}

        {hasStores ? <FooterStores stores={stores} /> : null}

        <div className="md:col-span-2 lg:col-span-1">
          <h2 className="mb-3 text-small font-semibold tracking-[0.06em] text-ink uppercase">
            Contact
          </h2>
          <ul className="flex flex-col gap-1 lg:gap-2.5">
            {settings.phone ? (
              <ContactRow icon={Phone} link>
                <a href={telHref(settings.phone)} className={cn(CONTACT_LINK, 'tabular')}>
                  {settings.phone}
                </a>
              </ContactRow>
            ) : null}
            {settings.whatsapp ? (
              <ContactRow icon={MessageCircle} link>
                <a
                  href={whatsappHref(settings.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={CONTACT_LINK}
                >
                  WhatsApp
                </a>
              </ContactRow>
            ) : null}
            {settings.email ? (
              <ContactRow icon={Mail} link>
                <a href={`mailto:${settings.email}`} className={cn(CONTACT_LINK, 'break-all')}>
                  {settings.email}
                </a>
              </ContactRow>
            ) : null}
            {settings.address ? <ContactRow icon={MapPin}>{settings.address}</ContactRow> : null}
            {settings.businessHours ? (
              <ContactRow icon={Clock}>{settings.businessHours}</ContactRow>
            ) : null}
          </ul>
          {settings.social.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-1">
              {settings.social.map((social) => (
                <li key={social.network}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-pill px-3 text-small text-ink-soft transition-colors hover:bg-oat hover:text-ink"
                  >
                    {SOCIAL_LABEL[social.network]}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Container>

      <div className="bg-ink text-small text-cream">
        <Container
          width="wide"
          className="flex flex-col gap-3 py-5 md:flex-row md:flex-wrap md:items-center md:justify-between"
        >
          <p className="tabular">
            © {year} {settings.name}
          </p>
          {legal.length > 0 ? (
            <ul className="flex flex-wrap gap-x-5 gap-y-1">
              {legal.map((link) =>
                link.href ? (
                  <li key={link.id}>
                    <Link
                      href={link.href}
                      prefetch={false}
                      className="inline-flex min-h-11 items-center hover:text-white md:min-h-9"
                    >
                      {link.label}
                    </Link>
                  </li>
                ) : null,
              )}
            </ul>
          ) : null}
          {settings.gstin ? <p className="tabular">GSTIN {settings.gstin}</p> : null}
        </Container>
      </div>
    </footer>
  );
}
