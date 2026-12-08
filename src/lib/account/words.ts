import type { CancelBlockedReason } from '@shared/enums';
import type { CartMergeReportDto } from '@shared/types/cart';
import type { OrderDto } from '@shared/types/order';

import {
  isStoreUnreachable,
  lengthIssueOf,
  STORE_UNREACHABLE,
  textLimitWords,
} from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';
import { plural } from '@/lib/format/number';

/**
 * Prompt 10: every result of a sign-in or account action, in our words, by a closed set of codes
 * (a URL can only ever pick one of these, never carry text). Never the API's message: it may say
 * whether an account exists or carry numbers we do not show (lead decision 6, D35).
 */
export const ACCOUNT_DONE = {
  registered: 'Welcome to ClearWood. Your account is ready.',
  'signed-in': 'Welcome back. You’re signed in.',
  profile: 'Your details are saved.',
  password: 'Your password is changed. You’re now signed out on your other devices.',
  // BC-43 (backend `66d7056`, 13B): an account a code made sets its first password.
  'password-set': 'Your password is set. You’re now signed out on your other devices.',
  'address-added': 'Address added.',
  'address-saved': 'Address saved.',
  'address-removed': 'Address removed.',
  'address-default': 'Your default address is updated.',
  'reset-sent':
    'If an account uses that email, we’ve sent it a link to choose a new password. The link works for a limited time.',
  reset: 'Your password is reset. Please sign in with the new one.',
  'otp-sent': 'We’ve sent you a code. Enter it below to sign in.',
  // A-001: the code step of a new email or mobile number (12B-1).
  'contact-code-sent': 'We’ve sent you a new code. Enter it below.',
  // BC-9 (backend `3fab82c`): the shopper's own cancel.
  cancelled: 'Your order is cancelled.',
  // BC-27 (backend `ffd202b`): where the customer is signed in.
  'session-ended': 'That device is signed out.',
  'others-signed-out': 'You’re signed out on your other devices.',
} as const;
export type AccountDone = keyof typeof ACCOUNT_DONE;

export const ACCOUNT_PROBLEM = {
  credentials: 'That email and password don’t match. Please try again.',
  locked:
    'Too many tries. For your safety, signing in to this account is paused for a few minutes. Please try again later.',
  disabled: 'This account can’t be used to sign in. Please contact us and we’ll help.',
  'rate-limited': 'That was a lot of tries in a minute. Please wait a moment and try again.',
  exists:
    'We couldn’t create an account with those details. If you already have one, please sign in instead.',
  'contact-taken': 'We couldn’t save that email or mobile number. Please check it, or use another.',
  'password-weak':
    'Please choose a stronger password: at least 10 characters, not a common password, and not your email or mobile number.',
  // A-001 (backend `dcd74fa`): the register form always sends a password; said if it ever doesn't.
  'password-required': 'Please choose a password to create your account.',
  // A-001: a new email or mobile number needs a code sent to it (12B-1).
  'contact-verify':
    'To change your email or mobile number, we need to confirm it’s yours with a code sent to the new one.',
  'contact-change-off':
    'Changing your email or mobile number isn’t available online right now. Please contact us and we’ll help.',
  'current-password': 'Your current password isn’t right. Please try again.',
  // BC-43 (13B): "Set a password" sent after another tab had set one.
  'password-exists':
    'Your account has a password now. To change it, please enter the current one too.',
  invalid: 'Please check the details below and try again.',
  // A-195 (backend `d4b5daa`): with the API's own limit in the address (`max`), `problemText`
  // says it ("This is too long: at most 191 characters.").
  'too-long': 'This is too long.',
  'too-short': 'This is too short.',
  'reset-token': 'This link has expired or was already used. Please ask for a new one.',
  'otp-code': 'That code isn’t right or has expired. Please try again, or ask for a new code.',
  // A-002 (backend `dcd74fa`): the API gives no words for these two (12B-1, D70).
  'otp-attempts': 'Too many wrong codes. Please ask for a new code.',
  'otp-requests':
    'You’ve asked for several codes already. Please wait a few minutes and try again.',
  // 13A (D82): a new code asked within the API's resend wait (429 OTP_RESEND_TOO_SOON).
  'otp-resend': 'Please wait a few seconds before asking for another code.',
  'address-limit': 'You have the most addresses an account can keep. Remove one to add another.',
  'address-conflict': 'This address changed in another tab. Here it is as it is now.',
  // A-016 (backend `dcd74fa`): a cancel crossed a payment that had just come through.
  'payment-arrived':
    'Your payment has just come through, so the order is confirmed. You can still cancel it.',
  // 13B (backend handoff §4, lead decision L4): a cancel that crossed any other change.
  'order-changed': 'This order just changed. Reload it and try again.',
  // BC-9: the cancel page's typed confirmation (ours: the API asks for none).
  'cancel-confirm': 'Please type CANCEL to confirm.',
  // BC-29 (backend `657f09d`): closing the account; the API checks the same words.
  'close-confirm': 'Please type CLOSE MY ACCOUNT to confirm.',
  // BC-29: a password sent for an account that has none (ours; only while codes are live).
  'no-password': 'This account has no password. Please use “Send me a code” below.',
  invoice: 'We couldn’t open your invoice just now. Please try again in a moment.',
  'not-found': 'We couldn’t find that. It may have been removed.',
  'session-ended': 'Your session has ended. Please sign in again.',
  'signed-out-safety': 'For your safety we signed you out on this device. Please sign in again.',
  unavailable: 'This isn’t available online right now. Please contact us and we’ll help.',
  // Backend `774208c`: the API's database briefly out of reach (503 SERVICE_UNAVAILABLE).
  'store-unreachable': STORE_UNREACHABLE,
  failed: 'We couldn’t do that just now. Please try again.',
} as const;
export type AccountProblem = keyof typeof ACCOUNT_PROBLEM;

