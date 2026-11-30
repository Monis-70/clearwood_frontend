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

describe('serverWarnOnce', () => {
  it('writes a message once per process, even from a second copy of the module', async () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.resetModules();
    const first = await import('./log');
    vi.resetModules();
    const second = await import('./log');
    expect(second.serverWarnOnce).not.toBe(first.serverWarnOnce);
    first.serverWarnOnce('log-test: unknown block');
    second.serverWarnOnce('log-test: unknown block');
    second.serverWarnOnce('log-test: another block');
    expect(spy.mock.calls.map((call) => call[0])).toEqual([
      '[clearwood] log-test: unknown block',
      '[clearwood] log-test: another block',
    ]);
  });
});
