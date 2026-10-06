import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy } from './headers';

const directive = (policy: string, name: string) =>
  policy
    .split('; ')
    .find((entry) => entry.startsWith(`${name} `))
    ?.slice(name.length + 1);

describe('contentSecurityPolicy', () => {
  const development = contentSecurityPolicy({ production: false, mediaOrigins: [] });
  const production = contentSecurityPolicy({ production: true, mediaOrigins: [] });

  it('allows the inline ₹ face (data:) in development exactly as in production (P9c)', () => {
    expect(directive(development, 'font-src')).toBe("'self' data:");
    expect(directive(production, 'font-src')).toBe("'self' data:");
  });

  it('adds only what next dev needs in development', () => {
    expect(directive(development, 'script-src')).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
    expect(directive(production, 'script-src')).toBe("'self' 'unsafe-inline'");
    expect(directive(development, 'connect-src')).toBe("'self' ws:");
    expect(directive(production, 'connect-src')).toBe("'self'");
  });
});