export const isAccountDone = (value: unknown): value is AccountDone =>
  typeof value === 'string' && Object.hasOwn(ACCOUNT_DONE, value);
export const isAccountProblem = (value: unknown): value is AccountProblem =>
  typeof value === 'string' && Object.hasOwn(ACCOUNT_PROBLEM, value);

/** The API's password rule (backend `password.service.ts:117-152`), said before submitting. */
export const PASSWORD_RULE =
  'At least 10 characters. Not a common password, and not your email or mobile number.';

/**
 * A problem in words, with the API's own number where it gave one: the address limit, or how
 * long until a new code may be asked for (`otp-resend`, 13A, D82).
 */
export function problemText(problem: AccountProblem, count?: number | null): string {
  if (problem === 'address-limit' && count) {
    return `You can keep up to ${plural(count, { one: 'address', other: 'addresses' })}. Remove one to add another.`;
  }
  if (problem === 'otp-resend' && count) {
    return `Please wait ${plural(count, { one: 'second', other: 'seconds' })} before asking for another code.`;
  }
  if ((problem === 'too-long' || problem === 'too-short') && count) {
    return (
      textLimitWords(problem === 'too-long' ? 'too_big' : 'too_small', count) ??
      ACCOUNT_PROBLEM[problem]
    );
  }
  return ACCOUNT_PROBLEM[problem];
}

/** The API's seconds until a new code (`details.resendAfterSeconds`), when they are believable. */
export function resendWait(error: unknown): number | null {
  const details = (error as { details?: unknown } | null)?.details;
  const seconds = (details as { resendAfterSeconds?: unknown } | null)?.resendAfterSeconds;
  return typeof seconds === 'number' && Number.isInteger(seconds) && seconds > 0 && seconds <= 3600
    ? seconds
    : null;
}

