import type { NavigationNode } from '@shared/types/catalog';

import { isDeviceHref, navItemHref } from '@/lib/urls';

/**
 * The navigation view model: the minimal fields the header, drawer and footer render, so no
 * component (and no client island) receives a whole NavigationNode.
 */
export interface NavEntry {
  id: string;
  label: string;
  /** null for LEAD_FORM items (they open the enquiry dialog) and unusable links. */
  href: string | null;
  leadFormKey: string | null;
  /** The category this item points at, to join the tree's product count (mega panel). */
  categorySlug: string | null;
  badge: string | null;
  highlighted: boolean;
  newTab: boolean;
  column: number | null;
  children: NavEntry[];
}

export function toNavEntries(nodes: readonly NavigationNode[] | null | undefined): NavEntry[] {
  return [...(nodes ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((node) => {
      const href = navItemHref(node);
      return {
        id: node.id,
        label: node.label,
        href,
        leadFormKey: node.type === 'LEAD_FORM' ? node.leadFormKey : null,
        categorySlug: node.categorySlug,
        badge: node.badgeText,
        highlighted: node.isHighlighted,
        // A tel:/mailto: item opens the phone or mail app in place, whatever the admin ticked.
        newTab: node.openInNewTab && href !== null && !isDeviceHref(href),
        column: node.menuColumn,
        children: toNavEntries(node.children),
      };
    })
    .filter(
      (entry) => entry.href !== null || entry.leadFormKey !== null || entry.children.length > 0,
    );
}

/**
 * A navigation entry as the mobile drawer receives it. Client props ship in every page's RSC
 * payload, so the drawer gets only what it renders: no ids (the lists are static, keyed by
 * position) and no empty fields.
 */
export interface DrawerEntry {
  label: string;
  href?: string;
  leadFormKey?: string;
  badge?: string;
  children?: DrawerEntry[];
}

export function toDrawerEntries(entries: readonly NavEntry[]): DrawerEntry[] {
  return entries.map((entry) => {
    const slim: DrawerEntry = { label: entry.label };
    if (entry.href) slim.href = entry.href;
    if (entry.leadFormKey) slim.leadFormKey = entry.leadFormKey;
    if (entry.badge) slim.badge = entry.badge;
    if (entry.children.length > 0) slim.children = toDrawerEntries(entry.children);
    return slim;
  });
}

export interface MegaColumn {
  column: number;
  groups: NavEntry[];
}

/**
 * Splits a top-level item's children for the mega panel: leaf links (e.g. "All Products") go to
 * the pinned first column; groups with children are placed by their `menuColumn` (1–10), and
 * groups without one continue after the last used column.
 */
export function megaLayout(item: NavEntry): { pinned: NavEntry[]; columns: MegaColumn[] } {
  const pinned = item.children.filter((child) => child.children.length === 0);
  const groups = item.children.filter((child) => child.children.length > 0);
  const byColumn = new Map<number, NavEntry[]>();
  let fallback = Math.max(0, ...groups.map((group) => group.column ?? 0));
  for (const group of groups) {
    const column = group.column && group.column > 0 ? group.column : ++fallback;
    byColumn.set(column, [...(byColumn.get(column) ?? []), group]);
  }
  const columns = [...byColumn.entries()]
    .sort(([a], [b]) => a - b)
    .map(([column, list]) => ({ column, groups: list }));
  return { pinned, columns };
}

/** Everything a menu links to, flattened (tests and the proof board). */
export function flatten(entries: readonly NavEntry[]): NavEntry[] {
  return entries.flatMap((entry) => [entry, ...flatten(entry.children)]);
}
