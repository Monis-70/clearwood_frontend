import 'server-only';

import type { NavigationMenuDto } from '@shared/types/catalog';

import { systemRoutes } from '@/lib/api/endpoints';
import { serverGetOrNull } from '@/lib/api/server';

/** Menus are cached 300 s and tagged `nav` + `nav:{key}`; a missing menu (404) is `null`. */
export async function getMenu(key: string): Promise<NavigationMenuDto | null> {
  const menu = await serverGetOrNull<NavigationMenuDto>(systemRoutes.navigation, {
    params: { key },
  });
  return menu && Array.isArray(menu.items) ? menu : null;
}

/** `GET /navigation/MOBILE` answers 404 today; the drawer then uses MAIN (§5.5). */
export async function getMobileMenu(): Promise<NavigationMenuDto | null> {
  return (await getMenu('MOBILE')) ?? (await getMenu('MAIN'));
}