/** The API's failure as one of our problem codes (decision 6: never more than the API says). */
export function accountProblemOf(error: unknown, action?: string): AccountProblem {
  const { status, code, details } = (error ?? {}) as {
    status?: number;
    code?: string;
    details?: unknown;
  };
  if (code === 'CAPABILITY_OFF') return 'unavailable';
  if (isStoreUnreachable(error)) return 'store-unreachable';
  // A-002: a code is burnt after its last wrong guess, and codes are rationed per hour; a wrong
  // one is 400 OTP_INVALID wherever a code is checked (sign-in, a new email or phone).
  if (code === 'OTP_ATTEMPTS_EXCEEDED') return 'otp-attempts';
  if (code === 'OTP_RATE_LIMITED') return 'otp-requests';
  if (code === 'OTP_RESEND_TOO_SOON') return 'otp-resend';
  if (code === 'OTP_INVALID') return 'otp-code';
  // A-001: a register without a password; a new email or phone number without its code.
  if (code === 'PASSWORD_REQUIRED') return 'password-required';
  if (code === 'CONTACT_VERIFICATION_REQUIRED') return 'contact-verify';
  if (status === 429 || code === 'RATE_LIMITED' || code === 'RATE_LIMITED_PROXY') {
    return 'rate-limited';
  }
  if (code === 'ACCOUNT_DISABLED') return 'disabled';
  if (code === 'ACCOUNT_LOCKED') return 'locked';
  if (code === 'INVALID_CREDENTIALS') {
    if (action === 'password' || action === 'close') return 'current-password';
    return action === 'otp-verify' ? 'otp-code' : 'credentials';
  }
  if (code === 'ADDRESS_LIMIT_REACHED') return 'address-limit';
  // A-016: the order was paid a moment before the cancel; it is confirmed, and the cancel page
  // (BC-9, Prompt 12B) reloads it with these words.
  if (code === 'ORDER_CHANGED' && action === 'cancel') return 'payment-arrived';
  if (code === 'STALE_RESOURCE' || (status === 409 && action?.startsWith('address'))) {
    return 'address-conflict';
  }
  if (status === 409) {
    return action === 'profile' || action === 'contact' ? 'contact-taken' : 'exists';
  }
  if (code === 'TOKEN_REUSE') return 'signed-out-safety';
  if (
    status === 401 &&
    (code === 'TOKEN_EXPIRED' || code === 'TOKEN_INVALID' || code === 'NOT_AUTHENTICATED')
  ) {
    return action === 'reset' ? 'reset-token' : 'session-ended';
  }
  if (status === 404) return action === 'close' ? 'unavailable' : 'not-found';
  if (status === 400 || status === 422) {
    // A-195: a text too long or too short, said with the API's own limit beside its field.
    const length = lengthIssueOf(details);
    if (length) return length.code === 'too_big' ? 'too-long' : 'too-short';
    const field = (details as { field?: unknown } | null)?.field;
    // BC-29: a password for an account that has none; a code for somebody else's contact.
    if (action === 'close') return field === 'password' ? 'no-password' : 'invalid';
    if (field === 'password' || field === 'newPassword') return 'password-weak';
    if (action === 'reset') return 'reset-token';
    if (action === 'otp-verify') return 'otp-code';
    return 'invalid';
  }
  return 'failed';
}

/* -------------------------------------------------------------- the merge notice (decision 7) */

export const MERGE_WORDS = {
  added: 'We added the pieces from your earlier visit to your cart.',
  lowered: 'Some quantities were lowered to what we can send.',
  skipped: 'Some pieces from your earlier visit are no longer available, so we left them out.',
  'coupon-kept': 'Your coupon is applied.',
  'coupon-dropped': 'The coupon from your earlier visit doesn’t apply now, so we took it off.',
  saved: 'The pieces you saved are in your wishlist.',
} as const;
export type MergeCode = keyof typeof MERGE_WORDS;
const MERGE_ORDER = Object.keys(MERGE_WORDS) as MergeCode[];

/** What the merge report says, as codes only: never a number of pieces or a stock count. */
export function mergeCodes(report: Partial<CartMergeReportDto> | null | undefined): MergeCode[] {
  if (!report?.merged) return [];
  const codes = new Set<MergeCode>();
  if ((report.added ?? 0) + (report.incremented ?? 0) > 0) codes.add('added');
  if ((report.clamped?.length ?? 0) > 0) codes.add('lowered');
  if ((report.skipped?.length ?? 0) > 0) codes.add('skipped');
  if (report.couponOutcome === 'TOOK_GUEST' || report.couponOutcome === 'KEPT_CUSTOMER') {
    codes.add('coupon-kept');
  }
  if (report.couponOutcome === 'DROPPED') codes.add('coupon-dropped');
  if ((report.wishlistItemsMoved ?? 0) > 0) codes.add('saved');
  return MERGE_ORDER.filter((code) => codes.has(code));
}

/** `?welcome=added.saved` → the known codes, in our order; anything else is dropped. */
export function parseMergeCodes(value: unknown): MergeCode[] | null {
  if (typeof value !== 'string' || value.length > 120) return null;
  if (value === '1') return [];
  const asked = new Set(value.split('.'));
  return MERGE_ORDER.filter((code) => asked.has(code));
}

/**
 * A-001 (backend `dcd74fa`): a one-time code that was the first proof of anything on its account
 * claims it (`claimed: true`): every other session is signed out, and the password and any
 * unproven contact detail are removed. Said instead of "Welcome back".
 */
