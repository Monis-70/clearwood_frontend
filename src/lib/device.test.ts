import { describe, expect, it } from 'vitest';

import { apiDevice, deviceFromUserAgent, isDevice } from './device';

describe('device class', () => {
  it('matches the backend classifier', () => {
    expect(deviceFromUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)')).toBe(
      'mobile',
    );
    expect(deviceFromUserAgent('Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)')).toBe('mobile');
    expect(deviceFromUserAgent('Mozilla/5.0 (Linux; Android 14; SM-X710)')).toBe('mobile');
    expect(deviceFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/140.0')).toBe(
      'desktop',
    );
    expect(deviceFromUserAgent(null)).toBe('desktop');
  });

  it('validates segments and spells the API value', () => {
    expect(isDevice('mobile')).toBe(true);
    expect(isDevice('tablet')).toBe(false);
    expect(apiDevice('mobile')).toBe('MOBILE');
    expect(apiDevice('desktop')).toBe('DESKTOP');
  });
});
