import 'server-only';

import type { CustomerDto, CustomerMeDto } from '@shared/types/auth';

import { authRoutes } from '@/lib/api/endpoints';
import { currentSession, personalRequest, type PersonalSession } from '@/lib/api/personal';

/**
 * Prompt 10 lead decision 4 (D54): who is asking, for a personal page. The API's optional auth
 * turns any bad token into a guest without saying so (fact 16), so a page that holds the access
 * cookie asks `GET /auth/me`; one that holds only the refresh cookie is "signing in" (the browser
 * refreshes, never the server, D6). Never cached.
 */
export type CustomerState =
  | { kind: 'guest'; session: PersonalSession }
  | { kind: 'customer'; customer: CustomerDto; session: PersonalSession }
  | { kind: 'refresh'; session: PersonalSession }
  | { kind: 'blocked'; problem: 'disabled' | 'locked'; session: PersonalSession }
  | { kind: 'failed'; session: PersonalSession };

const isCustomer = (value: unknown): value is CustomerDto =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as CustomerDto).id === 'string' &&
  typeof (value as CustomerDto).status === 'string';

export async function resolveCustomer(given?: PersonalSession): Promise<CustomerState> {
  const session = given ?? (await currentSession());
  if (!session.customer.access) {
    return session.customer.refresh ? { kind: 'refresh', session } : { kind: 'guest', session };
  }
  try {
    const { data } = await personalRequest<CustomerMeDto>(authRoutes.me, session);
    return isCustomer(data?.customer)
      ? { kind: 'customer', customer: data.customer, session }
      : { kind: 'failed', session };
  } catch (error) {
    const { status, code } = (error ?? {}) as { status?: number; code?: string };
    if (code === 'ACCOUNT_DISABLED') return { kind: 'blocked', problem: 'disabled', session };
    if (code === 'ACCOUNT_LOCKED') return { kind: 'blocked', problem: 'locked', session };
    if (status === 401) {
      return session.customer.refresh ? { kind: 'refresh', session } : { kind: 'guest', session };
    }
    return { kind: 'failed', session };
  }
}
