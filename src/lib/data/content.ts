import 'server-only';

import { contentRoutes } from '@/lib/api/endpoints';
import { serverGet, serverGetOrNull } from '@/lib/api/server';
import {
  announcementSchema,
  parseBanner,
  parsed,
  parseStores,
  type Announcement,
  type Banner,
  type Store,
} from '@/lib/cms/records';
import { apiDevice, type Device } from '@/lib/device';

export type { Announcement, Banner, Store };

/**
 * The announcement for a device class. BC-8 (backend `97a75cd`): named in the query, so the API's
 * answer (and its own cache) stops varying on the User-Agent; still one entry per device here.
 */
export async function getAnnouncement(device: Device): Promise<Announcement | null> {
  const data = await serverGetOrNull<unknown>(contentRoutes.announcement, {
    query: { device: apiDevice(device) },
    device,
  });
  return parsed(announcementSchema, data, 'announcement');
}

/** In the API's order: the flagship first, then by the admin's position. */
export async function getStores(): Promise<Store[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.stores);
  return parseStores(data);
}

/** Banners are cached here (the backend does not cache them, fact 6). */
export async function getBanners(placement: string, device: Device): Promise<Banner[]> {
  const { data } = await serverGet<unknown[]>(contentRoutes.banners, {
    query: { placement, device: apiDevice(device) },
    device,
  });
  return (Array.isArray(data) ? data : [])
    .map((row) => parseBanner(row, `banner ${placement}`))
    .filter((banner): banner is Banner => banner !== null);
}
