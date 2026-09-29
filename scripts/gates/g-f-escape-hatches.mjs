// G-F — No escape hatches: non-test source never uses `: any`, `as any`, `<any>`, `@ts-ignore`,
// or a bare `@ts-expect-error` (it must carry a one-line reason on the same line).
import { isCode, isTestFile, scan, VENDORED } from './lib.mjs';

const PATTERNS = [
  { pattern: /:\s*any\b(?!-)/, why: '`: any`' },
  { pattern: /\bas\s+any\b/, why: '`as any`' },
  { pattern: /<any>/, why: '`<any>`' },
  { pattern: /@ts-ignore/, why: '`@ts-ignore`' },
  { pattern: /@ts-expect-error(?:\s*(?:--|:|—)?\s*)$/, why: '`@ts-expect-error` without a reason' },
  { pattern: /@ts-nocheck/, why: '`@ts-nocheck`' },
];

export const gate = {
  id: 'G-F',
  title: 'No escape hatches',
  check(files) {
    const targets = files.filter(
      (file) =>
        isCode(file) &&
        !isTestFile(file) &&
        !file.startsWith(VENDORED) &&
        // The gates define these patterns; the inventory script is copied verbatim from the admin.
        !file.startsWith('scripts/gates/') &&
        file !== 'scripts/contracts/backend-inventory.cts',
    );
    return { scanned: targets.length, findings: targets.flatMap((file) => scan(file, PATTERNS)) };
  },
};
