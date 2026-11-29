import { safeHref } from '@/lib/urls';

export type BannerCtaStyle = 'PRIMARY' | 'SECONDARY' | 'LINK';

/** The admin's three button styles, mapped onto the existing button variants (§5.11). */
const VARIANT = {
  PRIMARY: 'primary',
  SECONDARY: 'secondary',
  LINK: 'tertiary',
} as const satisfies Record<BannerCtaStyle, string>;

export interface BannerCta {
  label: string;
  href: string;
  variant: (typeof VARIANT)[BannerCtaStyle];
}

/**
 * A banner's call to action, or null: it needs both a label and a link `safeHref` accepts
 * (site path, https, tel: or mailto:). A banner without a style gets the primary button.
 */
export function bannerCta(banner: {
  ctaLabel: string | null;
  ctaUrl: string | null;
  ctaStyle: BannerCtaStyle | null;
}): BannerCta | null {
  const label = banner.ctaLabel?.trim();
  const href = safeHref(banner.ctaUrl);
  if (!label || !href) return null;
  return { label, href, variant: VARIANT[banner.ctaStyle ?? 'PRIMARY'] };
}

/** Whether a banner has anything to show: an image, a headline, a subheadline or a button. */
export function hasBannerContent(
  banner: Parameters<typeof bannerCta>[0] & {
    media: unknown;
    headline: string | null;
    subheadline: string | null;
  },
): boolean {
  return Boolean(
    banner.media || banner.headline?.trim() || banner.subheadline?.trim() || bannerCta(banner),
  );
}
