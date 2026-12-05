// G-D — Server purity: a server module never imports the browser client, and nothing hands a
// Cookie, credentials or Authorization to the server client (RULES D3: server renders are
// anonymous). Prompt 09 (D50): the personal client (`src/lib/api/personal.ts`) is the only module
// that reads request cookies or sends one, and nothing that uses it is ever cached.
import { isTestFile, read, scan, VENDORED } from './lib.mjs';

const PERSONAL_CLIENT = 'src/lib/api/personal.ts';
/** Modules that call the personal client (and so render one shopper's data). */
const PERSONAL_USER =
  /from\s+['"]@\/lib\/(?:api\/personal|data\/(?:cart|wishlist|account|checkout)|account\/(?:session|page|forms|invoice)|checkout\/(?:forms|track))['"]/;

const BROWSER_IMPORT = {
  pattern: /from\s+['"](?:@\/lib\/api\/browser|\.\/browser|\.\.\/api\/browser)['"]/,
  why: 'server module imports the browser client',
};
const PERSONAL = [
  {
    pattern: /['"]?\b(?:cookie|authorization)['"]?\s*:/i,
    why: 'passes a Cookie/Authorization header',
  },
  { pattern: /\bcredentials\s*:/, why: 'passes fetch credentials' },
  { pattern: /\bcookies\s*\(\s*\)/, why: 'reads request cookies' },
];
const COOKIE_ACCESS = [
  { pattern: /\bcookies\s*\(\s*\)/, why: 'reads request cookies outside the personal client' },
  {
    pattern: /\.get\(\s*['"]cookie['"]\s*\)|['"]cookie['"]\s*:/i,
    why: 'handles a Cookie header outside the personal client',
  },
];
const CACHED = [
  {
    pattern: /['"]use cache['"]|\bcacheTag\s*\(|\bcacheLife\s*\(/,
    why: 'caches a module that renders personal data',
  },
];

function isServerModule(file, code) {
  if (/^\s*['"]use client['"]/.test(code)) return false;
  return (
    /import\s+['"]server-only['"]/.test(code) ||
    file.startsWith('src/app/') ||
    file.startsWith('src/lib/data/') ||
    file === 'src/proxy.ts'
  );
}

export const gate = {
  id: 'G-D',
  title: 'Server purity',
  check(files) {
    const targets = files.filter(
      (file) =>
        file.startsWith('src/') &&
        /\.(ts|tsx)$/.test(file) &&
        !file.startsWith(VENDORED) &&
        !isTestFile(file),
    );
    const findings = targets.flatMap((file) => {
      const code = read(file);
      const server = isServerModule(file, code);
      const usesServerClient =
        file === 'src/lib/api/server.ts' || /from\s+['"]@\/lib\/api\/server['"]/.test(code);
      const personal = file === PERSONAL_CLIENT || PERSONAL_USER.test(code);
      return [
        ...(server ? scan(file, [BROWSER_IMPORT], { skipComments: true }) : []),
        ...(usesServerClient ? scan(file, PERSONAL, { skipComments: true }) : []),
        ...(file !== PERSONAL_CLIENT ? scan(file, COOKIE_ACCESS, { skipComments: true }) : []),
        ...(personal ? scan(file, CACHED, { skipComments: true }) : []),
      ];
    });
    return { scanned: targets.length, findings };
  },
};
