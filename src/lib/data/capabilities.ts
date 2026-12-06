import 'server-only';

import { systemRoutes } from '@/lib/api/endpoints';
import type { EndpointGate } from '@/lib/api/endpoint';
import { serverGet } from '@/lib/api/server';
import { outboxCounts } from '@/lib/config/env';

/**
 * Prompt 10 (RULES §3.5): what `/version` says is live. Mail and OTP are capabilities only when
 * their driver is not `log` (backend `version.routes.ts:28-35`): with `log` nothing reaches the
 * shopper, so a form that promises an email or a code would be a dead control. Razorpay is
 * Prompt 11's. Cached like `/version` itself (300 s, `settings`); unknown → off.
 */
export interface Capabilities {
  mail: boolean;
  otp: boolean;
}

const OFF: Capabilities = { mail: false, otp: false };

export function capabilitiesOf(drivers: unknown): Capabilities {
  if (typeof drivers !== 'object' || drivers === null) return OFF;
  const { mail, otp } = drivers as { mail?: unknown; otp?: unknown };
  return {
    mail: typeof mail === 'string' && mail !== 'log',
    otp: typeof otp === 'string' && otp !== 'log',
  };
}

export async function getCapabilities(): Promise<Capabilities> {
  try {
    const { data } = await serverGet<{ drivers?: unknown; env?: unknown }>(systemRoutes.version);
    // BC-28: on a development API whose outbox the tests read, every message reaches someone.
    if (outboxCounts(process.env, data?.env)) return { mail: true, otp: true };
    return capabilitiesOf(data?.drivers);
  } catch {
    return OFF;
  }
}

export async function isLive(gate: EndpointGate): Promise<boolean> {
  if (gate === 'razorpay') return false;
  return (await getCapabilities())[gate];
}
