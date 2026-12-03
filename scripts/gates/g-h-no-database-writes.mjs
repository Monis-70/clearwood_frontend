// G-H — No direct database write (D49, Prompt 09 fix-up 0.3): proofs and tests change data only
// through the admin UI or the API, never with SQL, a database client or `docker exec … mysql`.
// The patterns are assembled from parts so this file does not match itself.
import { isCommentLine, read } from './lib.mjs';

const words = (...parts) => parts.join('\\s+');

export const PATTERNS = [
  { pattern: new RegExp(`\\b${words('docker', 'exec')}\\b`), why: 'runs a command in a container' },
  { pattern: /\bmysql(?:2|sh|dump)?\s+-|\bmysql:\/\//i, why: 'opens a MySQL connection' },
  {
    pattern: new RegExp(
      `\\b(?:${words('UPDATE', '`?\\w+`?', 'SET')}|${words('INSERT', 'INTO')}|${words('DELETE', 'FROM')}|${words('TRUNCATE', 'TABLE')}|${words('DROP', 'TABLE')}|${words('ALTER', 'TABLE')})\\b`,
    ),
    why: 'a SQL write',
  },
  {
    pattern: new RegExp(
      `\\$(?:execute|query)Raw|${['@prisma', 'client'].join('/')}|\\bPrismaClient\\b`,
    ),
    why: 'a database client',
  },
  { pattern: /(?:127\.0\.0\.1|localhost):3317\b/, why: 'the local MySQL port' },
];

const CODE = /\.(ts|tsx|mts|cts|mjs|cjs|js|sh|ps1)$/;

/** Every line of `text` that reaches a database directly, as `file:line: why: text`. */
export function databaseWrites(file, text) {
  return text.split('\n').flatMap((line, index) => {
    if (isCommentLine(line)) return [];
    return PATTERNS.filter(({ pattern }) => pattern.test(line)).map(
      ({ why }) => `${file}:${index + 1}: ${why}: ${line.trim().slice(0, 80)}`,
    );
  });
}

export const gate = {
  id: 'G-H',
  title: 'No direct database write',
  check(files) {
    const targets = files.filter(
      (file) =>
        CODE.test(file) &&
        !file.startsWith('docs/') &&
        !file.startsWith('src/contracts/shared/') &&
        file !== 'scripts/gates/g-h-no-database-writes.mjs' &&
        file !== 'scripts/gates/g-h-no-database-writes.test.ts',
    );
    return {
      scanned: targets.length,
      findings: targets.flatMap((file) => databaseWrites(file, read(file))),
    };
  },
};
