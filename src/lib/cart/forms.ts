import 'server-only';

import { NextResponse } from 'next/server';

import { currentSession, personalRequest } from '@/lib/api/personal';

import { outcomeOf, planCartAction, planWishlistAction, problemOf, type Fields } from './actions';

/**
 * Prompt 09 A3 (lead decision 6): the no-JavaScript forms of `/cart` and `/wishlist`. A form posts
 * here, the API is called as this shopper (A1), the API's `Set-Cookie` is relayed, and the answer
 * is a 303 back to the page with a result code it shows (PRG). With JavaScript the island calls
 * the API itself and never comes here.
 */
const PAGES = { cart: '/cart', wishlist: '/wishlist' } as const;
type Kind = keyof typeof PAGES;
const MAX_BODY = 4_096;

/**
 * Our own forms only: a cross-site page can never act for the shopper (the API's own CSRF check
 * applies to customer cookies only, fact 21, and this handler holds the cookies).
 */
export function isSameOrigin(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site === 'same-origin';
  const origin = headers.get('origin');
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** A relative `Location`: the public host is the browser's, whatever the server sees. */
function backTo(
  kind: Kind,
  result: { done: string } | { problem: string },
  anchor = '',
): NextResponse {
  const query = 'done' in result ? `done=${result.done}` : `problem=${result.problem}`;
  return new NextResponse(null, {
    status: 303,
    headers: { location: `${PAGES[kind]}?${query}${anchor}`, 'cache-control': 'no-store' },
  });
}

async function readFields(request: Request): Promise<Fields | null> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('application/x-www-form-urlencoded')) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  const fields: Record<string, string> = {};
  for (const [name, value] of new URLSearchParams(text)) fields[name] = value;
  return fields;
}

export async function handleForm(
  request: Request,
  kind: Kind,
  action: string,
): Promise<NextResponse> {
  if (!isSameOrigin(request.headers)) {
    return new NextResponse('Forbidden', { status: 403, headers: { 'cache-control': 'no-store' } });
  }
  const fields = await readFields(request);
  if (!fields) return backTo(kind, { problem: 'invalid' });
  const plan =
    kind === 'cart' ? planCartAction(action, fields) : planWishlistAction(action, fields);
  if ('problem' in plan) return backTo(kind, plan);
  const anchor = kind === 'wishlist' && plan.params?.id ? `#list-${plan.params.id}` : '';

  const session = await currentSession();
  let response: NextResponse;
  let setCookies: string[] = [];
  try {
    const result = await personalRequest<unknown>(plan.def, session, {
      params: plan.params,
      query: plan.query,
      body: plan.body,
      ifMatch: plan.ifMatch,
    });
    setCookies = result.setCookies;
    response = backTo(kind, outcomeOf(plan, result.data), anchor);
  } catch (error) {
    response = backTo(kind, { problem: problemOf(error) }, anchor);
  }
  for (const cookie of setCookies) response.headers.append('set-cookie', cookie);
  return response;
}
