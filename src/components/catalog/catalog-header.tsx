import type { ReactNode } from 'react';

import type { PublicImageDto } from '@shared/types/storefront';

import { Container } from '@/components/layout/container';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Breadcrumbs, type Crumb } from '@/components/seo/structured-data';
import { plural } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';

/**
 * B2: the listing header. With a banner, a band (≤ 320 px tall on desktop, 200 px on phones,
 * cover crop around the focal point, the page's priority image) with the h1 on an ink scrim
 * (§6.3); otherwise the typographic cream band (D10). Then the count and the short description.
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

  const heading = (
    <>
      {eyebrow ? <p className="mb-2 eyebrow">{eyebrow}</p> : null}
      <h1 className="font-display text-h1">{title}</h1>
    </>
  );

  return (
    <header className="bg-bg">
      <Container width="wide" className="pt-5 pb-2">
        <Breadcrumbs trail={crumbs} />
      </Container>
      {desktop ? (
        <Container width="wide">
          <div className="relative h-50 overflow-hidden rounded-md bg-bg-media lg:h-80">
            <ResponsiveImage
              image={desktop}
              slot="hero"
              priority
              art={phone ? [{ media: '(max-width: 767px)', image: phone }] : []}
              className="absolute inset-0 size-full"
            />
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-ink/70 via-ink/25 to-transparent p-6 text-white lg:p-10 [&_.eyebrow]:text-white/90">
              {heading}
            </div>
          </div>
        </Container>
      ) : (
        <Container width="wide">
          <div className="rounded-md bg-cream px-6 py-8 text-ink lg:px-10 lg:py-12">{heading}</div>
        </Container>
      )}
      <Container width="wide" className="flex flex-col gap-2 pt-4 pb-6">
        {counted ? (
          <p className="text-small text-ink-soft tabular" data-category-count="">
            {counted}
          </p>
        ) : null}
        {shortDescription ? (
          <p className="max-w-[68ch] text-body text-ink-soft">{shortDescription}</p>
        ) : null}
        {children}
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
