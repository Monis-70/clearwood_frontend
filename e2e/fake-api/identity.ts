import { randomBytes } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import type { CustomerDto } from '../../src/contracts/shared/types/auth';

/**
 * Prompt 10 A5: the fake API's customers and their tokens, shared by `account.ts` (the auth and
 * account routes) and `cart.ts` (a customer's own cart wins over the guest cookie, like the API).
 * Mirrors backend `bf82c0b`: an access token per session family with an expiry; refresh tokens
 * rotate on every use with no grace window, and a rotated one presented again is reuse.
 */
export interface Customer {
  dto: CustomerDto;
  password: string | null;
  locked: boolean;
  addressMax: number;
}

export interface AccessToken {
  customerId: string;
  family: string;
  expiresAt: number;
}

export interface RefreshToken {
  customerId: string;
  family: string;
  used: boolean;
}

export const ACCESS_TTL_SECONDS = 900;
export const customers = new Map<string, Customer>();
export const accessTokens = new Map<string, AccessToken>();
export const refreshTokens = new Map<string, RefreshToken>();
export const revokedFamilies = new Set<string>();

/**
 * BC-27 (backend `ffd202b`): one signed-in device, a refresh-token family, as `GET /auth/sessions`
 * lists it: the sign-in's time, the latest renewal (null until the first), and the device the
 * latest request named (its `User-Agent`).
 */
export interface Family {
  customerId: string;
  createdAt: string;
  lastUsedAt: string | null;
  userAgent: string | null;
  deviceLabel: string | null;
}
export const families = new Map<string, Family>();

export const token = (prefix: string) => `${prefix}${randomBytes(18).toString('base64url')}`;

export function cookieOf(request: IncomingMessage, name: string): string | null {
  const match = new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(request.headers.cookie ?? '');
  return match?.[1] ? decodeURIComponent(match[1]) : null;
}

export type AccessCheck =
  | { ok: true; token: AccessToken; customer: Customer }
  | { ok: false; code: 'NOT_AUTHENTICATED' | 'TOKEN_EXPIRED' | 'TOKEN_INVALID' };

/** What the API's `authenticate` decides from the access cookie (status checked separately). */
export function checkAccess(request: IncomingMessage): AccessCheck {
  const value = cookieOf(request, 'cw_cus_at');
  if (!value) return { ok: false, code: 'NOT_AUTHENTICATED' };
  const found = accessTokens.get(value);
  if (!found || revokedFamilies.has(found.family)) return { ok: false, code: 'TOKEN_INVALID' };
  if (found.expiresAt <= Date.now()) return { ok: false, code: 'TOKEN_EXPIRED' };
  const customer = customers.get(found.customerId);
  return customer ? { ok: true, token: found, customer } : { ok: false, code: 'TOKEN_INVALID' };
}

/** `optionalAuth`: any problem is a guest, silently (backend `optionalAuth.ts:17-18`). */
export function customerIdOf(request: IncomingMessage): string | null {
  const access = checkAccess(request);
  if (!access.ok || access.customer.dto.status === 'BLOCKED' || access.customer.locked) return null;
  return access.customer.dto.id;
}
