import 'server-only';

import type { CartDto, SharedWishlistDto, WishlistDto } from '@shared/types/cart';

import { cartRoutes, wishlistRoutes } from '@/lib/api/endpoints';
import { currentSession, personalRequest } from '@/lib/api/personal';
import { serverGetOrNull } from '@/lib/api/server';
import { isCartDto } from '@/lib/cart/model';

/**
 * Prompt 09: the personal pages' reads, per request and never cached (lead decision 1, D50).
 * A visitor without an API session gets the empty state without a call: `GET /wishlists` would
 * mint a guest cookie and create a list (fact 16), and an empty cart needs no answer.
 */
export type PersonalRead<T> = { status: 'ok'; data: T } | { status: 'failed' };

export async function readCart(): Promise<PersonalRead<CartDto | null>> {
  const session = await currentSession();
  if (!session.cookie) return { status: 'ok', data: null };
  try {
    const { data } = await personalRequest<unknown>(cartRoutes.get, session);
    return isCartDto(data) ? { status: 'ok', data } : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  }
}

const isWishlist = (value: unknown): value is WishlistDto =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as WishlistDto).id === 'string' &&
  Array.isArray((value as WishlistDto).items);

export async function readWishlists(): Promise<PersonalRead<WishlistDto[]>> {
  const session = await currentSession();
  if (!session.cookie) return { status: 'ok', data: [] };
  try {
    const { data } = await personalRequest<unknown>(wishlistRoutes.list, session);
    return Array.isArray(data) && data.every(isWishlist)
      ? { status: 'ok', data }
      : { status: 'failed' };
  } catch {
    return { status: 'failed' };
  }
}

const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

/** A shared list by its public token: anonymous, never cached (a revoked link stops at once). */
export async function readSharedWishlist(token: string): Promise<SharedWishlistDto | null> {
  if (!TOKEN.test(token)) return null;
  const data = await serverGetOrNull<SharedWishlistDto>(wishlistRoutes.shared, {
    params: { token },
  });
  return data && Array.isArray(data.items) ? data : null;
}
