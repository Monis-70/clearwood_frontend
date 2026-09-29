// G-C — No forbidden route: the registry and every source file stay away from /admin, /webhooks
// and the customer returns routes (/me/orders/*/returns*, /returnable).
import { scan, VENDORED } from './lib.mjs';

const PATTERNS = [
  { pattern: /['"`/]admin(?:\/|['"`])|\/api\/v1\/admin\b/, why: 'admin route' },
  { pattern: /\/webhooks?\b/, why: 'webhook route' },
  { pattern: /\/me\/orders\/[^'"`\s]*\/return|\/returnable\b/, why: 'returns route' },
];

export const gate = {
  id: 'G-C',
  title: 'No forbidden route',
  check(files) {
    const targets = files.filter(
      (file) =>
        file.startsWith('src/') && /\.(ts|tsx|mjs)$/.test(file) && !file.startsWith(VENDORED),
    );
    return { scanned: targets.length, findings: targets.flatMap((file) => scan(file, PATTERNS)) };
  },
};
