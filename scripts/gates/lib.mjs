// Shared helpers for the gates (scripts/gates/run.mjs). Pure Node, no dependencies.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** Tracked files plus new files that are not ignored: exactly what a commit could contain. */
export function repoFiles() {
  const result = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (result.status !== 0) throw new Error(`git ls-files failed: ${result.stderr}`);
  return result.stdout
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((file) => fs.existsSync(path.join(ROOT, file)));
}

export const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

export const VENDORED = 'src/contracts/shared/';

export function isTestFile(file) {
  return (
    /\.test\.(ts|tsx|mts)$/.test(file) ||
    file.startsWith('src/tests/') ||
    file.startsWith('e2e/') ||
    file.startsWith('e2e-real/') ||
    file.startsWith('e2e-dev/')
  );
}

export const isCode = (file) => /\.(ts|tsx|mts|cts|mjs|js)$/.test(file);

/** A line that is only a comment (`//`, `/*`, `*`). */
export const isCommentLine = (line) => /^\s*(\/\/|\/\*|\*)/.test(line);

/** Runs `pattern` (global) over every line; returns `file:line: text` findings. */
export function scan(file, patterns, { skipComments = false } = {}) {
  const findings = [];
  read(file)
    .split('\n')
    .forEach((line, index) => {
      if (skipComments && isCommentLine(line)) return;
      for (const { pattern, why } of patterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(line);
        if (match) findings.push(`${file}:${index + 1}: ${why}: ${match[0].trim().slice(0, 80)}`);
      }
    });
  return findings;
}
