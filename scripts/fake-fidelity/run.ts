/**
 * `npm run fake:fidelity` (Prompt 12A A3): the same requests, as one new shopper, to the fake API
 * and to a real one, then every answer compared by SHAPE (`shape.ts`): keys, types, enum members,
 * pagination meta, error codes and the envelope; never values.
 *
 *   FIDELITY_FAKE          the fake API (default http://127.0.0.1:7998)
 *   FIDELITY_REAL          the API to hold it against (required; this machine only)
 *   FIDELITY_PINCODE       a pincode both deliver to with cash on delivery (default 560001)
 *   FIDELITY_REAL_FIXTURE  `email|password|orderNumber`: a customer's order on the real API that
 *                          has a shipment and a tax invoice (without it those steps are skipped)
 *
 * 12A runs it fake against fake (FIDELITY_REAL=http://127.0.0.1:7998); 12B points it at the local
 * stack and wires it into e2e:real. It writes (a customer, a cart, an order) on both sides, so it
 * refuses any origin that is not this machine. Exit 1 on any difference.
 */
import { SideClient } from './client';
import { optionsFor, runScenario, type Fixture } from './scenario';
import { compareAnswers, type Difference } from './shape';

/** The fake API's own customer with a shipped, invoiced order (`e2e/fake-api/account.ts`). */
const FAKE_FIXTURE: Fixture = {
  email: 'asha@example.com',
  password: 'fixture-password-1',
  orderNumber: 'CW/2026-27/000123',
};

function fixtureFrom(value: string | undefined): Fixture | null {
  if (!value) return null;
  const [email, password, orderNumber] = value.split('|');
  if (!email || !password || !orderNumber) {
    throw new Error('FIDELITY_REAL_FIXTURE must be "email|password|orderNumber"');
  }
  return { email, password, orderNumber };
}

async function record(side: SideClient, fixture: Fixture | null, pincode: string) {
  try {
    await runScenario(side, { pincode, fixture });
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

async function main(): Promise<number> {
  const fakeOrigin = process.env.FIDELITY_FAKE ?? 'http://127.0.0.1:7998';
  const realOrigin = process.env.FIDELITY_REAL;
  if (!realOrigin) {
    console.error('Set FIDELITY_REAL to the API to compare the fake with (this machine only).');
    return 2;
  }
  const pincode = process.env.FIDELITY_PINCODE ?? '560001';
  const againstItself = realOrigin === fakeOrigin;
  const realFixture = againstItself ? FAKE_FIXTURE : fixtureFrom(process.env.FIDELITY_REAL_FIXTURE);
  // Both sides run the same steps: without a real fixture, neither reads one.
  const fakeFixture = realFixture ? FAKE_FIXTURE : null;

  const fake = new SideClient(fakeOrigin);
  const real = new SideClient(realOrigin);
  console.log(`fake:fidelity  fake ${fakeOrigin}  real ${realOrigin}`);
  if (!realFixture) console.log('  (no FIDELITY_REAL_FIXTURE: the fixture steps are skipped)');

  const stopped = {
    fake: await record(fake, fakeFixture, pincode),
    real: await record(real, realFixture, pincode),
  };

  const steps = [...new Set([...fake.answers.keys(), ...real.answers.keys()])];
  let differing = 0;
  let total = 0;
  for (const step of steps) {
    const own = fake.answers.get(step);
    const theirs = real.answers.get(step);
    const differences: Difference[] =
      own && theirs
        ? compareAnswers(own, theirs, optionsFor(step))
        : [
            {
              path: 'step',
              kind: 'status',
              fake: own ? String(own.status) : 'not sent',
              real: theirs ? String(theirs.status) : 'not sent',
            },
          ];
    const statuses = `${own?.status ?? '-'} / ${theirs?.status ?? '-'}`;
    if (differences.length === 0) {
      console.log(`  ok    ${step} (${statuses})`);
      continue;
    }
    differing += 1;
    total += differences.length;
    console.log(`  DIFF  ${step} (${statuses})`);
    for (const difference of differences) {
      console.log(
        `        ${difference.path}  ${difference.kind}  fake=${difference.fake}  real=${difference.real}`,
      );
    }
  }
  for (const [side, message] of Object.entries(stopped)) {
    if (message) console.log(`  STOPPED  the ${side} side: ${message}`);
  }
  const failed = differing > 0 || Boolean(stopped.fake || stopped.real);
  console.log(
    `${steps.length} steps, ${differing} with differences (${total} in all)${failed ? '' : ': the fake answers in the same shapes'}.`,
  );
  return failed ? 1 : 0;
}

void main().then((code) => {
  process.exitCode = code;
});