export const CLAIMED_WORDS =
  'You’re signed in. For your safety we signed you out everywhere else and removed the old password. You can choose a new one in Security.';

export function welcomeWords(codes: readonly MergeCode[], isNew = false, claimed = false): string {
  return [
    isNew ? ACCOUNT_DONE.registered : claimed ? CLAIMED_WORDS : ACCOUNT_DONE['signed-in'],
    ...codes.map((code) => MERGE_WORDS[code]),
  ].join(' ');
}

/* -------------------------------------------------------------- orders */

export const ORDER_STATUS_WORDS: Record<string, string> = {
  DRAFT: 'Not placed yet',
  PENDING_PAYMENT: 'Waiting for payment',
  PAYMENT_FAILED: 'Payment didn’t go through',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Being prepared',
  READY_TO_SHIP: 'Ready to ship',
  SHIPPED: 'Shipped',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURN_REQUESTED: 'Return requested',
  RETURNED: 'Returned',
  REFUNDED: 'Refunded',
  PARTIALLY_REFUNDED: 'Partly refunded',
  EXPIRED: 'Expired',
};

export const orderStatusWords = (status: string): string =>
  ORDER_STATUS_WORDS[status] ?? 'In progress';

/** BC-9: what the shopper types to cancel an order (any case, spaces trimmed). */
export const CANCEL_CONFIRMATION = 'CANCEL';
/** BC-9: the note a cancel may carry (`orderCancelSchema`: at most 500 characters). */
export const CANCEL_NOTE_MAX = 500;
/**
 * BC-9: the cancel page's address after the API refused (409 ORDER_NOT_CANCELLABLE): not one of
 * our problem codes, because its words depend on the reason the page reads from the order again.
 */
export const NOT_CANCELLABLE = 'not-cancellable';

/**
 * BC-27: the Security page holds several forms; a 303 that names this one (`?form=sessions`)
 * says its problem in the page's notice, not in the password form.
 */
export const SESSIONS_FORM = 'sessions';

/** BC-29 (backend `657f09d`): closing the account, in the handoff's words (and two of ours). */
export const CLOSE_WORDS = {
  explain:
    'Closing your account signs you out everywhere and erases your name, email, mobile number, password, addresses, wishlist and cart. Your past orders and their invoices are kept, as Indian tax law requires. This can’t be undone.',
  /** "Your account is closed." is the page's heading; this follows it. */
  thanks: 'Thank you for shopping with ClearWood.',
  /** Ours (the lead's 12B): what was removed and what was kept, said once it is done. */
  erased:
    'We’ve erased your name, email, mobile number, password, addresses, wishlist and cart. Your past orders and their invoices are kept, as Indian tax law requires.',
} as const;

/** BC-29: the code step of the close page (`?step=code`), and its notice (`?done=close-code`). */
export const CLOSE_CODE_STEP = 'code';
export const CLOSE_CODE_SENT = 'close-code';

/**
 * BC-43 (backend `66d7056`, 13B, lead decision L5): an account a code made has no password
 * (`hasPassword` false). Its close page asks for a code sent to its own number or email, and
 * says how to reach us while codes are off; its security page sets a first password (the form's
 * `mode`).
 */
export const closeByCodeWords = (destination: string) =>
  `Your account has no password, so we’ll confirm it’s you with a code sent to ${destination}.`;
export const CLOSE_WITHOUT_CODES =
  'Closing an account without a password isn’t available online right now. Please contact us and we’ll help.';
export const SET_PASSWORD = 'set';

/** BC-29: the code step's notice, naming where the code went (the account's own contact). */
export const closeCodeSent = (destination: string) =>
  `We’ve sent a code to ${destination}. Enter it below to close your account.`;

/**
 * BC-9 (backend `3fab82c`): why an order cannot be cancelled online, by `cancelBlockedReason`,
 * in the handoff's words. NOT_PLACED never reaches a shopper (drafts are not listed); it has
 * words only so every reason has some.
 */
