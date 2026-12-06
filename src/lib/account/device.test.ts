import { describe, expect, it } from 'vitest';

import { browserOnSystem, deviceName } from './device';

const AGENTS: Array<[string, string | null]> = [
  [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
    'Edge on Windows',
  ],
  [
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36',
    'Samsung Internet on Android',
  ],
  [
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Chrome on Android',
  ],
  [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    'Safari on iPhone',
  ],
  [
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
    'Chrome on iPhone',
  ],
  [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
    'Safari on macOS',
  ],
  [
    'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    'Firefox on Linux',
  ],
  ['ClearWoodStorefront/1.0 (personal)', null],
  ['node', null],
];

describe('device names (BC-27)', () => {
  it('reads the browser and the system from a User-Agent', () => {
    for (const [agent, name] of AGENTS) expect(browserOnSystem(agent), agent).toBe(name);
    expect(browserOnSystem(null)).toBeNull();
  });

  it('prefers the sign-in’s own label, and says “Unknown device” when nothing is known', () => {
    expect(deviceName({ deviceLabel: 'Asha’s laptop', userAgent: AGENTS[0]?.[0] ?? null })).toBe(
      'Asha’s laptop',
    );
    expect(deviceName({ deviceLabel: '  ', userAgent: AGENTS[2]?.[0] ?? null })).toBe(
      'Chrome on Android',
    );
    expect(deviceName({ deviceLabel: null, userAgent: 'ClearWoodStorefront/1.0 (personal)' })).toBe(
      'Unknown device',
    );
    expect(deviceName({ deviceLabel: null, userAgent: null })).toBe('Unknown device');
  });
});
