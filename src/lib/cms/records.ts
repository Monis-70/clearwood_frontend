import { z } from 'zod';

import type { PublicImageDto } from '@shared/types/storefront';

import { devWarn } from '@/lib/log';
import type { CmsMediaDto } from '@/lib/media/cms-media';

/**
 * Content records the shared contract does not type yet (DECISIONS D13), declared from the backend
 * source at the pinned commit and parsed defensively. Pure (no server imports), so the CMS block
 * model and the data readers share one definition. A record that does not parse is absent.
 */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Card, banner and store images (`PublicImageDto`). */
export const publicImage = z.custom<PublicImageDto>(
  (value) => isRecord(value) && Array.isArray(value.sources),
);

/** Block media (`pageRenderer.service.ts` `mediaDto()`), see `src/lib/media/cms-media.ts`. */
export const cmsMedia = z.custom<CmsMediaDto>(
  (value) => isRecord(value) && Array.isArray(value.sources) && typeof value.url === 'string',
);

export const announcementSchema = z.object({
  id: z.string(),
  message: z.string().min(1),
  linkUrl: z.string().nullable(),
  linkLabel: z.string().nullable(),
  backgroundHex: z.string().nullable(),
  textHex: z.string().nullable(),
  isDismissible: z.boolean(),
});
export type Announcement = z.infer<typeof announcementSchema>;

const hoursSchema = z
  .array(
    z.object({
      day: z.string(),
      opens: z.string().nullable().optional(),
      closes: z.string().nullable().optional(),
      closed: z.boolean().optional(),
    }),
  )
  .catch([]);

const storeSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  addressLine1: z.string().nullable(),
  addressLine2: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  pincode: z.string().nullable(),
  phone: z.string().nullable(),
  email: z.string().nullable().optional().catch(null),
  mapsUrl: z.string().nullable(),
  isFlagship: z.boolean().catch(false),
  position: z.number().catch(0),
  openingHoursJson: z.string().nullable().optional(),
  images: z.array(publicImage).catch([]),
});
export type Store = Omit<z.infer<typeof storeSchema>, 'openingHoursJson' | 'email'> & {
  email: string | null;
  openingHours: z.infer<typeof hoursSchema>;
};

const bannerSchema = z.object({
  id: z.string(),
  placement: z.string(),
  media: publicImage.nullable(),
  mobileMedia: publicImage.nullable(),
  altText: z.string().nullable(),
  headline: z.string().nullable(),
  subheadline: z.string().nullable(),
  ctaLabel: z.string().nullable(),
  ctaUrl: z.string().nullable(),
  ctaStyle: z.enum(['PRIMARY', 'SECONDARY', 'LINK']).nullable().catch(null),
  backgroundHex: z.string().nullable().catch(null),
  textHex: z.string().nullable().catch(null),
});
export type Banner = z.infer<typeof bannerSchema>;

export function parsed<S extends z.ZodTypeAny>(
  schema: S,
  value: unknown,
  what: string,
): z.output<S> | null {
  if (value === null || value === undefined) return null;
  const result = schema.safeParse(value);
  if (!result.success) {
    devWarn(`${what}: the API payload did not match its boundary schema; rendering nothing.`);
    return null;
  }
  return result.data as z.output<S>;
}

function safeJson(text: string | null | undefined): unknown {
  if (!text) return [];
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/** A store row from `/content/stores` or a STORE_LOCATOR block, or null. */
export function parseStore(row: unknown): Store | null {
  const store = parsed(storeSchema, row, 'store');
  if (!store) return null;
  const { openingHoursJson, email, ...rest } = store;
  return {
    ...rest,
    email: email ?? null,
    openingHours: hoursSchema.parse(safeJson(openingHoursJson)),
  };
}

export function parseStores(rows: unknown): Store[] {
  return (Array.isArray(rows) ? rows : [])
    .map(parseStore)
    .filter((store): store is Store => store !== null);
}

/** A banner from `/content/banners` or a HERO_SLIDER block's `banners`, or null. */
export function parseBanner(row: unknown, what = 'banner'): Banner | null {
  return parsed(bannerSchema, row, what);
}
