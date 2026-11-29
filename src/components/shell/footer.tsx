import { cacheLife } from 'next/cache';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { Container } from '@/components/layout/container';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Icon } from '@/components/ui/icon';
import type { Banner, Store } from '@/lib/data/content';
import type { SiteSettings, SocialNetwork } from '@/lib/data/settings';
import { resolveImage } from '@/lib/media/resolve';
import type { NavEntry } from '@/lib/navigation';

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
            <Link
              href={link.href}
              prefetch={false}
              target={link.newTab ? '_blank' : undefined}
              rel={link.newTab ? 'noopener noreferrer' : undefined}
              className="inline-flex min-h-11 items-center text-small text-ink-soft transition-colors duration-(--d-1) hover:text-ink md:min-h-9"
            >
              {link.label}
            </Link>
          </li>
        ) : null,
      )}
    </ul>
  );
}

/** A link column: an accordion on phones, an open column from 768 (§5.6, zero JavaScript). */
function FooterColumn({ column }: { column: Column }) {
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

function ContactRow({ icon, children }: { icon: typeof Phone; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 text-small text-ink-soft">
      <Icon icon={icon} size={16} className="mt-1 shrink-0" />
      <span>{children}</span>
    </li>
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
  const panel = banner
    ? resolveImage(banner.media, {
        frame: 3 / 2,
        slot: 'footer-panel',
        alt: banner.altText ?? '',
        crop: true,
      })
    : null;
  const visible = stores.slice(0, 2);
  const middle =
    columns.reduce((tracks, column) => tracks + (column.links.length > 8 ? 2 : 1), 0) +
    (visible.length > 0 ? 1 : 0);

  return (
    <footer className="mt-auto border-t border-line bg-cream">
      {panel ? (
        <Container width="wide" className="pt-10">
          <figure className="overflow-hidden rounded-sm">
            <span className="relative block aspect-[3/2] overflow-hidden">
              <ResponsiveImage
                image={panel}
                slot="footerPanel"
                className="absolute inset-0 size-full"
              />
            </span>
            {banner?.headline ? (
              <figcaption className="mt-3 text-small text-ink-soft">{banner.headline}</figcaption>
            ) : null}
          </figure>
        </Container>
      ) : null}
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

        {visible.length > 0 ? (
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
          </div>
        ) : null}

        <div className="md:col-span-2 lg:col-span-1">
          <h2 className="mb-3 text-small font-semibold tracking-[0.06em] text-ink uppercase">
            Contact
          </h2>
          <ul className="flex flex-col gap-2.5">
            {settings.phone ? (
              <ContactRow icon={Phone}>
                <a href={telHref(settings.phone)} className="tabular hover:text-ink">
                  {settings.phone}
                </a>
              </ContactRow>
            ) : null}
            {settings.whatsapp ? (
              <ContactRow icon={MessageCircle}>
                <a
                  href={whatsappHref(settings.whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-ink"
                >
                  WhatsApp
                </a>
              </ContactRow>
            ) : null}
            {settings.email ? (
              <ContactRow icon={Mail}>
                <a href={`mailto:${settings.email}`} className="break-all hover:text-ink">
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
