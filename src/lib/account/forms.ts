import 'server-only';

import { NextResponse } from 'next/server';

import { findIndianState, INDIAN_PHONE_PATTERN, INDIAN_PINCODE_PATTERN } from '@shared/constants';
import { ACCOUNT_CLOSE_CONFIRMATION } from '@shared/schemas/auth';
import type { CustomerDto, CustomerSignInResponse } from '@shared/types/auth';

import type { EndpointDef } from '@/lib/api/endpoint';
import { accountRoutes, authRoutes } from '@/lib/api/endpoints';
import { lengthIssueOf } from '@/lib/api/errors';
import {
  anonymousSession,
  currentSession,
  guestSession,
  personalRequest,
  type PersonalSession,
} from '@/lib/api/personal';
import { isSameOrigin } from '@/lib/cart/forms';
import { isLive } from '@/lib/data/capabilities';
import { EMAIL_MAX_LENGTH } from '@/lib/forms/field-checks';
import { orderCancelPath, orderPath } from '@/lib/urls';

import { contactEmail, contactPhone, contactStepPath, type ContactStep } from './contact';
import { isPersonalPath, safeNext } from './next';
import { accountOrderNumber } from './paths';
import {
  accountProblemOf,
  CANCEL_CONFIRMATION,
  CANCEL_NOTE_MAX,
  CLOSE_CODE_SENT,
  CLOSE_CODE_STEP,
  mergeCodes,
  NOT_CANCELLABLE,
  problemText,
  resendWait,
  SESSIONS_FORM,
  SET_PASSWORD,
  type AccountDone,
  type AccountProblem,
  type MergeCode,
} from './words';

/**
 * Prompt 10 A3 (lead decision 3): every sign-in and account form posts here. Same-origin only;
 * the API is called through the personal client; its `Set-Cookie` is relayed unchanged; the answer
 * is a 303 with a closed result code (PRG), or JSON when the page's island asks for it
 * (`Accept: application/json`), so with JavaScript errors show in place and nothing typed is lost.
 * A password is read from the body, sent to the API and never written anywhere else.
 */
type Fields = Readonly<Record<string, string | undefined>>;
const MAX_BODY = 8_192;

export const AUTH_ACTIONS = [
  'login',
  'register',
  'logout',
  'forgot',
  'reset',
  'otp-request',
  'otp-verify',
] as const;
export const ACCOUNT_ACTIONS = [
  'profile',
  'contact',
  'contact-code',
  'password',
  'address-create',
  'address-update',
  'address-delete',
  'address-default',
  'cancel',
  'session-end',
  'sessions-end-others',
  'close',
  'close-code',
] as const;

interface Outcome {
  location: string;
  setCookies: string[];
  /** JSON mode: the access cookie's lifetime, so the browser knows when to refresh (D54). */
  expiresIn?: number;
  problem?: AccountProblem;
  field?: string;
}

const PAGE = {
  login: '/account/login',
  register: '/account/register',
  forgot: '/account/forgot-password',
  reset: '/account/reset-password',
  otp: '/account/otp',
  profile: '/account/profile',
  security: '/account/security',
  close: '/account/security/close',
  closed: '/account/closed',
  addresses: '/account/addresses',
  orders: '/account/orders',
} as const;

