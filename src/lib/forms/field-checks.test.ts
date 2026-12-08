import { describe, expect, it } from 'vitest';

import { emailSchema } from '@shared/schemas/auth';

import { EMAIL_MAX_LENGTH, FIELD_WORDS, fieldKindOf, fieldProblem } from './field-checks';

const kind = (facts: Partial<Parameters<typeof fieldKindOf>[0]>) =>
  fieldKindOf({ tagName: 'INPUT', type: 'text', name: 'x', autocomplete: null, ...facts });

describe('an email’s length (backend 2a470a8)', () => {
  it('stops where the API’s email column does: a re-pin that moves it fails here', () => {
    const email = (length: number) => `${'a'.repeat(length - '@example.com'.length)}@example.com`;
    expect(emailSchema.safeParse(email(EMAIL_MAX_LENGTH)).success).toBe(true);
    expect(emailSchema.safeParse(email(EMAIL_MAX_LENGTH + 1)).success).toBe(false);
  });
});

describe('a plain form field, checked on blur (14A, UX_AUDIT_12 row 22)', () => {
  it('knows the field from its own attributes', () => {
    expect(kind({ type: 'email' })).toBe('email');
    expect(kind({ type: 'tel' })).toBe('mobile');
    expect(kind({ autocomplete: 'billing tel' })).toBe('mobile');
    expect(kind({ autocomplete: 'shipping postal-code' })).toBe('pincode');
    expect(kind({ name: 'billing-pincode' })).toBe('pincode');
    expect(kind({ type: 'password' })).toBe('password');
    expect(kind({ name: 'identifier' })).toBe('identifier');
    expect(kind({ name: 'contact' })).toBe('identifier');
    expect(kind({ tagName: 'SELECT', type: 'select' })).toBe('choice');
    expect(kind({ name: 'line1' })).toBe('text');
  });

  it('says what is missing only for a required field', () => {
    const base = { value: '  ', minLength: 0 };
    expect(fieldProblem({ ...base, kind: 'mobile', required: true })).toBe(
      'Please enter your mobile number.',
    );
    expect(fieldProblem({ ...base, kind: 'mobile', required: false })).toBeNull();
    expect(fieldProblem({ ...base, kind: 'choice', required: true })).toBe('Please choose one.');
  });

  it('checks each kind by the server’s own rules', () => {
    const check = (kindOf: Parameters<typeof fieldProblem>[0]['kind'], value: string, min = 0) =>
      fieldProblem({ kind: kindOf, value, required: true, minLength: min });
    expect(check('email', 'meera@example')).toBe(FIELD_WORDS.email.invalid);
    expect(check('email', 'meera@example.com')).toBeNull();
    // The ten digits checkout sends (tenDigitMobile): +91 and a leading 0 are fine.
    expect(check('mobile', '98123 4567')).toBe(FIELD_WORDS.mobile.invalid);
    expect(check('mobile', '+91 98123 45678')).toBeNull();
    expect(check('mobile', '098123 45678')).toBeNull();
    expect(check('mobile', '58123 45678')).toBe(FIELD_WORDS.mobile.invalid);
    expect(check('pincode', '056001')).toBe(FIELD_WORDS.pincode.invalid);
    expect(check('pincode', '560001')).toBeNull();
    expect(check('identifier', 'meera')).toBe(FIELD_WORDS.identifier.invalid);
    expect(check('identifier', '9812345678')).toBeNull();
    expect(check('identifier', 'meera@example.com')).toBeNull();
    expect(check('password', 'short', 10)).toBe('Please use at least 10 characters.');
    expect(check('password', 'long enough now', 10)).toBeNull();
    expect(check('text', 'M', 2)).toBe('This is too short.');
    expect(check('text', 'Meera', 2)).toBeNull();
  });
});
