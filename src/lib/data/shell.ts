import 'server-only';

import { hasBannerContent } from '@/lib/banner';
import { getCategoryTree } from '@/lib/data/catalog';
import {
  getBanners,
  getStores,
  getAnnouncement,
  type Announcement,
  type Banner,
  type Store,
} from '@/lib/data/content';
import { getMenu, getMobileMenu } from '@/lib/data/navigation';
import { getSettings, readSettings, type SiteSettings } from '@/lib/data/settings';
import type { Device } from '@/lib/device';
import { devWarn } from '@/lib/log';
import { megaLayout, toNavEntries, type NavEntry } from '@/lib/navigation';

export interface ShellData {
  settings: SiteSettings;
  announcement: Announcement | null;
  main: NavEntry[];
  mobile: NavEntry[];
  topBar: NavEntry[];
  footerPrimaryName: string | null;
  footerPrimary: NavEntry[];
  footerSecondary: NavEntry[];
  stores: Store[];
  footerBanner: Banner | null;
  /** Category slug → product count, for the desktop mega panel (only counts above zero). */
  counts: Record<string, number>;
}

async function soft<T>(what: string, read: Promise<T>, fallback: T): Promise<T> {
  try {
    return await read;
  } catch (error) {
    devWarn(
      `${what}: could not be loaded (${error instanceof Error ? error.message : 'unknown error'}); the shell renders without it.`,
    );
    return fallback;
  }
}

/**
 * Everything the header and footer need, read in parallel from cached server functions (each is
 * one request per resource per render, cached across requests per RULES §8). A failed piece
 * removes its region; it never breaks the page.
 */
export async function getShellData(device: Device): Promise<ShellData> {
  const [settings, announcement, main, mobile, topBar, primary, secondary, stores, banners, tree] =
    await Promise.all([
      soft('settings', getSettings(), readSettings(null)),
      soft('announcement', getAnnouncement(device), null),
      soft('menu MAIN', getMenu('MAIN'), null),
      soft('menu MOBILE', getMobileMenu(), null),
      soft('menu TOP_BAR', getMenu('TOP_BAR'), null),
      soft('menu FOOTER_PRIMARY', getMenu('FOOTER_PRIMARY'), null),
      soft('menu FOOTER_SECONDARY', getMenu('FOOTER_SECONDARY'), null),
      soft('stores', getStores(), []),
      soft('footer banner', getBanners('FOOTER', device), []),
      device === 'desktop' ? soft('category tree', getCategoryTree(), []) : Promise.resolve([]),
    ]);
  const counts: Record<string, number> = {};
  const visit = (nodes: typeof tree) => {
    for (const node of nodes) {
      // BC-12: what the category's listing shows (its live descendants too), not direct links.
      if (node.listingCount > 0) counts[node.slug] = node.listingCount;
      visit(node.children);
    }
  };
  visit(tree);
  return {
    settings,
    announcement: settings.announcementEnabled ? announcement : null,
    main: toNavEntries(main?.items),
    mobile: toNavEntries(mobile?.items),
    topBar: toNavEntries(topBar?.items),
    footerPrimaryName: primary?.name ?? null,
    footerPrimary: toNavEntries(primary?.items),
    footerSecondary: toNavEntries(secondary?.items),
    stores,
    // The first banner with anything to show; a text-only banner renders without an image.
    footerBanner: banners.find(hasBannerContent) ?? null,
    counts,
  };
}

/**
 * The footer's Shop column (§5.6): the mega item's group headings (root categories, without their
 * children), then its pinned links ("All Products"), then top-level category links ("New Arrivals").
 */
export function shopLinks(main: NavEntry[]): NavEntry[] {
  const mega = main.find((item) => item.children.some((child) => child.children.length > 0));
  const { pinned, columns } = mega ? megaLayout(mega) : { pinned: [], columns: [] };
  const groups = columns
    .flatMap((column) => column.groups)
    .map((group) => ({ ...group, children: [] }));
  const topLinks = main.filter(
    (item) => item !== mega && item.children.length === 0 && item.href && !item.leadFormKey,
  );
  return [...groups, ...pinned, ...topLinks];
}
