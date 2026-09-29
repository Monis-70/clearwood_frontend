import { afterEach, describe, expect, it, vi } from 'vitest';

import { devWarn } from './log';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('devWarn', () => {
  it('writes each distinct message once', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    devWarn('log-test: once');
    devWarn('log-test: once');
    devWarn('log-test: twice');
    expect(spy.mock.calls.map((call) => call[0])).toEqual([
      '[clearwood] log-test: once',
      '[clearwood] log-test: twice',
    ]);
  });

  it('is silent in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    devWarn('log-test: production');
    expect(spy).not.toHaveBeenCalled();
  });
});
