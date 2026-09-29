// G-D — Server purity: a server module never imports the browser client, and nothing hands a
// Cookie, credentials or Authorization to the server client (RULES D3: server renders are
// anonymous).
import { isTestFile, read, scan, VENDORED } from './lib.mjs';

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
      return [
        ...(server ? scan(file, [BROWSER_IMPORT], { skipComments: true }) : []),
        ...(usesServerClient ? scan(file, PERSONAL, { skipComments: true }) : []),
      ];
    });
    return { scanned: targets.length, findings };
  },
};
