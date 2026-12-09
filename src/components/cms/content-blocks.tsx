import { clsx } from 'clsx';
import type { CSSProperties } from 'react';

import { Container } from '@/components/layout/container';
import { bandClass, Section } from '@/components/layout/section';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { AdminLink } from '@/components/ui/admin-link';
import { buttonClasses } from '@/components/ui/button';
import { EnquiryLink } from '@/components/enquiry/enquiry-link';
import type { BlockImage, BlockOf, Cta } from '@/lib/cms/blocks';
import { heroText } from '@/lib/color';
import { resolveImage } from '@/lib/media/resolve';
import { paragraphs } from '@/lib/format';
import { FAQ_PATH } from '@/lib/urls';

import { CmsHtml } from './cms-html';
import type { BlockContext } from './context';
import { StoreCard } from './store-card';
import { VideoFacade } from './video-facade';

function CtaLink({ cta, tone = 'default' }: { cta: Cta; tone?: 'default' | 'panel' }) {
  return (
    <AdminLink
      href={cta.href}
      className={buttonClasses({
        variant: cta.variant,
        tone: cta.variant === 'primary' ? 'default' : tone,
      })}
    >
      {cta.label}
    </AdminLink>
  );
}

/** An item's 40 px icon, when the media resolves. */
function iconOf(media: BlockImage | null) {
  return resolveImage(media, { frame: 'natural', slot: 'cms-icon', alt: '' });
}

function Icon40({ media }: { media: BlockImage | null }) {
  const icon = iconOf(media);
  return icon ? (
    <span className="relative block size-10 shrink-0">
      <ResponsiveImage
        image={icon}
        slot="icon"
        alt=""
        fit="contain"
        className="absolute inset-0 size-full"
      />
    </span>
  ) : null;
}

/**
 * USP_STRIP: short selling points on a cream band, one designed set (14C B4): 2 a row on phones,
 * 3 from 768, 4 from 1024. Icons only when every item has one; otherwise each item opens with the
 * same walnut hairline, so the strip never mixes an icon tile with bare text.
 */
