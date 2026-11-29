import type { Metadata } from 'next';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { ProductCard } from '@/components/product/product-card';
import { SiteFooter } from '@/components/shell/footer';
import { SiteHeader } from '@/components/shell/header';
import { telHref, whatsappHref } from '@/components/shell/utility-bar';
import { Badge, Chip, StatusPill } from '@/components/ui/badge';
import { Button, buttonClasses } from '@/components/ui/button';
import { Accordion, Skeleton } from '@/components/ui/display';
import { Checkbox, Radio, Select, TextArea, TextField } from '@/components/ui/field';
import { Price } from '@/components/ui/price';
import { getNewArrivals } from '@/lib/data/catalog';
import { getShellData, shopLinks } from '@/lib/data/shell';
import type { NavEntry } from '@/lib/navigation';

export const metadata: Metadata = {
  title: 'Design system',
  robots: { index: false, follow: false },
};

const COLOURS = [
  'ivory',
  'cream',
  'oat',
  'sand',
  'porcelain',
  'ink',
  'ink-soft',
  'input',
  'clay',
  'clay-dark',
  'clay-deep',
  'walnut',
  'sage',
  'success',
  'warning',
  'danger',
  'info',
];
const TYPE = [
  ['display', 'font-display text-display'],
  ['h1', 'font-display text-h1'],
  ['h2', 'font-display text-h2'],
  ['h3', 'font-display text-h3 font-medium'],
  ['h4', 'text-h4 font-semibold'],
  ['eyebrow', 'eyebrow'],
  ['body-lg', 'text-body-lg'],
  ['body', 'text-body'],
  ['small', 'text-small'],
  ['caption', 'text-caption'],
  ['micro', 'text-micro font-semibold uppercase'],
] as const;
const SPACING = [2, 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 120, 160];
const NAV_SPECIMENS = [6, 7, 9] as const;

/** `count` top-level items from the live menu, repeated in order (fresh ids for React keys). */
function navSpecimen(main: NavEntry[], count: number): NavEntry[] {
  return Array.from({ length: count }, (_, index) => {
    const item = main[index % main.length] as NavEntry;
    return { ...item, id: `${item.id}-specimen-${index}` };
  });
}

function Board({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-10" aria-label={title}>
      <h2 className="mb-6 font-display text-h2 text-ink">{title}</h2>
      {children}
    </section>
  );
}

