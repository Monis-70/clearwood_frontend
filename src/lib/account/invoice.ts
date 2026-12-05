import 'server-only';

import { accountRoutes } from '@/lib/api/endpoints';
import { currentSession, personalResponse } from '@/lib/api/personal';
import { orderNumberOf } from '@/lib/checkout/model';
import { orderPath } from '@/lib/urls';

import { loginPath } from './next';

/**
 * Prompt 11 decision 8 (D62): `GET /_cw/account/invoice?order=…` streams the customer's own tax
 * invoice from `GET /me/orders/{n}/invoice` (owner-checked by the API), `private, no-store`.
 * Never a link to `/media/documents/*` (A-009). No usable access cookie: back to the order page,
 * which signs the shopper in again (the trap, D54) or sends a guest to the login.
 */
const NO_STORE = { 'cache-control': 'private, no-store' };

const back = (location: string) =>
  new Response(null, { status: 303, headers: { location, ...NO_STORE } });

/** The API's own file name, kept only when it is a plain one (`inline; filename="INV-….pdf"`). */
function disposition(value: string | null): string {
  const name = /filename="([A-Za-z0-9._-]{1,80}\.pdf)"/.exec(value ?? '')?.[1];
  return `inline; filename="${name ?? 'invoice.pdf'}"`;
}

export async function handleInvoice(request: Request): Promise<Response> {
  const number = orderNumberOf(new URL(request.url).searchParams.get('order'));
  if (!number) {
    return new Response('Not found', { status: 404, headers: NO_STORE });
  }
  const page = orderPath(number);
  const session = await currentSession();
  if (!session.customer.access) return back(session.customer.refresh ? page : loginPath(page));

  let response: Response;
  try {
    response = await personalResponse(accountRoutes.invoice, session, {
      params: { orderNumber: number },
    });
  } catch {
    return back(`${page}?problem=invoice`);
  }
  if (response.status === 401) return back(page);
  const type = response.headers.get('content-type') ?? '';
  if (response.status !== 200 || !type.startsWith('application/pdf') || !response.body) {
    await response.body?.cancel();
    return back(`${page}?problem=invoice`);
  }
  return new Response(response.body, {
    status: 200,
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': disposition(response.headers.get('content-disposition')),
      'x-content-type-options': 'nosniff',
      ...NO_STORE,
    },
  });
}
