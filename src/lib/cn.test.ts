import { describe, expect, it } from 'vitest';

import { cn } from './cn';

describe('cn', () => {
  it('keeps a type-scale size and a colour side by side', () => {
    expect(cn('text-h1 text-ink')).toBe('text-h1 text-ink');
  });

  it('lets later utilities of the same kind win', () => {
    expect(cn('text-body', 'text-small')).toBe('text-small');
    expect(cn('text-ink', 'text-ink-soft')).toBe('text-ink-soft');
    expect(cn('rounded-sm', false, 'rounded-pill')).toBe('rounded-pill');
  });
});
