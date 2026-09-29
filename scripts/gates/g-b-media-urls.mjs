// G-B — No invented media URL: outside src/lib/media/, nothing builds an image URL by
// concatenation, reads a media `path`, or turns a media id into a URL. Media origins feed the CSP
// only.
import { isTestFile, scan, VENDORED } from './lib.mjs';

const PATTERNS = [
  { pattern: /['"`]\/media\/|\/media\/\$\{/, why: 'media path literal' },
  {
    pattern:
      /\b(?:media|image|img|source|sources|variant|icon|iconMedia|avatar|banner|photo)\w*\??\.path\b/i,
    why: 'reads a media storage path',
  },
  {
    pattern: /\$\{[^}]*\bmediaId\b[^}]*\}|\bmediaId\s*\+|\+\s*[\w.]*\bmediaId\b/,
    why: 'builds from a media id',
  },
  { pattern: /\.url\s*\+|\+\s*[\w.?]+\.url\b/, why: 'concatenates a url' },
  {
    pattern: /\$\{[^}]*\}\$\{[^}]*\.url\}|\$\{[^}]*\.url\}[/?&]/,
    why: 'extends a url in a template',
  },
];

const MEDIA_ORIGIN_OWNERS = new Set([
  'src/lib/config.ts',
  'src/lib/config/env.ts',
  'src/lib/security/headers.ts',
  'next.config.ts',
]);

export const gate = {
  id: 'G-B',
  title: 'No invented media URL',
  check(files) {
    const targets = files.filter(
      (file) =>
        (file.startsWith('src/') || file === 'next.config.ts') &&
        /\.(ts|tsx)$/.test(file) &&
        !file.startsWith('src/lib/media/') &&
        !file.startsWith(VENDORED) &&
        !isTestFile(file),
    );
    const findings = targets.flatMap((file) => [
      ...scan(file, PATTERNS, { skipComments: true }),
      ...(MEDIA_ORIGIN_OWNERS.has(file)
        ? []
        : scan(
            file,
            [
              {
                pattern: /mediaOrigins|CLEARWOOD_MEDIA_ORIGINS/,
                why: 'media origins outside the CSP',
              },
            ],
            {
              skipComments: true,
            },
          )),
    ]);
    return { scanned: targets.length, findings };
  },
};
