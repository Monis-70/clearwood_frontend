import 'server-only';

import { z } from 'zod';

import type { PublicImageDto } from '@shared/types/storefront';

import { contentRoutes } from '@/lib/api/endpoints';
import { serverGet, serverGetOrNull } from '@/lib/api/server';
import { apiDevice, type Device } from '@/lib/device';
import { devWarn } from '@/lib/log';

/**
 * Content payloads the shared contract does not type yet (DECISIONS D13): each is declared here
 * from the backend source at the pinned commit and parsed defensively. A payload that does not
 * parse is treated as absent (the slot renders nothing) and warned about in development.
 */
const image = z.custom<PublicImageDto>(
  (value) =>
    typeof value === 'object' &&
    value !== null &&
    'sources' in value &&
    Array.isArray(value.sources),
);

const announcementSchema = z.object({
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
  mapsUrl: z.string().nullable(),
  isFlagship: z.boolean().catch(false),
  position: z.number().catch(0),
  openingHoursJson: z.string().nullable().optional(),
  images: z.array(image).catch([]),
});
export type Store = Omit<z.infer<typeof storeSchema>, 'openingHoursJson'> & {
  openingHours: z.infer<typeof hoursSchema>;
};

const bannerSchema = z.object({
  id: z.string(),
  placement: z.string(),
  media: image.nullable(),
  mobileMedia: image.nullable(),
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

const homeSchema = z.object({
  title: z.string(),
  seo: z.object({ title: z.string().nullable().optional(), description: z.string().nullable() }),
  blocks: z.array(z.unknown()),
});

function parsed<T>(schema: z.ZodType<T>, value: unknown, what: string): T | null {
  if (value === null || value === undefined) return null;
  const result = schema.safeParse(value);
  if (!result.success) {
    devWarn(`${what}: the API payload did not match its boundary schema; rendering nothing.`);
    return null;
  }
  return result.data;
}

/** The backend picks the announcement by the user agent's device class (cached per device). */
export async function getAnnouncement(device: Device): Promise<Announcement | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.announcement, { device });
  return parsed(announcementSchema, data, 'announcement');
}

/** In the API's order: the flagship first, then by the admin's position. */
export async function getStores(): Promise<Store[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.stores);
  return (Array.isArray(data) ? data : [])
    .map((row) => parsed(storeSchema, row, 'store'))
    .filter((store): store is z.infer<typeof storeSchema> => store !== null)
    .map(({ openingHoursJson, ...store }) => ({
      ...store,
      openingHours: hoursSchema.parse(safeJson(openingHoursJson)),
    }));
}

function safeJson(text: string | null | undefined): unknown {
  if (!text) return [];
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

/** Banners are cached here (the backend does not cache them, fact 6). */
export async function getBanners(placement: string, device: Device): Promise<Banner[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.banners, {
    query: { placement, device: apiDevice(device) },
    device,
  });
  return (Array.isArray(data) ? data : [])
    .map((row) => parsed(bannerSchema, row, `banner ${placement}`))
    .filter((banner): banner is Banner => banner !== null);
}

/** The CMS home page: only what the foundation uses (the SEO description and the block count). */
export async function getHomeSummary(
  device: Device,
): Promise<{ title: string; description: string | null; blockCount: number } | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.home, {
    query: { device: apiDevice(device) },
    device,
  });
  const home = parsed(homeSchema, data, 'home page');
  return home
    ? { title: home.title, description: home.seo.description, blockCount: home.blocks.length }
    : null;
}
