// Starts what an e2e config tests against, then keeps it running until Playwright stops it.
//   node scripts/e2e/stack.mjs fake   the fake API on :7998 + a production build (.next-e2e) on :3201
//   node scripts/e2e/stack.mjs real   a production build (.next) on :3101 against the local API :7181
//   node scripts/e2e/stack.mjs outbox the same build on :3102 once :3101 is up, reading the API's
//                                     development outbox (BC-28: mail and codes count as live)
//   node scripts/e2e/stack.mjs dev    `next dev` (.next-dev-e2e) on :3301 against the local API :7181
// Refuses any API origin that is not this machine.
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const mode = process.argv[2];
const LOOPBACK = /^http:\/\/(127\.0\.0\.1|localhost):\d+$/;

const settings =
  mode === 'fake'
    ? {
        api: 'http://127.0.0.1:7998',
        port: '3201',
        distDir: '.next-e2e',
      }
    : mode === 'real' || mode === 'outbox'
      ? {
          api: process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181',
          port: mode === 'real' ? '3101' : '3102',
          distDir: '.next',
        }
      : mode === 'dev'
        ? {
            api: process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181',
            port: '3301',
            // Its own dist dir, so it never collides with a developer's `next dev` on :3001.
            distDir: '.next-dev-e2e',
          }
        : null;
if (!settings) {
  console.error('usage: node scripts/e2e/stack.mjs <fake|real|outbox|dev>');
  process.exit(2);
}
if (!LOOPBACK.test(settings.api)) {
  console.error(`Refusing to test against ${settings.api}: local only.`);
  process.exit(2);
}

const env = {
  ...process.env,
  CLEARWOOD_API_ORIGIN: settings.api,
  CLEARWOOD_MEDIA_ORIGINS:
    mode === 'fake'
      ? settings.api
      : (process.env.CLEARWOOD_MEDIA_ORIGINS ?? 'http://localhost:7181'),
  NEXT_PUBLIC_SITE_URL: `http://localhost:${settings.port}`,
  CLEARWOOD_PREVIEW_TOOLS: '1',
  CLEARWOOD_DIST_DIR: settings.distDir,
  PORT: settings.port,
};

const children = [];
const stopAll = () => {
  for (const child of children) child.kill('SIGTERM');
};
process.on('SIGINT', () => (stopAll(), process.exit(0)));
process.on('SIGTERM', () => (stopAll(), process.exit(0)));

async function waitFor(url, attempts = 60) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`${url} did not come up`);
}

if (mode === 'fake') {
  children.push(
    spawn(process.execPath, ['--import', 'tsx', 'e2e/fake-api/server.ts'], {
      cwd: ROOT,
      stdio: 'inherit',
      env,
    }),
  );
}
await waitFor(`${settings.api}/ready`);

const next = path.join(ROOT, 'node_modules', 'next', 'dist', 'bin', 'next');

if (mode === 'outbox') {
  // BC-28: the build `real` made and serves on :3101 (so wait for it: never build twice, never
  // copy its static files while that server reads them), a second server reading the outbox.
  await waitFor('http://localhost:3101/', 960);
  const nextEnv = await import('@next/env');
  nextEnv.default.loadEnvConfig(ROOT, false);
  const outbox = spawn(process.execPath, [path.join(ROOT, '.next', 'standalone', 'server.js')], {
    cwd: ROOT,
    stdio: 'inherit',
    env: {
      ...process.env,
      ...env,
      NODE_ENV: 'production',
      HOSTNAME: 'localhost',
      CLEARWOOD_DEV_OUTBOX: '1',
    },
  });
  children.push(outbox);
  outbox.on('exit', (code) => {
    stopAll();
    process.exit(code ?? 0);
  });
} else {
  if (mode !== 'dev') {
    const build = spawnSync(process.execPath, [next, 'build'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...env, NODE_ENV: 'production' },
    });
    if (build.status !== 0) {
      stopAll();
      process.exit(build.status ?? 1);
    }
  }

  const server =
    mode === 'dev'
      ? spawn(process.execPath, [next, 'dev', '-p', settings.port], {
          cwd: ROOT,
          stdio: 'inherit',
          env: { ...env, NODE_ENV: 'development' },
        })
      : spawn(process.execPath, [path.join(ROOT, 'scripts', 'serve-standalone.mjs')], {
          cwd: ROOT,
          stdio: 'inherit',
          env,
        });
  children.push(server);
  server.on('exit', (code) => {
    stopAll();
    process.exit(code ?? 0);
  });
}
