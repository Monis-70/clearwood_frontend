import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * 13A (D79, the review of 12B): what the production nginx site does with each path, read from the template the
 * deploy renders (`deploy/nginx/storefront.conf.template`) with nginx's own location rules. The
 * storefront's forms post to `/_cw/{family}/{action}` with and without JavaScript (D50, D54,
 * D58), so nginx must pass every family the app has to the storefront; every other `/_cw` path
 * stays internal.
 */
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TEMPLATE = readFileSync(
  path.join(ROOT, 'deploy', 'nginx', 'storefront.conf.template'),
  'utf8',
);

interface Location {
  modifier: '' | '=' | '^~' | '~' | '~*';
  pattern: string;
  body: string;
}

/** The text between the brace at `open` and its partner. */
function block(text: string, open: number): string {
  let depth = 0;
  for (let at = open; at < text.length; at += 1) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(open + 1, at);
    }
  }
  throw new Error('Unbalanced braces in the nginx template');
}

/** The HTTPS server block of the canonical host: the one that serves the shop. */
function canonicalServer(text: string): string {
  const plain = text.replace(/#[^\n]*/g, '');
  for (const match of plain.matchAll(/\bserver\s*\{/g)) {
    const body = block(plain, match.index + match[0].length - 1);
    if (/listen\s+443\b/.test(body) && /server_name\s+__WWW_HOST__\s*;/.test(body)) return body;
  }
  throw new Error('No HTTPS server block for __WWW_HOST__');
}

function locations(server: string): Location[] {
  const found: Location[] = [];
  const pattern = /\blocation\s+(=|\^~|~\*|~)?\s*(\S+)\s*\{/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(server)) !== null) {
    const open = match.index + match[0].length - 1;
    const body = block(server, open);
    found.push({ modifier: (match[1] ?? '') as Location['modifier'], pattern: match[2]!, body });
    pattern.lastIndex = open + body.length + 2;
  }
  return found;
}

/** nginx's choice: an exact match; else the longest prefix, final if `^~`; else the first regex. */
function choose(all: Location[], uri: string): Location | null {
  const exact = all.find((entry) => entry.modifier === '=' && entry.pattern === uri);
  if (exact) return exact;
  const prefixes = all
    .filter(
      (entry) =>
        (entry.modifier === '' || entry.modifier === '^~') && uri.startsWith(entry.pattern),
    )
    .sort((a, b) => b.pattern.length - a.pattern.length);
  const longest = prefixes[0] ?? null;
  if (longest?.modifier === '^~') return longest;
  const regex = all.find(
    (entry) =>
      (entry.modifier === '~' && new RegExp(entry.pattern).test(uri)) ||
      (entry.modifier === '~*' && new RegExp(entry.pattern, 'i').test(uri)),
  );
  return regex ?? longest;
}

const site = locations(canonicalServer(TEMPLATE));
const answer = (uri: string) => {
  const chosen = choose(site, uri);
  if (!chosen) return 'none';
  if (/\breturn\s+404\s*;/.test(chosen.body)) return '404';
  const upstream = /\bproxy_pass\s+http:\/\/(\w+)\s*;/.exec(chosen.body)?.[1];
  return upstream ?? 'other';
};

/** Every form family the app has: `src/app/%5Fcw/{family}/[action]/route.ts`. */
const FORM_FAMILIES = readdirSync(path.join(ROOT, 'src', 'app', '%5Fcw')).filter((family) =>
  existsSync(path.join(ROOT, 'src', 'app', '%5Fcw', family, '[action]', 'route.ts')),
);

describe('the production nginx site (deploy/nginx/storefront.conf.template)', () => {
  it('knows the app’s form families', () => {
    expect(FORM_FAMILIES.sort()).toEqual(['account', 'auth', 'cart', 'checkout', 'wishlist']);
  });

  it('passes every form handler to the storefront, with the shopper’s address and no token', () => {
    for (const family of FORM_FAMILIES) {
      for (const action of ['login', 'sessions-end-others', 'invoice']) {
        const uri = `/_cw/${family}/${action}`;
        expect(answer(uri), uri).toBe('clearwood_storefront');
        const body = choose(site, uri)!.body;
        expect(body, uri).toMatch(/proxy_set_header\s+Host\s+\$host\s*;/);
        expect(body, uri).toMatch(
          /proxy_set_header\s+X-Forwarded-For\s+\$proxy_add_x_forwarded_for\s*;/,
        );
        expect(body, uri).toMatch(/proxy_set_header\s+X-CW-Internal\s+""\s*;/);
      }
    }
  });

  it('keeps every other /_cw path internal: revalidation, diagnostics, anything unknown', () => {
    for (const uri of [
      '/_cw/revalidate',
      '/_cw/status',
      '/_cw/proof',
      '/_cw/design',
      '/_cw/auth',
      '/_cw/auth/',
      '/_cw/auth/login/again',
      '/_cw/payments/verify',
      '/_cw/account/Invoice',
    ]) {
      expect(answer(uri), uri).toBe('404');
    }
  });

  it('still sends the API, its media and the pages where they were', () => {
    expect(answer('/api/v1/catalog/products')).toBe('clearwood_storefront_api');
    expect(answer('/media/products/oak.webp')).toBe('clearwood_storefront_api');
    expect(answer('/')).toBe('clearwood_storefront');
    expect(answer('/track-order')).toBe('clearwood_storefront');
  });
});