function withQuery(path: string, params: Record<string, string | undefined>): string {
  const url = new URL(path, 'http://storefront.invalid');
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') url.searchParams.set(key, value);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

const done = (path: string, code: AccountDone, extra: Record<string, string> = {}) =>
  withQuery(path, { done: code, ...extra });

async function readFields(request: Request): Promise<Fields | null> {
  const type = request.headers.get('content-type') ?? '';
  if (!type.startsWith('application/x-www-form-urlencoded')) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  const fields: Record<string, string> = {};
  for (const [name, value] of new URLSearchParams(text)) fields[name] = value;
  return fields;
}

const text = (value: string | undefined, min: number, max: number) => {
  const trimmed = (value ?? '').trim();
  return trimmed.length >= min && trimmed.length <= max ? trimmed : null;
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const email = (value: string | undefined) => {
  const trimmed = (value ?? '').trim().toLowerCase();
  return trimmed.length <= EMAIL_MAX_LENGTH && EMAIL.test(trimmed) ? trimmed : null;
};
const phone = (value: string | undefined) => {
  const digits = (value ?? '').replace(/[\s()-]/g, '').replace(/^\+/, '');
  return /^[1-9][0-9]{7,14}$/.test(digits) ? digits : null;
};
const checked = (value: string | undefined) => value === 'on' || value === 'true';
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** BC-43: the `currentPassword` sent when setting a first password (the API reads none then). */
const NO_PASSWORD_YET = 'none';

/* ------------------------------------------------------------------ sign-in and the merge */

/**
 * BC-26 (backend `1270f13`): sign-in carries the guest cart cookie, the API merges that cart and
 * says what it did in the sign-in answer (`mergeReport`), and the notice says it (D55's words). No
 * second call to `POST /cart/merge`; a report of null (no guest cart, or the merge could not run)
 * adds nothing to the welcome, and that cart stays on its cookie for the next sign-in.
 */
async function signIn(
  def: EndpointDef,
  body: unknown,
  session: PersonalSession,
  next: string,
  isNew: boolean,
): Promise<Outcome> {
  const signed = await personalRequest<CustomerSignInResponse>(def, guestSession(session), {
    body,
  });
  const setCookies = [...signed.setCookies];
  const report = signed.data?.mergeReport ?? null;
  const codes: MergeCode[] = report ? mergeCodes(report) : [];
  const target = safeNext(next);
  // A-001: an OTP sign-in can make an account (`isNewAccount`) or claim one (`claimed`).
  const created = isNew || signed.data?.isNewAccount === true;
  const claimed = !created && signed.data?.claimed === true;
  const welcome =
    [created ? 'new' : null, claimed ? 'claimed' : null, ...codes].filter(Boolean).join('.') || '1';
  return {
    location: isPersonalPath(target) ? withQuery(target, { welcome }) : target,
    setCookies,
    expiresIn: signed.data?.tokens?.expiresIn,
  };
}

async function authOutcome(action: string, fields: Fields): Promise<Outcome> {
  const session = await currentSession();
  const next = safeNext(fields.next);
  const keepNext = { next: next === '/account' ? undefined : next } as Record<string, string>;
  const fail = (path: string, problem: AccountProblem, extra: Record<string, string> = {}) => ({
    location: withQuery(path, { problem, ...keepNext, ...extra }),
    setCookies: [],
    problem,
  });
  switch (action) {
    case 'login': {
      const identifier = text(fields.identifier, 3, 200);
      const password = fields.password ?? '';
      if (!identifier || password.length < 1 || password.length > 200) {
        return fail(PAGE.login, 'credentials');
      }
      try {
        return await signIn(authRoutes.login, { identifier, password }, session, next, false);
      } catch (error) {
        return fail(PAGE.login, accountProblemOf(error, 'login'));
      }
    }
    case 'register': {
      const name = text(fields.name, 2, 120);
      const address = email(fields.email);
      const mobile = fields.phone?.trim() ? phone(fields.phone) : undefined;
      const password = fields.password ?? '';
      if (!name || !address || mobile === null) {
        return {
          ...fail(PAGE.register, 'invalid'),
          field: !name ? 'name' : !address ? 'email' : 'phone',
        };
      }
      if (password.length < 10 || password.length > 200) {
        return { ...fail(PAGE.register, 'password-weak'), field: 'password' };
      }
      try {
        return await signIn(
          authRoutes.register,
          {
            name,
            email: address,
            ...(mobile ? { phone: mobile } : {}),
            password,
            marketingOptIn: checked(fields.marketingOptIn),
            acceptsWhatsapp: checked(fields.acceptsWhatsapp),
          },
          session,
          next,
          true,
        );
      } catch (error) {
        const problem = accountProblemOf(error, 'register');
        return withLength(
          {
            ...fail(PAGE.register, problem),
            field:
              problem === 'password-weak' || problem === 'password-required'
                ? 'password'
                : problem === 'exists'
                  ? namedField(error, ['email', 'phone'])
                  : undefined,
          },
          error,
        );
      }
    }
    case 'logout': {
      // The server holds no refresh cookie (D6): the API ends the session the access cookie names
      // and clears every cookie. With JavaScript the browser signs out itself (D56).
      try {
        const result = await personalRequest<unknown>(authRoutes.logout, session);
        return { location: '/', setCookies: result.setCookies };
      } catch {
        return { location: '/', setCookies: [] };
      }
    }
    case 'forgot': {
      const address = email(fields.email);
      if (!address) return { ...fail(PAGE.forgot, 'invalid'), field: 'email' };
      try {
        await personalRequest<unknown>(authRoutes.forgotPassword, anonymousSession(session), {
          body: { email: address },
        });
      } catch (error) {
        const problem = accountProblemOf(error, 'forgot');
        // The same answer whatever the email (decision 6); only a limit or an outage is said,
        // and an email longer than any account can hold (A-195).
        if (problem === 'rate-limited' || problem === 'unavailable')
          return fail(PAGE.forgot, problem);
        if (problem === 'too-long') return withLength(fail(PAGE.forgot, problem), error);
      }
      return { location: done(PAGE.forgot, 'reset-sent'), setCookies: [] };
    }
    case 'reset': {
      const token = /^[A-Za-z0-9_-]{20,200}$/.test(fields.token ?? '') ? fields.token : null;
      const password = fields.password ?? '';
      if (!token) return fail(PAGE.forgot, 'reset-token');
      if (password.length < 10 || password.length > 200) {
        return { ...fail(PAGE.reset, 'password-weak', { token }), field: 'password' };
      }
      try {
        await personalRequest<unknown>(authRoutes.resetPassword, anonymousSession(session), {
          body: { token, newPassword: password },
        });
        return { location: done(PAGE.login, 'reset'), setCookies: [] };
      } catch (error) {
        const problem = accountProblemOf(error, 'reset');
        return problem === 'reset-token'
          ? fail(PAGE.forgot, problem)
          : { ...fail(PAGE.reset, problem, { token }), field: 'password' };
      }
    }
    case 'otp-request': {
      const raw = (fields.destination ?? '').trim();
      const address = raw.includes('@') ? email(raw) : null;
      const mobile = address ? null : phone(raw);
      if (!address && !mobile) return { ...fail(PAGE.otp, 'invalid'), field: 'destination' };
      try {
        await personalRequest<unknown>(authRoutes.otpRequest, anonymousSession(session), {
          body: address
            ? { email: address, purpose: 'LOGIN' }
            : { phone: mobile, purpose: 'LOGIN' },
        });
        return {
          location: withQuery(PAGE.otp, {
            done: 'otp-sent',
            to: address ?? mobile ?? '',
            ...keepNext,
          }),
          setCookies: [],
        };
      } catch (error) {
        const problem = accountProblemOf(error, 'otp-request');
        const wait = problem === 'otp-resend' ? resendWait(error) : null;
        return fail(PAGE.otp, problem, wait ? { wait: String(wait) } : {});
      }
    }
    case 'otp-verify': {
      const destination = text(fields.destination, 3, 200);
      const code = /^[0-9]{4,8}$/.test((fields.code ?? '').trim()) ? fields.code?.trim() : null;
      if (!destination || !code) {
        return { ...fail(PAGE.otp, 'otp-code', { to: destination ?? '' }), field: 'code' };
      }
      try {
        return await signIn(
          authRoutes.otpVerify,
          { destination, code, purpose: 'LOGIN' },
          session,
          next,
          false,
        );
      } catch (error) {
        return {
          ...fail(PAGE.otp, accountProblemOf(error, 'otp-verify'), { to: destination }),
          field: 'code',
        };
      }
    }
    default:
      return fail(PAGE.login, 'failed');
  }
}

/* ------------------------------------------------------------------ a new email or phone (A-001) */

interface ProfileBody {
  name: string;
  email?: string;
  phone?: string;
  marketingOptIn: boolean;
  acceptsWhatsapp: boolean;
}

const errorCode = (error: unknown) => (error as { code?: unknown } | null)?.code;
const failAt = (path: string, problem: AccountProblem): Outcome => ({
  location: withQuery(path, { problem }),
  setCookies: [],
  problem,
});
/** An ended session goes back to its page, which signs in again in the browser (D54). */
const ended = (path: string): Outcome => ({
  location: path,
  setCookies: [],
  problem: 'session-ended',
});

/**
 * Backend `c2ec7b5`: a refusal about one field names it (`details.field`, the request's key): a
 * taken email or mobile number, a wrong code. Only the form's own fields are taken.
 */
function namedField<Name extends string>(error: unknown, names: readonly Name[]): Name | undefined {
  const field = (error as { details?: { field?: unknown } | null } | null)?.details?.field;
  return names.find((name) => name === field);
}

/**
 * A-195 (backend `d4b5daa`, 2a470a8): a text the API found too long or too short is said beside
 * its field, with the API's own limit in the address (`max`, as the address limit's number).
 */
function withLength(outcome: Outcome, error: unknown): Outcome {
  if (outcome.problem !== 'too-long' && outcome.problem !== 'too-short') return outcome;
  const length = lengthIssueOf((error as { details?: unknown } | null)?.details);
  if (!length) return outcome;
  const field = length.path.split('.').pop() ?? '';
  return {
    ...outcome,
    location: withQuery(outcome.location, { max: String(length.limit) }),
    field: /^[A-Za-z][A-Za-z0-9]{0,39}$/.test(field) ? field : outcome.field,
  };
}

/** The new details a code-step form names (hidden fields), checked like the address. */
function contactOf(fields: Fields): ContactStep | null {
  const step = { email: contactEmail(fields.email), phone: contactPhone(fields.phone) };
  return step.email || step.phone ? step : null;
}

/**
 * Sends a CONTACT_CHANGE code to each new detail. A code sent a moment ago still stands
 * (`OTP_RESEND_TOO_SOON`), so that is no failure. `null` once every code is out.
 */
async function sendContactCodes(
  session: PersonalSession,
  step: ContactStep,
  back: string,
): Promise<Outcome | null> {
  const destinations: Array<{ email: string } | { phone: string }> = [];
  if (step.email) destinations.push({ email: step.email });
  if (step.phone) destinations.push({ phone: step.phone });
  for (const destination of destinations) {
    try {
      await personalRequest<unknown>(authRoutes.otpRequest, anonymousSession(session), {
        body: { ...destination, purpose: 'CONTACT_CHANGE' },
      });
    } catch (error) {
      if (errorCode(error) === 'OTP_RESEND_TOO_SOON') continue;
      const problem = accountProblemOf(error, 'contact-code');
      return failAt(back, problem === 'unavailable' ? 'contact-change-off' : problem);
    }
  }
  return null;
}

/**
 * The profile was refused for a new email or phone without its code (A-001). Whatever needs no
 * proof is saved now. With one-time codes live, a code goes to each new detail and the page asks
 * for them (`?confirm=`); without, nothing can prove a new detail, and the page says so.
 */
async function contactChange(
  session: PersonalSession,
  body: ProfileBody,
  error: unknown,
): Promise<Outcome> {
  const field =
    (error as { details?: { field?: unknown } | null }).details?.field === 'phone'
      ? 'phone'
      : 'email';
  const refused = (failure: unknown) => {
    const problem = accountProblemOf(failure, 'profile');
    return problem === 'session-ended' ? ended(PAGE.profile) : failAt(PAGE.profile, problem);
  };
  let current: CustomerDto;
  try {
    current = (await personalRequest<{ customer: CustomerDto }>(authRoutes.me, session)).data
      .customer;
  } catch (failure) {
    return refused(failure);
  }
  const step: ContactStep = {
    email: body.email && body.email !== (current.email ?? '').toLowerCase() ? body.email : null,
    phone: body.phone && body.phone !== current.phone ? body.phone : null,
  };
  if (
    body.name !== current.name ||
    body.marketingOptIn !== current.marketingOptIn ||
    body.acceptsWhatsapp !== current.acceptsWhatsapp
  ) {
    try {
      await personalRequest(authRoutes.updateMe, session, {
        body: {
          name: body.name,
          marketingOptIn: body.marketingOptIn,
          acceptsWhatsapp: body.acceptsWhatsapp,
        },
      });
    } catch (failure) {
      return refused(failure);
    }
  }
  if (!(await isLive('otp'))) return { ...failAt(PAGE.profile, 'contact-change-off'), field };
  if (!step.email && !step.phone) return { ...failAt(PAGE.profile, 'contact-verify'), field };
  return (
    (await sendContactCodes(session, step, PAGE.profile)) ?? {
      location: contactStepPath(step),
      setCookies: [],
    }
  );
}

/* ------------------------------------------------------------------ the account */

const ADDRESS_FIELDS = [
  'fullName',
  'phone',
  'altPhone',
  'line1',
  'line2',
  'landmark',
  'city',
  'stateCode',
  'pincode',
  'label',
  'type',
  'deliveryInstructions',
] as const;

/** The address form's fields as the API's `addressCreateSchema` takes them, or the bad field. */
export function addressBody(fields: Fields): { body: Record<string, unknown> } | { field: string } {
  const fullName = text(fields.fullName, 2, 120);
  if (!fullName) return { field: 'fullName' };
  const mobile = (fields.phone ?? '').trim();
  if (!INDIAN_PHONE_PATTERN.test(mobile)) return { field: 'phone' };
  const alt = (fields.altPhone ?? '').trim();
  if (alt && !INDIAN_PHONE_PATTERN.test(alt)) return { field: 'altPhone' };
  const line1 = text(fields.line1, 3, 200);
  if (!line1) return { field: 'line1' };
  const pincode = (fields.pincode ?? '').trim();
  if (!INDIAN_PINCODE_PATTERN.test(pincode)) return { field: 'pincode' };
  const city = text(fields.city, 2, 80);
  if (!city) return { field: 'city' };
  const state = findIndianState(fields.stateCode ?? '');
  if (!state) return { field: 'stateCode' };
  const optional = (value: string | undefined, max: number) => {
    const trimmed = (value ?? '').trim();
    return trimmed ? trimmed.slice(0, max) : null;
  };
  const type = ['HOME', 'OFFICE', 'OTHER'].includes(fields.type ?? '') ? fields.type : 'HOME';
  return {
    body: {
      fullName,
      phone: mobile,
      altPhone: alt || null,
      line1,
      line2: optional(fields.line2, 200),
      landmark: optional(fields.landmark, 120),
      city,
      state: state.name,
      stateCode: state.code,
      pincode,
      country: 'IN',
      label: optional(fields.label, 40),
      type,
      deliveryInstructions: optional(fields.deliveryInstructions, 500),
      ...(fields.isDefaultShipping !== undefined
        ? { isDefaultShipping: checked(fields.isDefaultShipping) }
        : {}),
      ...(fields.isDefaultBilling !== undefined
        ? { isDefaultBilling: checked(fields.isDefaultBilling) }
        : {}),
    },
  };
}

async function accountOutcome(action: string, fields: Fields): Promise<Outcome> {
  const session = await currentSession();
  const fail = (path: string, problem: AccountProblem, extra: Record<string, string> = {}) => ({
    location: withQuery(path, { problem, ...extra }),
    setCookies: [],
    problem,
  });
  const call = async (
    path: string,
    kind: string,
    work: () => Promise<unknown>,
    success: AccountDone,
    back = path,
  ): Promise<Outcome> => {
    try {
      await work();
      return { location: done(back, success), setCookies: [] };
    } catch (error) {
      const problem = accountProblemOf(error, kind);
      // An ended session: the page itself decides (it signs in again in the browser, D54).
      if (problem === 'session-ended') return { location: path, setCookies: [], problem };
      const extra: Record<string, string> = {};
      const max = (error as { details?: { max?: unknown } })?.details?.max;
      if (problem === 'address-limit' && Number.isInteger(max)) extra.max = String(max);
      return withLength(fail(path, problem, extra), error);
    }
  };
  switch (action) {
    case 'profile': {
      const name = text(fields.name, 2, 120);
      const address = fields.email?.trim() ? email(fields.email) : undefined;
      const mobile = fields.phone?.trim() ? phone(fields.phone) : undefined;
      if (!name || address === null || mobile === null) {
        return {
          ...fail(PAGE.profile, 'invalid'),
          field: !name ? 'name' : address === null ? 'email' : 'phone',
        };
      }
      const body: ProfileBody = {
        name,
        ...(address ? { email: address } : {}),
        ...(mobile ? { phone: mobile } : {}),
        marketingOptIn: checked(fields.marketingOptIn),
        acceptsWhatsapp: checked(fields.acceptsWhatsapp),
      };
      try {
        await personalRequest(authRoutes.updateMe, session, { body });
        return { location: done(PAGE.profile, 'profile'), setCookies: [] };
      } catch (error) {
        if (errorCode(error) === 'CONTACT_VERIFICATION_REQUIRED') {
          return contactChange(session, body, error);
        }
        const problem = accountProblemOf(error, 'profile');
        if (problem === 'session-ended') return ended(PAGE.profile);
        return withLength(
          {
            ...fail(PAGE.profile, problem),
            field: problem === 'contact-taken' ? namedField(error, ['email', 'phone']) : undefined,
          },
          error,
        );
      }
    }
    case 'contact': {
      // A-001: the codes sent to the new details, checked by the API as it saves them.
      const step = contactOf(fields);
      if (!step) return fail(PAGE.profile, 'invalid');
      const back = contactStepPath(step);
      const codeOf = (value: string | undefined) =>
        /^[0-9]{4,8}$/.test((value ?? '').trim()) ? (value ?? '').trim() : null;
      const emailCode = step.email ? codeOf(fields.emailCode) : null;
      const phoneCode = step.phone ? codeOf(fields.phoneCode) : null;
      if (step.email && !emailCode) return { ...failAt(back, 'otp-code'), field: 'emailCode' };
      if (step.phone && !phoneCode) return { ...failAt(back, 'otp-code'), field: 'phoneCode' };
      try {
        await personalRequest(authRoutes.updateMe, session, {
          body: {
            ...(step.email ? { email: step.email, emailCode } : {}),
            ...(step.phone ? { phone: step.phone, phoneCode } : {}),
          },
        });
        return { location: done(PAGE.profile, 'profile'), setCookies: [] };
      } catch (error) {
        const problem = accountProblemOf(error, 'contact');
        if (problem === 'session-ended') return ended(back);
        // `c2ec7b5`: the API names the wrong code (`emailCode`, `phoneCode`); with one asked
        // for, it is that one.
        const only = step.email && step.phone ? undefined : step.email ? 'emailCode' : 'phoneCode';
        return {
          ...failAt(back, problem === 'unavailable' ? 'contact-change-off' : problem),
          field:
            problem === 'otp-code'
              ? (namedField(error, ['emailCode', 'phoneCode']) ?? only)
              : undefined,
        };
      }
    }
    case 'contact-code': {
      const step = contactOf(fields);
      if (!step) return fail(PAGE.profile, 'invalid');
      const back = contactStepPath(step);
      return (
        (await sendContactCodes(session, step, back)) ?? {
          location: done(back, 'contact-code-sent'),
          setCookies: [],
        }
      );
    }
    case 'password': {
      // BC-43 (backend `66d7056`, 13B): an account a code made sets its first password with no
      // current one (`mode`). The API's schema still asks for a `currentPassword`, which its
      // service reads only when the account has a password (`customer-auth.service.ts`
      // `changePassword`), so a placeholder stands in until the schema says it is optional.
      const setting = fields.mode === SET_PASSWORD;
      const currentPassword = setting ? NO_PASSWORD_YET : (fields.currentPassword ?? '');
      const newPassword = fields.newPassword ?? '';
      if (currentPassword.length < 1 || currentPassword.length > 200) {
        return { ...fail(PAGE.security, 'current-password'), field: 'currentPassword' };
      }
      if (newPassword.length < 10 || newPassword.length > 200) {
        return { ...fail(PAGE.security, 'password-weak'), field: 'newPassword' };
      }
      const outcome = await call(
        PAGE.security,
        'password',
        () =>
          personalRequest(authRoutes.changePassword, session, {
            body: { currentPassword, newPassword },
          }),
        setting ? 'password-set' : 'password',
      );
      // Set meanwhile in another tab: an address to follow (with JavaScript too), so the page,
      // read again, asks for that password.
      if (setting && outcome.problem === 'current-password') {
        return {
          location: withQuery(PAGE.security, { problem: 'password-exists' }),
          setCookies: [],
        };
      }
      if (outcome.problem === 'current-password') outcome.field = 'currentPassword';
      if (outcome.problem === 'password-weak') outcome.field = 'newPassword';
      return outcome;
    }
    case 'address-create': {
      const parsed = addressBody(fields);
      const key = /^[A-Za-z0-9_-]{8,200}$/.test(fields.key ?? '') ? fields.key : undefined;
      if ('field' in parsed)
        return { ...fail(`${PAGE.addresses}/new`, 'invalid'), field: parsed.field };
      if (!key) return fail(`${PAGE.addresses}/new`, 'failed');
      return call(
        `${PAGE.addresses}/new`,
        'address-create',
        () =>
          personalRequest(accountRoutes.createAddress, session, {
            body: parsed.body,
            idempotencyKey: key,
          }),
        'address-added',
        PAGE.addresses,
      );
    }
    case 'address-update': {
      const id = ID.test(fields.id ?? '') ? (fields.id as string) : null;
      const version = /^\d{1,9}$/.test(fields.version ?? '') ? Number(fields.version) : null;
      if (!id || version === null) return fail(PAGE.addresses, 'not-found');
      const page = `${PAGE.addresses}/${id}`;
      const parsed = addressBody(fields);
      if ('field' in parsed) return { ...fail(page, 'invalid'), field: parsed.field };
      return call(
        page,
        'address-update',
        () =>
          personalRequest(accountRoutes.updateAddress, session, {
            params: { id },
            body: { ...parsed.body, version },
          }),
        'address-saved',
        PAGE.addresses,
      );
    }
    case 'address-delete': {
      const id = ID.test(fields.id ?? '') ? (fields.id as string) : null;
      if (!id) return fail(PAGE.addresses, 'not-found');
      return call(
        PAGE.addresses,
        'address-delete',
        () => personalRequest(accountRoutes.removeAddress, session, { params: { id } }),
        'address-removed',
      );
    }
    case 'address-default': {
      const id = ID.test(fields.id ?? '') ? (fields.id as string) : null;
      const usage = ['SHIPPING', 'BILLING', 'BOTH'].includes(fields.usage ?? '')
        ? fields.usage
        : null;
      if (!id || !usage) return fail(PAGE.addresses, 'invalid');
      return call(
        PAGE.addresses,
        'address-default',
        () =>
          personalRequest(accountRoutes.defaultAddress, session, {
            params: { id },
            query: { usage },
          }),
        'address-default',
      );
    }
    case 'cancel': {
      // BC-9: the order's own number, the typed confirmation (ours), and an optional note.
      const number = accountOrderNumber([fields.order ?? '']);
      if (!number) return fail(PAGE.orders, 'not-found');
      const back = orderCancelPath(number);
      const typed = (fields.confirm ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
      if (typed !== CANCEL_CONFIRMATION) {
        return { ...fail(back, 'cancel-confirm'), field: 'confirm' };
      }
      const note = (fields.note ?? '').trim();
      if (note.length > CANCEL_NOTE_MAX) return { ...fail(back, 'invalid'), field: 'note' };
      try {
        await personalRequest(accountRoutes.cancel, session, {
          params: { orderNumber: number },
          body: { reason: 'CUSTOMER_REQUEST', ...(note ? { note } : {}) },
        });
        return { location: done(orderPath(number), 'cancelled'), setCookies: [] };
      } catch (error) {
        // `cancellable` is only a hint; the API's answer is the truth. A refused cancel, or a
        // payment that came through first (A-016), reloads the cancel page, which reads the order
        // again and says why: an address to follow, with JavaScript too, not a problem in place.
        if (errorCode(error) === 'ORDER_NOT_CANCELLABLE') {
          return { location: withQuery(back, { problem: NOT_CANCELLABLE }), setCookies: [] };
        }
        const problem = accountProblemOf(error, 'cancel');
        if (problem === 'payment-arrived') {
          return { location: withQuery(back, { problem }), setCookies: [] };
        }
        return problem === 'session-ended' ? ended(back) : fail(back, problem);
      }
    }
    case 'session-end':
    case 'sessions-end-others': {
      // BC-27: one other device signed out, or every other one. A row that answers 404 had
      // already ended: the list, read again, no longer shows it. Ending this device's own session
      // clears its cookies (the API's `Set-Cookie`, relayed), like a sign-out.
      const one = action === 'session-end';
      const id = ID.test(fields.id ?? '') ? (fields.id as string) : null;
      const failed = (problem: AccountProblem): Outcome =>
        fail(PAGE.security, problem, { form: SESSIONS_FORM });
      if (one && !id) return failed('invalid');
      try {
        const answered = one
          ? await personalRequest(authRoutes.endSession, session, { params: { id: id ?? '' } })
          : await personalRequest(authRoutes.endOtherSessions, session);
        return {
          location: done(PAGE.security, one ? 'session-ended' : 'others-signed-out'),
          setCookies: answered.setCookies,
        };
      } catch (error) {
        if (one && (error as { status?: number })?.status === 404) {
          return { location: done(PAGE.security, 'session-ended'), setCookies: [] };
        }
        const problem = accountProblemOf(error, 'sessions');
        return problem === 'session-ended' ? ended(PAGE.security) : failed(problem);
      }
    }
    case 'close': {
      // BC-29: the typed confirmation, then the password, or a code sent to the account's own
      // phone or email (the code step, only while codes are live). The API checks both again.
      const viaCode = fields.via === 'code';
      const page = viaCode ? withQuery(PAGE.close, { step: CLOSE_CODE_STEP }) : PAGE.close;
      const typed = (fields.confirm ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
      if (typed !== ACCOUNT_CLOSE_CONFIRMATION) {
        return { ...fail(page, 'close-confirm'), field: 'confirm' };
      }
      let proof: { password: string } | { destination: string; code: string };
      if (viaCode) {
        const destination = email(fields.destination) ?? phone(fields.destination);
        const code = (fields.code ?? '').trim();
        if (!/^[0-9]{4,8}$/.test(code)) return { ...fail(page, 'otp-code'), field: 'code' };
        if (!destination) return fail(PAGE.close, 'failed');
        proof = { destination, code };
      } else {
        const password = fields.password ?? '';
        if (password.length < 1 || password.length > 200) {
          return { ...fail(page, 'current-password'), field: 'password' };
        }
        proof = { password };
      }
      try {
        const closed = await personalRequest(authRoutes.closeAccount, session, {
          body: { confirm: ACCOUNT_CLOSE_CONFIRMATION, ...proof },
        });
        // The API cleared the cookies; its `Set-Cookie` signs this browser out too.
        return { location: PAGE.closed, setCookies: closed.setCookies };
      } catch (error) {
        let problem = accountProblemOf(error, 'close');
        if (problem === 'session-ended') return ended(page);
        // Without codes, an account with no password cannot be closed online.
        if (problem === 'no-password' && !(await isLive('otp'))) problem = 'unavailable';
        const field =
          problem === 'current-password' || problem === 'no-password'
            ? 'password'
            : problem === 'otp-code' || problem === 'otp-attempts'
              ? 'code'
              : undefined;
        return { ...fail(page, problem), field };
      }
    }
    case 'close-code': {
      // BC-29: a code for closing, to the account's own phone, else its email (the page names it).
      // Asked from the code step ("Send me a new code"), a refusal comes back to that step, so
      // the code field stays; a code sent a moment ago (OTP_RESEND_TOO_SOON) still stands.
      const back =
        fields.step === CLOSE_CODE_STEP
          ? withQuery(PAGE.close, { step: CLOSE_CODE_STEP })
          : PAGE.close;
      const address = email(fields.destination);
      const mobile = address ? null : phone(fields.destination);
      if (!address && !mobile) return fail(back, 'failed');
      const sent = {
        location: withQuery(PAGE.close, { step: CLOSE_CODE_STEP, done: CLOSE_CODE_SENT }),
        setCookies: [],
      };
      try {
        await personalRequest(authRoutes.otpRequest, anonymousSession(session), {
          body: address
            ? { email: address, purpose: 'ACCOUNT_CLOSE' }
            : { phone: mobile, purpose: 'ACCOUNT_CLOSE' },
        });
        return sent;
      } catch (error) {
        if (errorCode(error) === 'OTP_RESEND_TOO_SOON') return sent;
        return fail(back, accountProblemOf(error, 'otp-request'));
      }
    }
    default:
      return fail(PAGE.profile, 'failed');
  }
}

/* ------------------------------------------------------------------ the handler */

function answer(request: Request, outcome: Outcome): NextResponse {
  const json = (request.headers.get('accept') ?? '').includes('application/json');
  const asked = new URL(outcome.location, 'http://storefront.invalid').searchParams;
  // The API's number in the problem's words: the address limit (`max`), or the seconds until a
  // new code may be asked for (`wait`, 13A, D82).
  const count = Number(asked.get(outcome.problem === 'otp-resend' ? 'wait' : 'max'));
  const response = json
    ? NextResponse.json(
        outcome.problem
          ? {
              ok: false,
              problem: outcome.problem,
              // The words travel with the answer, so the browser carries no table of them.
              message: problemText(outcome.problem, Number.isInteger(count) ? count : null),
              field: outcome.field ?? null,
              location: outcome.location,
            }
          : { ok: true, location: outcome.location, expiresIn: outcome.expiresIn ?? null },
        { headers: { 'cache-control': 'no-store' } },
      )
    : new NextResponse(null, {
        status: 303,
        headers: {
          location: outcome.field
            ? withQuery(outcome.location, { field: outcome.field })
            : outcome.location,
          'cache-control': 'no-store',
        },
      });
  for (const cookie of outcome.setCookies) response.headers.append('set-cookie', cookie);
  return response;
}

export async function handleAccountForm(
  request: Request,
  kind: 'auth' | 'account',
  action: string,
): Promise<NextResponse> {
  if (!isSameOrigin(request.headers)) {
    return new NextResponse('Forbidden', { status: 403, headers: { 'cache-control': 'no-store' } });
  }
  const known = kind === 'auth' ? AUTH_ACTIONS : ACCOUNT_ACTIONS;
  if (!(known as readonly string[]).includes(action)) {
    return new NextResponse('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  const fields = await readFields(request);
  if (!fields) {
    return answer(request, {
      location: withQuery(kind === 'auth' ? PAGE.login : PAGE.profile, { problem: 'invalid' }),
      setCookies: [],
      problem: 'invalid',
    });
  }
  const outcome =
    kind === 'auth' ? await authOutcome(action, fields) : await accountOutcome(action, fields);
  return answer(request, outcome);
}

/** The address form's field names, for a 303 that names the field to fix (`?field=`). */
export const ADDRESS_FIELD_NAMES: readonly string[] = ADDRESS_FIELDS;