export const CANCEL_BLOCKED_WORDS: Record<CancelBlockedReason, string> = {
  NOT_PLACED: 'This order was never placed, so there is nothing to cancel.',
  PAYMENT_FAILED: 'This order is waiting for payment and will close by itself if none arrives.',
  DISPATCHED:
    'This order is already with our courier, or about to be, so it can’t be cancelled online. Please contact us and we’ll help.',
  DELIVERED:
    'This order has been delivered. If something isn’t right, please contact us about a return.',
  REFUNDED: 'This order has been refunded.',
  CANCELLED: 'This order is already cancelled.',
  EXPIRED: 'This order expired before it was paid.',
  // Backend `d62f98f` (A-037), lead decision L4: past the cancellation window. Ours, with no
  // number: the window's length is a setting the API does not publish.
  WINDOW_CLOSED:
    'The time to cancel this order online has passed. Please contact us and we’ll help.',
};

/**
 * The reasons the order page says beside its status: the ones that add to it (what to do, or why
 * it will close). CANCELLED, REFUNDED and EXPIRED repeat the status line, so only the cancel page
 * says them (where a refused cancel lands).
 */
const SAID_ON_THE_ORDER: ReadonlySet<CancelBlockedReason> = new Set([
  'DISPATCHED',
  'DELIVERED',
  'PAYMENT_FAILED',
  'WINDOW_CLOSED',
]);

/**
 * Backend `d62f98f` (A-037): until when the API lets the shopper cancel (`cancellableUntil`), in
 * IST, beside "Cancel order"; nothing while the API sets no end (an order still waiting for its
 * payment is not bound by the window).
 */
export function cancelUntilWords(
  order: Pick<OrderDto, 'cancellable' | 'cancellableUntil'>,
): string | null {
  const until = order.cancellable ? order.cancellableUntil : null;
  if (!until || Number.isNaN(Date.parse(until))) return null;
  return `You can cancel until ${formatDateTime(until)}`;
}

/** The words for a reason, on the order page (`order`) or on the cancel page. */
export function cancelBlockedWords(
  reason: CancelBlockedReason | null,
  where: 'order' | 'cancel' = 'cancel',
): string | null {
  if (!reason) return null;
  if (where === 'order' && !SAID_ON_THE_ORDER.has(reason)) return null;
  return CANCEL_BLOCKED_WORDS[reason] ?? null;
}

/**
 * BC-9 and A-016 (13A, D79): the cancel page's notice after the API answered, read against the
 * order as it is now. The API answers 409 ORDER_CHANGED whenever its status write loses a race
 * (backend `orderStateMachine.ts`), a dispatch as much as a payment, so the handler's
 * `payment-arrived` is a "something changed". A payment that came through is said only when the
 * order is paid and can still be cancelled; a change that ended the cancel says why, like the
 * API's refusal (`refused`, 409 ORDER_NOT_CANCELLABLE); any other change in the handoff's words
 * (13B, lead decision L4).
 */
export function cancelNotice(
  order: Pick<OrderDto, 'cancellable' | 'cancelBlockedReason' | 'paymentStatus'>,
  problem: AccountProblem | null,
  refused: boolean,
): { text: string | null; refused: boolean; changed: boolean } {
  const changed = problem === 'payment-arrived';
  const blocked = order.cancellable
    ? null
    : (cancelBlockedWords(order.cancelBlockedReason) ?? CANCEL_BLOCKED_WORDS.DISPATCHED);
  if ((refused || changed) && blocked) return { text: blocked, refused: true, changed };
  if (!changed) return { text: null, refused: false, changed };
  const paid = order.paymentStatus === 'CAPTURED';
  return {
    text: ACCOUNT_PROBLEM[paid ? 'payment-arrived' : 'order-changed'],
    refused: false,
    changed,
  };
}

/** Prompt 11 decision 8: a shipment's status (`SHIPMENT_STATUSES`) as the shopper reads it. */
export const SHIPMENT_STATUS_WORDS: Record<string, string> = {
  DRAFT: 'Being prepared',
  READY: 'Ready to ship',
  AWB_ASSIGNED: 'Ready to ship',
  PICKUP_SCHEDULED: 'Pickup scheduled',
  PICKED_UP: 'Picked up by the courier',
  IN_TRANSIT: 'On its way',
  OUT_FOR_DELIVERY: 'Out for delivery',
  DELIVERED: 'Delivered',
  UNDELIVERED: 'Delivery attempted',
  RTO_INITIATED: 'Returning to us',
  RTO_DELIVERED: 'Returned to us',
  CANCELLATION_REQUESTED: 'Being cancelled',
  CANCELLED: 'Cancelled',
  LOST: 'Delayed: we’re looking into it',
};

export const shipmentStatusWords = (status: string): string =>
  SHIPMENT_STATUS_WORDS[status] ?? 'In progress';
