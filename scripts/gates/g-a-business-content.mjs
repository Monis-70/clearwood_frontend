// G-A — No hardcoded business content: app source outside tests and fixtures may not contain a
// rupee amount, a phone number, a GSTIN, an email address, or a demo-seed category/product slug.
import { isTestFile, read, scan, VENDORED } from './lib.mjs';

const slugs = JSON.parse(read('scripts/gates/demo-slugs.json'));
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A slug as a literal or a path segment: '/sofas', "teak-bed", `…/fabric-sofas?…`.
const slugPattern = new RegExp(
  `(?<=['"\`/])(?:${[...slugs.categories, ...slugs.products].map(escape).join('|')})(?=['"\`/?#])`,
);

const PATTERNS = [
  { pattern: /₹\s?\d|\bRs\.?\s?\d|\bINR\s?\d/, why: 'rupee amount' },
  { pattern: /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/, why: 'phone number' },
  { pattern: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/, why: 'GSTIN' },
  {
    pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/,
    why: 'email address',
  },
];
const SLUG = { pattern: slugPattern, why: 'demo-seed slug' };
/** The registry spells API routes (`/catalog/new-arrivals`); G-C and coverage:check govern it. */
const REGISTRY = 'src/lib/api/endpoints.ts';

export const gate = {
  id: 'G-A',
  title: 'No hardcoded business content',
  check(files) {
    const targets = files.filter(
      (file) =>
        (file.startsWith('src/') || file === 'next.config.ts') &&
        /\.(ts|tsx|css|mjs)$/.test(file) &&
        !file.startsWith(VENDORED) &&
        !isTestFile(file),
    );
    return {
      scanned: targets.length,
      findings: targets.flatMap((file) =>
        scan(file, file === REGISTRY ? PATTERNS : [...PATTERNS, SLUG]),
      ),
    };
  },
};
