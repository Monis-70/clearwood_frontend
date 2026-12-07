import { timingSafeEqual } from 'node:crypto';

import { revalidateTag } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { forgetKeptAnswers } from '@/lib/api/server';
import { clearPathCache } from '@/lib/catalog/path-cache';
import { config } from '@/lib/config';

/**
 * `POST /_cw/revalidate` (spike A10(c), kept): expires cache tags the moment content changes.
 * Outside `/api` on purpose (nginx sends `/api` to the backend). The secret travels in a header,
 * never in the URL, and is compared in constant time. Without a configured secret the route does
 * not exist.
 */
export const REVALIDATE_SECRET_HEADER = 'x-cw-revalidate-secret';

const bodySchema = z.object({
  tags: z
    .array(z.string().regex(/^[A-Za-z0-9:_-]{1,120}$/))
    .min(1)
    .max(50),
});

const noStore = { 'cache-control': 'no-store' };

function matches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const secret = config.revalidateSecret;
  if (!secret) return new NextResponse(null, { status: 404, headers: noStore });
  if (!matches(request.headers.get(REVALIDATE_SECRET_HEADER) ?? '', secret)) {
    return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401, headers: noStore });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON' }, { status: 400, headers: noStore });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'INVALID_TAGS' }, { status: 400, headers: noStore });
  }

  const tags = [...new Set(parsed.data.tags)];
  // Expire now: the next request renders fresh data instead of serving stale content once more.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });
  // The old answers no longer stand in for this content when the API fails (14A Q6, D88).
  forgetKeptAnswers(tags);
  // The proxy's view of paths follows the same signal: renamed or removed slugs (catalog), live
  // pages and help articles (cms), and the forms menus offer (nav).
  if (tags.some((tag) => tag === 'catalog' || tag === 'nav' || tag === 'cms')) clearPathCache();
  return NextResponse.json({ revalidated: tags }, { headers: noStore });
}