/** B14 `/_cw/design` (development / preview only): every token, primitive and shell variant. */
export default async function DesignPage() {
  const [desktop, mobile, cards] = await Promise.all([
    getShellData('desktop'),
    getShellData('mobile'),
    getNewArrivals(2),
  ]);
  const { settings } = desktop;
  const enquiry = desktop.main.find((item) => item.leadFormKey) ?? null;
  const card = cards[0] ?? null;
  const mobileNav = (shell: typeof desktop) => ({
    menu: shell.mobile,
    topBar: shell.topBar,
    phone: shell.settings.phone,
    phoneHref: shell.settings.phone ? telHref(shell.settings.phone) : null,
    whatsappHref: shell.settings.whatsapp ? whatsappHref(shell.settings.whatsapp) : null,
  });

  return (
    <main className="mx-auto max-w-(--cw-container-wide) px-6 py-10">
      <h1 className="font-display text-h1 text-ink">Design system</h1>
      <p className="mt-2 text-small text-ink-soft">
        DESIGN_LANGUAGE §1–§5, rendered from the shipped tokens and components.
      </p>

      <Board title="Colour">
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {COLOURS.map((name) => (
            <li key={name} className="text-small">
              <span
                className="block h-16 rounded-sm ring-1 ring-line"
                style={{ backgroundColor: `var(--cw-${name})` }}
              />
              <span className="mt-2 block text-ink">--cw-{name}</span>
            </li>
          ))}
        </ul>
      </Board>

      <Board title="Type">
        <div className="flex flex-col gap-4">
          {TYPE.map(([token, className]) => (
            <div key={token} className="grid grid-cols-[7rem_1fr] items-baseline gap-4">
              <span className="text-caption text-ink-soft">--t-{token}</span>
              <p className={`${className} text-ink`}>
                {settings.uspLines[0] ?? settings.name ?? token}
              </p>
            </div>
          ))}
        </div>
      </Board>

      <Board title="Spacing, radius and elevation">
        <ul className="flex flex-col gap-2">
          {SPACING.map((space, index) => (
            <li key={space} className="flex items-center gap-4 text-caption text-ink-soft">
              <span className="w-16">--s-{index + 1}</span>
              <span className="h-3 rounded-sm bg-clay-dark" style={{ width: space }} />
              <span className="tabular">{space}px</span>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap gap-6">
          {['sm', 'md', 'lg', 'pill'].map((radius) => (
            <div
              key={radius}
              className="flex size-24 items-center justify-center bg-oat text-caption"
              style={{ borderRadius: `var(--r-${radius})` }}
            >
              --r-{radius}
            </div>
          ))}
          <div className="flex size-24 items-center justify-center rounded-md bg-porcelain text-caption shadow-1">
            shadow-1
          </div>
          <div className="flex size-24 items-center justify-center rounded-md bg-porcelain text-caption shadow-2">
            shadow-2
          </div>
        </div>
      </Board>

      <Board title="Buttons">
        <div className="flex flex-col gap-4">
          {(['primary', 'secondary', 'tertiary', 'quiet', 'destructive'] as const).map(
            (variant) => (
              <div key={variant} className="flex flex-wrap items-center gap-3">
                <Button variant={variant}>{variant}</Button>
                <Button variant={variant} size="compact">
                  Compact
                </Button>
                <Button variant={variant} size="chip">
                  Chip
                </Button>
                <Button variant={variant} loading>
                  Loading
                </Button>
                <Button variant={variant} disabledReason="Shown for the design review">
                  Unavailable
                </Button>
              </div>
            ),
          )}
          {enquiry?.leadFormKey ? (
            <EnquiryButton
              formKey={enquiry.leadFormKey}
              title={enquiry.label}
              className={buttonClasses({ variant: 'primary' })}
            >
              Open the enquiry dialog
            </EnquiryButton>
          ) : null}
        </div>
      </Board>

      <Board title="Form controls">
        <form className="grid max-w-3xl gap-4 sm:grid-cols-2">
          <TextField label="Name" name="design-name" autoComplete="name" />
          <TextField
            label="Phone"
            name="design-phone"
            inputMode="tel"
            error="Give an email address or a phone number so we can reply."
          />
          <Select label="City" name="design-city" defaultValue="">
            <option value="">Choose</option>
          </Select>
          <TextArea
            label="Message"
            name="design-message"
            hint="Helper text sits under the field."
          />
          <Checkbox label="Checkbox" name="design-check" />
          <fieldset>
            <legend className="text-small font-medium">Radio</legend>
            <Radio label="First" name="design-radio" value="1" />
            <Radio label="Second" name="design-radio" value="2" />
          </fieldset>
        </form>
      </Board>

      <Board title="Chips, badges, price, skeleton, accordion">
        <div className="flex flex-wrap items-center gap-3">
          <Chip>Chip</Chip>
          <Chip selected>Selected</Chip>
          <Chip disabledReason="Unavailable">Disabled</Chip>
          {card?.badges.map((badge) => (
            <Badge key={badge.code} label={badge.label} color={badge.color} />
          ))}
          <StatusPill status="success">In stock</StatusPill>
          <StatusPill status="warning">Only a few left</StatusPill>
          <StatusPill status="danger">Out of stock</StatusPill>
        </div>
        {card ? (
          <div className="mt-6">
            <Price
              pricePaise={card.pricePaise}
              compareAtPricePaise={card.compareAtPricePaise}
              savingsPercentBp={card.savingsPercentBp}
              showSavings={settings.showSavingsBadge}
              size="lg"
            />
          </div>
        ) : null}
        <div className="mt-6 grid max-w-md grid-cols-[6rem_1fr] gap-3">
          <Skeleton className="aspect-square" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        <div className="mt-6 max-w-2xl">
          <Accordion title="Accordion (native details)" defaultOpen>
            <p>{settings.description}</p>
          </Accordion>
        </div>
      </Board>

      {card ? (
        <Board title="Product card">
          <div className="grid max-w-3xl grid-cols-2 gap-6 sm:grid-cols-3">
            {cards.map((item) => (
              <ProductCard
                key={item.id}
                card={item}
                showSavings={settings.showSavingsBadge}
                monogram={settings.name?.charAt(0) ?? null}
              />
            ))}
          </div>
        </Board>
      ) : null}

      <Board title="Header — desktop and mobile variants">
        <div className="flex flex-col gap-8">
          <div className="overflow-hidden rounded-md ring-1 ring-line [&_[data-site-header]]:static">
            <SiteHeader
              id="design-header-desktop"
              device="desktop"
              siteName={settings.name}
              announcement={desktop.announcement}
              topBar={desktop.topBar}
              main={desktop.main}
              phone={settings.phone}
              whatsapp={settings.whatsapp}
              mobileNav={mobileNav(desktop)}
            />
          </div>
          <div className="max-w-sm overflow-hidden rounded-md ring-1 ring-line [&_[data-site-header]]:static">
            <SiteHeader
              id="design-header-mobile"
              device="mobile"
              siteName={settings.name}
              announcement={mobile.announcement}
              topBar={mobile.topBar}
              main={mobile.main}
              phone={settings.phone}
              whatsapp={settings.whatsapp}
              mobileNav={mobileNav(mobile)}
            />
          </div>
        </div>
      </Board>

      {desktop.main.length > 0 ? (
        <Board title="Main navigation — 6, 7 and 9 items (priority+)">
          <p className="mb-6 max-w-(--cw-prose) text-small text-ink-soft">
            The live MAIN items, repeated in order to reach each count. Labels never wrap; what does
            not fit at this width moves into More (D25).
          </p>
          <div className="flex flex-col gap-8">
            {NAV_SPECIMENS.map((count) => (
              <div
                key={count}
                data-nav-specimen={count}
                className="overflow-hidden rounded-md ring-1 ring-line [&_[data-site-header]]:static"
              >
                <SiteHeader
                  id={`design-nav-${count}`}
                  device="desktop"
                  siteName={settings.name}
                  announcement={null}
                  topBar={[]}
                  main={navSpecimen(desktop.main, count)}
                  phone={null}
                  whatsapp={null}
                  mobileNav={mobileNav(desktop)}
                />
              </div>
            ))}
          </div>
        </Board>
      ) : null}

      <Board title="Footer">
        <div className="overflow-hidden rounded-md ring-1 ring-line">
          <SiteFooter
            settings={settings}
            shop={shopLinks(desktop.main)}
            primaryName={desktop.footerPrimaryName}
            primary={desktop.footerPrimary}
            legal={desktop.footerSecondary}
            stores={desktop.stores}
            banner={desktop.footerBanner}
          />
        </div>
      </Board>
    </main>
  );
}
