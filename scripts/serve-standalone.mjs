// Serves the production build the way it is deployed: `output: 'standalone'`'s server.js, with
// the static assets copied beside it (Next leaves that step to the deploy). Env comes from the
// process, then the project's .env files (the same order `next start` uses).
//   npm run build && npm run start          → http://localhost:3101
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import nextEnv from '@next/env';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// The fake-API e2e build lives in its own dist dir so it never replaces the real build.
const DIST = process.env.CLEARWOOD_DIST_DIR || '.next';
const STANDALONE = path.join(ROOT, DIST, 'standalone');
const SERVER = path.join(STANDALONE, 'server.js');

if (!fs.existsSync(SERVER)) {
  console.error(`No ${DIST}/standalone/server.js: run \`npm run build\` first.`);
  process.exit(1);
}

fs.cpSync(path.join(ROOT, DIST, 'static'), path.join(STANDALONE, DIST, 'static'), {
  recursive: true,
});
if (fs.existsSync(path.join(ROOT, 'public'))) {
  fs.cpSync(path.join(ROOT, 'public'), path.join(STANDALONE, 'public'), { recursive: true });
}

nextEnv.loadEnvConfig(ROOT, false);
const child = spawn(process.execPath, [SERVER], {
  stdio: 'inherit',
  env: {
    ...process.env,
    NODE_ENV: 'production',
    PORT: process.env.PORT ?? '3101',
    HOSTNAME: 'localhost',
  },
});
const stop = () => child.kill('SIGTERM');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
child.on('exit', (code) => process.exit(code ?? 0));