export function UspStrip({ block, ctx }: { block: BlockOf<'USP_STRIP'>; ctx: BlockContext }) {
  const icons = block.items.every((item) => iconOf(item.media) !== null);
  return (
    <Section id={ctx.sectionId} band={ctx.band} block={block.type} className="py-8 md:py-10">
      <ul data-set="promises" className="cw-set">
        {block.items.map((item) => (
          <li
            key={item.key}
            className={clsx('flex items-start gap-3', !icons && 'border-t border-walnut/25 pt-4')}
          >
            {icons ? <Icon40 media={item.media} /> : null}
            <span className="flex flex-col gap-1">
              <span className="text-body font-medium text-ink">{item.title}</span>
              {item.subtitle ? (
                <span className="text-small text-ink-soft">{item.subtitle}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** TRUST_BADGES: guarantees as a quiet set (14C B4); marks only when every badge has one. */
export function TrustBadges({ block, ctx }: { block: BlockOf<'TRUST_BADGES'>; ctx: BlockContext }) {
  const icons = block.items.every((item) => iconOf(item.media) !== null);
  return (
    <Section id={ctx.sectionId} band={ctx.band} block={block.type}>
      <ul data-set="badges" className="cw-set">
        {block.items.map((item) => (
          <li key={item.key} className="flex items-start gap-3 border-t border-walnut/25 pt-4">
            {icons ? <Icon40 media={item.media} /> : null}
            <span className="flex flex-col gap-1">
              <span className="text-body font-medium text-ink">{item.label}</span>
              {item.caption ? (
                <span className="text-small text-ink-soft">{item.caption}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** RICH_TEXT: sanitised HTML in the prose measure, left or centred, within the admin's width. */
export function RichText({ block, ctx }: { block: BlockOf<'RICH_TEXT'>; ctx: BlockContext }) {
  const style: CSSProperties | undefined = block.maxWidthPx
    ? { maxWidth: `${block.maxWidthPx}px` }
    : undefined;
  return (
    <div
      id={ctx.sectionId}
      data-block={block.type}
      className={clsx('py-(--cw-section-y)', ctx.band === 'dark' && bandClass(ctx.band))}
    >
      <Container>
        <div
          className={clsx('max-w-(--cw-prose)', block.align === 'CENTER' && 'mx-auto text-center')}
          style={style}
        >
          <CmsHtml html={block.html} pageTitle={ctx.pageTitle} />
        </div>
      </Container>
    </div>
  );
}

/** CUSTOM_HTML: the same sanitised path; the prose styles apply, the admin's classes do not. */
export function CustomHtml({ block, ctx }: { block: BlockOf<'CUSTOM_HTML'>; ctx: BlockContext }) {
  return (
    <div id={ctx.sectionId} data-block={block.type} className="py-(--cw-section-y)">
      <Container>
        <CmsHtml html={block.html} />
      </Container>
    </div>
  );
}

/** IMAGE_WITH_TEXT: a 3:2 picture beside its text from 768 (the admin chooses the side). */
export function ImageWithText({
  block,
  ctx,
}: {
  block: BlockOf<'IMAGE_WITH_TEXT'>;
  ctx: BlockContext;
}) {
  const image = resolveImage(block.media, { frame: 3 / 2, slot: 'image-with-text', crop: true });
  const headingId = `${ctx.sectionId}-title`;
  return (
    <section
      id={ctx.sectionId}
      data-block={block.type}
      aria-labelledby={block.headline ? headingId : undefined}
      className={clsx('py-(--cw-section-y)', bandClass(ctx.band))}
    >
      <Container width="wide" className="grid items-center gap-8 md:grid-cols-2 md:gap-12">
        {image ? (
          <div
            className={clsx(
              'relative aspect-[3/2] overflow-hidden rounded-md bg-oat',
              block.imagePosition === 'RIGHT' && 'md:order-2',
            )}
          >
            <ResponsiveImage image={image} slot="half" className="absolute inset-0 size-full" />
          </div>
        ) : null}
        <div className={clsx('flex max-w-(--cw-prose) flex-col gap-4', !image && 'md:col-span-2')}>
          {block.headline ? (
            <h2 id={headingId} className="font-display text-h2 text-ink">
              {block.headline}
            </h2>
          ) : null}
          {paragraphs(block.body).map((text, index) => (
            <p key={index} className="text-body-lg text-ink-soft">
              {text}
            </p>
          ))}
          {block.cta ? (
            <div className="mt-2">
              <CtaLink cta={block.cta} />
            </div>
          ) : null}
        </div>
      </Container>
    </section>
  );
}

/** BANNER_FULL: one edge-to-edge picture, its text on the hero's scrim rule (§6.3). */
export function BannerFull({ block, ctx }: { block: BlockOf<'BANNER_FULL'>; ctx: BlockContext }) {
  const desktop = resolveImage(block.media, {
    frame: 21 / 9,
    slot: 'banner-desktop',
    crop: true,
    alt: block.alt ?? '',
  });
  const phone = resolveImage(block.mobileMedia ?? block.media, {
    frame: 4 / 5,
    slot: 'banner-mobile',
    crop: true,
    alt: block.alt ?? '',
  });
  const image = desktop ?? phone;
  if (!image) return null;
  const hasText = Boolean(block.headline || block.subheadline || block.cta);
  const colours = heroText(null);
  return (
    <section
      id={ctx.sectionId}
      data-block={block.type}
      aria-label={block.headline ?? undefined}
      className="relative aspect-[4/5] max-h-[560px] w-full overflow-hidden bg-oat md:aspect-[21/9] md:max-h-[560px]"
    >
      <ResponsiveImage
        image={image}
        art={phone && desktop ? [{ media: '(max-width: 767px)', image: phone }] : []}
        slot="hero"
        className="absolute inset-0 size-full"
      />
      {hasText ? (
        <>
          <div aria-hidden="true" className="cw-scrim-ink absolute inset-0" />
          <div className="absolute inset-0 mx-auto flex w-full max-w-(--cw-container-wide) items-end px-(--cw-gutter) pb-8 md:items-center md:pb-0">
            <div
              className="flex max-w-full flex-col gap-4 md:max-w-[60%] lg:max-w-[46%]"
              style={{ color: colours.text, '--cw-panel-fg': colours.text } as CSSProperties}
            >
              {block.headline ? (
                <h2 className="font-display text-h2 lg:text-h1">{block.headline}</h2>
              ) : null}
              {block.subheadline ? <p className="text-body-lg">{block.subheadline}</p> : null}
              {block.cta ? (
                <div>
                  <CtaLink cta={block.cta} tone="panel" />
                </div>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}

/** BANNER_SPLIT: two panels side by side from 768, each a picture with its text below it. */
export function BannerSplit({ block, ctx }: { block: BlockOf<'BANNER_SPLIT'>; ctx: BlockContext }) {
  return (
    <Section id={ctx.sectionId} band={ctx.band} width="wide" block={block.type}>
      <ul className={clsx('grid gap-(--cw-grid-gap)', block.panels.length > 1 && 'md:grid-cols-2')}>
        {block.panels.map((panel) => {
          const image = resolveImage(panel.media, {
            frame: 4 / 3,
            slot: 'banner-split',
            crop: true,
          });
          return (
            <li key={panel.key} className="flex flex-col gap-4">
              {image ? (
                <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-oat">
                  <ResponsiveImage
                    image={image}
                    slot="half"
                    className="absolute inset-0 size-full"
                  />
                </div>
              ) : null}
              <div className="flex flex-col gap-2">
                {panel.headline ? (
                  <h3 className="font-display text-h3 text-ink">{panel.headline}</h3>
                ) : null}
                {panel.subheadline ? (
                  <p className="text-body text-ink-soft">{panel.subheadline}</p>
                ) : null}
                {panel.cta ? (
                  <div>
                    <CtaLink cta={panel.cta} />
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** VIDEO_EMBED: a 16:9 facade (poster + play) for an allow-listed embed; its caption below. */
export function VideoEmbed({ block, ctx }: { block: BlockOf<'VIDEO_EMBED'>; ctx: BlockContext }) {
  if (!block.embedUrl) return null;
  const poster = resolveImage(block.poster, {
    frame: 16 / 9,
    slot: 'video-poster',
    crop: true,
    alt: '',
  });
  const title = block.caption ?? 'Video';
  return (
    <Section id={ctx.sectionId} band={ctx.band} block={block.type}>
      <figure className="flex flex-col gap-3">
        <div className="relative aspect-[16/9] overflow-hidden rounded-md bg-oat">
          <VideoFacade src={block.embedUrl} title={title}>
            {poster ? (
              <ResponsiveImage
                image={poster}
                slot="hero"
                alt=""
                className="absolute inset-0 size-full"
              />
            ) : null}
          </VideoFacade>
        </div>
        {block.caption ? (
          <figcaption className="text-small text-ink-soft">{block.caption}</figcaption>
        ) : null}
      </figure>
    </Section>
  );
}

function Stars({ ratingBp }: { ratingBp: number }) {
  const stars = Math.max(0, Math.min(5, Math.round(ratingBp / 10_000)));
  if (stars === 0) return null;
  return (
    <p className="text-walnut">
      <span aria-hidden="true">{'★'.repeat(stars)}</span>
      <span className="sr-only">Rated {stars} out of 5</span>
    </p>
  );
}

/** TESTIMONIALS: the quotes the admin chose (BC-20), as cards on a cream band. */
export function Testimonials({
  block,
  ctx,
}: {
  block: BlockOf<'TESTIMONIALS'>;
  ctx: BlockContext;
}) {
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      width="wide"
      block={block.type}
    >
      <ul data-set="testimonials" className="cw-set-cards">
        {block.items.map((item) => {
          const avatar = resolveImage(item.avatar, {
            frame: 1,
            slot: 'testimonial-avatar',
            crop: true,
            alt: '',
          });
          const byline = [item.authorRole, item.authorLocation].filter(Boolean).join(', ');
          return (
            <li key={item.id}>
              <figure className="flex h-full flex-col gap-4 rounded-md bg-porcelain p-6">
                {item.ratingBp ? <Stars ratingBp={item.ratingBp} /> : null}
                <blockquote className="max-w-[34em] font-display text-h4 leading-snug text-ink">
                  <p>“{item.quote}”</p>
                </blockquote>
                <figcaption className="mt-auto flex items-center gap-3">
                  {avatar ? (
                    <span className="relative block size-12 shrink-0 overflow-hidden rounded-pill">
                      <ResponsiveImage
                        image={avatar}
                        slot="avatar"
                        alt=""
                        className="absolute inset-0 size-full"
                      />
                    </span>
                  ) : null}
                  <span className="flex flex-col">
                    <span className="text-body font-medium text-ink">{item.authorName}</span>
                    {byline ? <span className="text-small text-ink-soft">{byline}</span> : null}
                  </span>
                </figcaption>
              </figure>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * FAQ_ACCORDION: native `<details>` (no JavaScript), answers through the sanitiser. 14C (one
 * grid): from 1024 the heading and "All questions" hold the left third and the answers the rest,
 * so both edges are the container's; on a phone the link follows the answers.
 */
export function FaqAccordion({
  block,
  ctx,
}: {
  block: BlockOf<'FAQ_ACCORDION'>;
  ctx: BlockContext;
}) {
  const headingId = `${ctx.sectionId}-title`;
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      labelledBy={block.title ? headingId : undefined}
      block={block.type}
    >
      <div className="grid gap-(--cw-heading-gap) [grid-template-areas:'head'_'list'_'more'] lg:grid-cols-[4fr_8fr] lg:grid-rows-[auto_1fr] lg:gap-x-(--cw-grid-gap) lg:[grid-template-areas:'head_list'_'more_list']">
        {block.title ? (
          <h2 id={headingId} className="font-display text-h2 text-text [grid-area:head]">
            {block.title}
          </h2>
        ) : null}
        <div className="divide-y divide-line border-y border-line [grid-area:list]">
          {block.faqs.map((faq) => (
            <details key={faq.id} className="group py-1">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                {faq.question}
                <span
                  aria-hidden="true"
                  className="text-h4 text-ink-soft transition-transform duration-(--d-2) group-open:rotate-45 motion-reduce:transition-none"
                >
                  +
                </span>
              </summary>
              <CmsHtml
                html={faq.answer}
                allowIframes={false}
                className="max-w-(--cw-prose) pb-4 text-ink-soft"
              />
            </details>
          ))}
        </div>
        <div className="[grid-area:more]">
          <AdminLink href={FAQ_PATH} className={buttonClasses({ variant: 'tertiary' })}>
            All questions
          </AdminLink>
        </div>
      </div>
    </Section>
  );
}

/** STORE_LOCATOR: the store cards of `/stores`; a directions link, no map embed. */
export function StoreLocator({
  block,
  ctx,
}: {
  block: BlockOf<'STORE_LOCATOR'>;
  ctx: BlockContext;
}) {
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      width="wide"
      block={block.type}
    >
      <ul data-set="showrooms" className="cw-set-cards">
        {block.stores.map((store) => (
          <li key={store.id}>
            <StoreCard store={store} />
          </li>
        ))}
      </ul>
    </Section>
  );
}

/** LEAD_FORM_CTA: an invitation to enquire; the link opens the enquiry dialog, or its page. */
export function LeadFormCta({
  block,
  ctx,
}: {
  block: BlockOf<'LEAD_FORM_CTA'>;
  ctx: BlockContext;
}) {
  if (!block.formKey || !block.headline) return null;
  const image = resolveImage(block.media, { frame: 3 / 2, slot: 'lead-form', crop: true, alt: '' });
  const headingId = `${ctx.sectionId}-title`;
  return (
    <section
      id={ctx.sectionId}
      data-block={block.type}
      aria-labelledby={headingId}
      className={clsx('py-(--cw-section-y)', bandClass(ctx.band))}
    >
      <Container
        width="wide"
        className={clsx('grid items-center gap-8', image && 'md:grid-cols-2 md:gap-12')}
      >
        {image ? (
          <div className="relative aspect-[3/2] overflow-hidden rounded-md bg-oat">
            <ResponsiveImage
              image={image}
              slot="half"
              alt=""
              className="absolute inset-0 size-full"
            />
          </div>
        ) : null}
        <div className="flex max-w-(--cw-prose) flex-col items-start gap-4">
          <h2 id={headingId} className="font-display text-h2 text-ink">
            {block.headline}
          </h2>
          {block.subheadline ? (
            <p className="text-body-lg text-ink-soft">{block.subheadline}</p>
          ) : null}
          <EnquiryLink
            formKey={block.formKey}
            title={block.headline}
            className={buttonClasses({ variant: 'primary' })}
          >
            {block.buttonLabel}
          </EnquiryLink>
        </div>
      </Container>
    </section>
  );
}

/** INSTAGRAM_GRID: uploaded squares (never fetched live), linked where the admin gave a link. */
export function InstagramGrid({
  block,
  ctx,
}: {
  block: BlockOf<'INSTAGRAM_GRID'>;
  ctx: BlockContext;
}) {
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      eyebrow={block.handle ?? undefined}
      width="wide"
      block={block.type}
    >
      <ul data-set="social" className="cw-set">
        {block.items.map((item) => {
          const image = resolveImage(item.media, { frame: 1, slot: 'instagram', crop: true });
          if (!image) return null;
          const picture = (
            <span className="relative block aspect-square overflow-hidden rounded-sm bg-oat @min-[24rem]:aspect-[4/3] @min-[40rem]:aspect-[21/9]">
              <ResponsiveImage image={image} slot="insta" className="absolute inset-0 size-full" />
            </span>
          );
          return (
            <li key={item.key}>
              {item.href ? (
                <AdminLink href={item.href} newTab={!item.href.startsWith('/')} className="block">
                  {picture}
                </AdminLink>
              ) : (
                picture
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/**
 * BRAND_STRIP: logos where they exist, names otherwise (there is no brand page to link to), each
 * in an equal cell of one designed set (14C B4).
 */
export function BrandStrip({ block, ctx }: { block: BlockOf<'BRAND_STRIP'>; ctx: BlockContext }) {
  return (
    <Section
      id={ctx.sectionId}
      band={ctx.band}
      title={block.title ?? undefined}
      width="wide"
      block={block.type}
    >
      <ul data-set="brands" className="cw-set">
        {block.brands.map((brand) => {
          const logo = resolveImage(brand.logo, {
            frame: 'natural',
            slot: 'brand-logo',
            alt: brand.name,
          });
          return (
            <li
              key={brand.id}
              className="flex min-h-20 items-center justify-center rounded-md border border-line px-4"
            >
              {logo ? (
                <span className="relative block h-12 w-32">
                  <ResponsiveImage
                    image={logo}
                    slot="logo"
                    alt={brand.name}
                    fit="contain"
                    className="absolute inset-0 size-full"
                  />
                </span>
              ) : (
                <span className="font-display text-h4 text-ink-soft">{brand.name}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** SPACER: the admin's breathing room (4–200 px), with an optional hairline. */
export function Spacer({ block, ctx }: { block: BlockOf<'SPACER'>; ctx: BlockContext }) {
  return (
    <div
      id={ctx.sectionId}
      data-block={block.type}
      aria-hidden="true"
      style={{ height: `${block.heightPx}px` }}
      className="flex items-center"
    >
      {block.showDivider ? (
        <Container>
          <hr className="border-line" />
        </Container>
      ) : null}
    </div>
  );
}
