import type { ReactNode } from 'react';

import type { PublicImageDto } from '@shared/types/storefront';

import { Container } from '@/components/layout/container';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Breadcrumbs, type Crumb } from '@/components/seo/structured-data';
import { plural } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';

/** Descriptions longer than this are clamped to three lines behind "Read more" (CSS only). */
const CLAMP_AFTER = 180;

/**
 * B2, 14C B4 (outcome 4): the listing header is one band. The banner, when there is one (≤ 288
 * px tall on desktop, 200 px on phones, cover crop around the focal point, the page's priority
 * image), sits over the cream panel; the panel holds the eyebrow, the h1 with its count, the
 * short description (clamped behind a native "Read more" when long) and what the page adds
 * (the sub-categories).
 */
export function CatalogHeader({
  crumbs,
  eyebrow,
  title,
  count,
  shortDescription,
  banner,
  mobileBanner,
  children,
}: {
  crumbs: Crumb[];
  eyebrow: string | null;
  title: string;
  count: number | null;
  shortDescription: string | null;
  banner: PublicImageDto | null;
  mobileBanner: PublicImageDto | null;
  children?: ReactNode;
}) {
  const desktop = resolveImage(banner, {
    frame: 'natural',
    slot: 'listing-banner',
    alt: '',
    lqip: true,
  });
  const phone = resolveImage(mobileBanner, { frame: 'natural', slot: 'listing-banner-mobile' });
  const counted =
    count !== null && count > 0 ? plural(count, { one: 'product', other: 'products' }) : null;

  return (
    <header className="bg-bg">
      <Container className="pt-5 pb-2">
        <Breadcrumbs trail={crumbs} />
      </Container>
      <Container className="pb-6">
        <div data-listing-header="" className="overflow-hidden rounded-md bg-cream">
          {desktop ? (
            <div className="relative h-50 bg-bg-media lg:h-72">
              <ResponsiveImage
                image={desktop}
                slot="hero"
                priority
                art={phone ? [{ media: '(max-width: 767px)', image: phone }] : []}
                className="absolute inset-0 size-full"
              />
            </div>
          ) : null}
          <div className="flex flex-col gap-3 px-6 py-7 lg:px-10 lg:py-10">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="font-display text-h1 text-ink">{title}</h1>
              {counted ? (
                <p className="text-small text-ink-soft tabular" data-category-count="">
                  {counted}
                </p>
              ) : null}
            </div>
            {shortDescription ? (
              shortDescription.length > CLAMP_AFTER ? (
                <details className="group/lead max-w-[68ch]">
                  <summary className="cursor-pointer list-none text-body text-ink-soft [&::-webkit-details-marker]:hidden">
                    <span className="line-clamp-3 group-open/lead:line-clamp-none">
                      {shortDescription}
                    </span>
                    <span className="mt-1 inline-block text-small font-medium text-action underline underline-offset-4 group-open/lead:hidden">
                      Read more
                    </span>
                  </summary>
                </details>
              ) : (
                <p className="max-w-[68ch] text-body text-ink-soft">{shortDescription}</p>
              )
            ) : null}
            {children}
          </div>
        </div>
      </Container>
    </header>
  );
}

/** A plain-text description (admin textarea): paragraphs, collapsed after about six lines. */
export function PlainDescription({ title, text }: { title: string; text: string | null }) {
  const paragraphs = (text ?? '')
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return null;
  return (
    <Container width="wide" className="py-(--cw-section-y)">
      <section aria-labelledby="about-heading" className="max-w-[68ch]">
        <h2 id="about-heading" className="font-display text-h3 text-ink">
          About {title}
        </h2>
        <details className="group/desc mt-4">
          <summary className="cursor-pointer list-none text-body text-ink-soft [&::-webkit-details-marker]:hidden">
            <span className="line-clamp-6 group-open/desc:hidden">{paragraphs.join(' ')}</span>
            <span className="mt-2 inline-block text-small font-medium text-action underline underline-offset-4 group-open/desc:hidden">
              Read more
            </span>
          </summary>
          <div className="flex flex-col gap-4 text-body text-ink-soft">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </details>
      </section>
    </Container>
  );
}
