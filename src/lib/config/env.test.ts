import { describe, expect, it } from 'vitest';

import { outboxCounts } from './env';

describe('the development outbox (BC-28)', () => {
  const local = { CLEARWOOD_DEV_OUTBOX: '1', CLEARWOOD_API_ORIGIN: 'http://127.0.0.1:7181' };

  it('counts mail and codes as live only when asked, for a local API that is not production', () => {
    expect(outboxCounts(local, 'development')).toBe(true);
    expect(outboxCounts({ ...local, CLEARWOOD_DEV_OUTBOX: 'true' }, 'test')).toBe(true);
    // Never for a production API, an API that does not say what it is, or a remote one.
    expect(outboxCounts(local, 'production')).toBe(false);
    expect(outboxCounts(local, undefined)).toBe(false);
    expect(
      outboxCounts({ ...local, CLEARWOOD_API_ORIGIN: 'https://api.clearwood.in' }, 'development'),
    ).toBe(false);
    // Not asked: the drivers decide, as always.
    expect(outboxCounts({ ...local, CLEARWOOD_DEV_OUTBOX: '0' }, 'development')).toBe(false);
    expect(outboxCounts({ CLEARWOOD_API_ORIGIN: local.CLEARWOOD_API_ORIGIN }, 'development')).toBe(
      false,
    );
  });
});
