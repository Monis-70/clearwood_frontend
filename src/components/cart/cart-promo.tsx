import type { CSSProperties } from 'react';

import { Container } from '@/components/layout/container';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { AdminLink } from '@/components/ui/admin-link';
import { buttonClasses } from '@/components/ui/button';
import { bannerCta } from '@/lib/banner';
import { cn } from '@/lib/cn';
import { readableColours } from '@/lib/color';
import type { Banner } from '@/lib/data/content';
import { resolveImage } from '@/lib/media/resolve';

/**
 * Prompt 09 B8 (lead decision 9: BC-3 has landed for banners, backend `banner.service.ts:173-193`):
 * the admin's `CART_PROMO` banners under the cart. Image when it has one (3:2), headline,
 * subheadline and button, each only when set; the banner's colours when they reach AA, else ink
 * on oat (as the footer's, D23). Nothing at all without a banner.
 */
export function CartPromo({ banners }: { banners: readonly Banner[] }) {
  const shown = banners
    .map((banner) => ({
      banner,
      headline: banner.headline?.trim() || null,
      subheadline: banner.subheadline?.trim() || null,
      cta: bannerCta(banner),
      image: resolveImage(banner.media, {
        frame: 3 / 2,
        slot: 'cart-promo',
        alt: banner.altText ?? '',
        crop: true,
      }),
    }))
    .filter((entry) => entry.image || entry.headline || entry.subheadline || entry.cta);
  if (shown.length === 0) return null;
  return (
    <Container width="wide" className="pb-(--cw-section-y)">
      <ul className="flex flex-col gap-6" aria-label="From ClearWood">
        {shown.map(({ banner, headline, subheadline, cta, image }) => {
          const colours = readableColours(banner.backgroundHex, banner.textHex);
          const style = colours
            ? ({
                backgroundColor: colours.background,
                color: colours.text,
                '--cw-panel-bg': colours.background,
                '--cw-panel-fg': colours.text,
              } as CSSProperties)
            : undefined;
          const hasText = Boolean(headline || subheadline || cta);
          return (
            <li
              key={banner.id}
              data-cart-promo=""
              className={cn(
                'overflow-hidden rounded-md',
                image && hasText && 'grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
              )}
            >
              {image ? (
                <span className="relative block aspect-[3/2] overflow-hidden bg-bg-media">
                  <ResponsiveImage
                    image={image}
                    slot="half"
                    className="absolute inset-0 size-full"
                  />
                </span>
              ) : null}
              {hasText ? (
                <div
                  className={cn(
                    'flex flex-col justify-center gap-3 p-6 md:p-8',
                    !colours && 'bg-oat text-ink',
                  )}
                  style={style}
                >
                  {headline ? <p className="font-display text-h3">{headline}</p> : null}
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
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
