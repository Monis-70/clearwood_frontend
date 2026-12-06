import { spawn, spawnSync } from 'node:child_process';

import { expect, test } from '../e2e/support/guard';

/**
 * 12B: `npm run fake:fidelity` as part of e2e:real. The fake API, started here on a port of its
 * own (a developer's fake e2e may hold :7998), and this stack's API answer the same requests as
 * one new shopper each (`scripts/fake-fidelity/scenario.ts`: catalog, cart, sign-up and sign-in,
 * addresses, checkout and a placed order, its cancel, the sessions, the account closed), and
 * every answer must have the same shape. The real side's shopper ends closed (BC-29).
 */
const API = process.env.CLEARWOOD_API_ORIGIN ?? 'http://127.0.0.1:7181';
const FAKE = 'http://127.0.0.1:7996';

test('the fake API answers every step in the real API’s shapes (fake:fidelity)', async () => {
  test.setTimeout(180_000);
  const fake = spawn(process.execPath, ['--import', 'tsx', 'e2e/fake-api/server.ts'], {
    env: { ...process.env, FAKE_API_PORT: new URL(FAKE).port },
    stdio: 'ignore',
  });
  try {
    await expect
      .poll(
        async () => {
          try {
            return (await fetch(`${FAKE}/ready`)).ok;
          } catch {
            return false;
          }
        },
        { timeout: 30_000, message: 'the fake API comes up' },
      )
      .toBe(true);
    const run = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/fake-fidelity/run.ts'], {
      env: { ...process.env, FIDELITY_FAKE: FAKE, FIDELITY_REAL: API },
      encoding: 'utf8',
      timeout: 150_000,
    });
    const output = `${run.stdout ?? ''}${run.stderr ?? ''}`;
    console.log(output.trim().split('\n').at(-1));
    expect(run.status, output).toBe(0);
  } finally {
    fake.kill();
  }
});
