import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

/**
 * 14A (Q2, UX_AUDIT_12 row 21, D87): the copy glossary (docs/COPY_GLOSSARY.md) holds. Every
 * customer-facing string in `src/` (tests, the vendored contracts and the internal `/_cw` pages
 * aside) is scanned for the synonyms the glossary replaced; comments are not copy.
 */
const ROOT = path.resolve(import.meta.dirname, '..');
const SKIP_DIRS = new Set(['contracts', 'tests', '%5Fcw']);

function sources(dir: string, found: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      if (!SKIP_DIRS.has(name)) sources(full, found);
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) {
      found.push(full);
    }
  }
  return found;
}

/** [what the glossary says instead, the synonym]. */
const SYNONYMS: Array<[string, RegExp]> = [
  ['Sign in / Sign out', /\bLog ?(?:in|out)\b|\blog (?:in|out)\b|\b[Ss]ign up\b/],
  ['Create an account', /\bCreate account\b/],
  ['mobile number (the shopper’s)', /\b[Pp]hone number\b/],
  ['email', /\b[Ee]mail address\b|\be-mail\b/i],
  ['pincode', /\b(?:PIN|[Pp]in) code\b|\bpostcode\b|\bZIP code\b/],
  ['code', /\bOTP\b(?![_A-Z])|\bverification code\b|\bone-time password\b/],
  ['Cash on delivery', /\bCash on Delivery\b|\b[Pp]ay on delivery\b/],
  ['cart', /\b(?:Add to|Your) (?:bag|basket)\b/],
  ['wishlist', /\b[Ff]avou?rites?\b/],
  ['WhatsApp us', /\bWhatsApp the workshop\b|\bMessage us\b|\bWhatsapp\b/],
  ['Enquire now', /\bTalk to our workshop\b|\bSend a request\b|\bSend us an enquiry\b/],
  ['enquiry', /\b[Ii]nquir/],
  ['cancelled', /\bcanceled\b/],
  ['That was a lot of tries in a minute', /\bToo many requests\b/],
  // 13B (774208c): the website is the shop; the stores are the showrooms (/stores).
  ['our shop (the website)', /\bour store\b/i],
  ['about N days (leadTimeText)', /~\$\{|ships in ~/],
  ['₹ (formatINR)', /\bRs\.?\s?\d|\bINR\s?\d/],
  [
    '’ (a typographic apostrophe)',
    /\b[A-Za-z]+n't\b|&apos;|\b(?:I|it|we|you|they|that|there|what|let)'(?:s|re|ll|ve|d|m)\b/i,
  ],
];

/** Lines a synonym may stay on, each with its reason. */
const ALLOWED: Array<[file: string, pattern: RegExp, reason: string]> = [
  [
    'components/product/detail/customise-panel.tsx',
    /I'd like to customise/,
    'the WhatsApp message the shopper sends: their words, plain quotes',
  ],
];

const isComment = (line: string) => /^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line);

describe('the copy glossary (docs/COPY_GLOSSARY.md)', () => {
  it('keeps the known synonyms out of every customer-facing string', () => {
    const found: string[] = [];
    for (const file of sources(ROOT)) {
      const relative = path.relative(ROOT, file).split(path.sep).join('/');
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          if (isComment(line)) return;
          for (const [instead, synonym] of SYNONYMS) {
            const hit = synonym.exec(line);
            if (!hit) continue;
            const allowed = ALLOWED.some(
              ([where, pattern]) => where === relative && pattern.test(line),
            );
            if (!allowed) found.push(`${relative}:${index + 1}: "${hit[0]}" (say: ${instead})`);
          }
        });
    }
    expect(found).toEqual([]);
  });
});
