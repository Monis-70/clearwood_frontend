// G-E — Contract drift: the vendored files still match the pinned backend commit.
import { spawnSync } from 'node:child_process';

import { ROOT } from './lib.mjs';

export const gate = {
  id: 'G-E',
  title: 'Contract drift',
  check() {
    const result = spawnSync(process.execPath, ['scripts/contracts/check.mjs'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    const output = `${result.stdout}${result.stderr}`.trim().split('\n');
    return {
      scanned: 1,
      findings: result.status === 0 ? [] : output.map((line) => `contracts:check: ${line}`),
    };
  },
};
