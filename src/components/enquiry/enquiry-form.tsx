'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useForm, type FieldError } from 'react-hook-form';
import { z } from 'zod';

import { enquiryCreateSchema, type EnquiryCreateInput } from '@shared/schemas/enquiry';
import type { EnquiryReceiptDto } from '@shared/types/enquiry';

import { Button, textLinkClasses } from '@/components/ui/button';
import { TextArea, TextField } from '@/components/ui/field';
import { browserRequest } from '@/lib/api/browser';
import { contentRoutes } from '@/lib/api/endpoints';
import { describeError } from '@/lib/api/errors';
import { toPaise } from '@shared/money';

import { useEnquiryContact } from './enquiry-contact';

export interface EnquiryContext {
  categorySlug?: string;
  productSlug?: string;
  /** Pre-fills the message (the PDP's "Customise this": product, variant and link). */
  message?: string;
}

const FIELDS = [
  'formKey',
  'name',
  'email',
  'phone',
  'pincode',
  'city',
  'companyName',
  'message',
  'quantity',
  'budgetRupees',
  'categorySlug',
  'productSlug',
  'website',
] as const;
type Field = (typeof FIELDS)[number];
type FormValues = Record<Field, string>;
const isField = (value: string): value is Field => (FIELDS as readonly string[]).includes(value);

/** Form inputs are strings; blanks become "not given", then the vendored schema decides. */
const text = z.string();
/** A typed amount: "50,000" reads as 50000; anything else that is not a number stays NaN. */
const numberOf = (value: string) => Number(value.trim().replace(/,/g, ''));
/** Rupees to paise (D5); a non-number stays NaN for the schema to reject (toPaise would throw). */
const paiseOf = (value: string) => {
  const rupees = numberOf(value);
  return Number.isFinite(rupees) ? toPaise(rupees) : Number.NaN;
};
const formSchema = z
  .object({
    formKey: text,
    name: text,
    email: text,
    phone: text,
    pincode: text,
    city: text,
    companyName: text,
    message: text,
    quantity: text,
    budgetRupees: text,
    categorySlug: text,
    productSlug: text,
    website: text,
  })
  .transform((values) => {
    const given = (value: string) => (value.trim() === '' ? undefined : value);
    return {
      formKey: values.formKey,
      name: values.name,
      email: given(values.email),
      phone: given(values.phone),
      pincode: given(values.pincode),
      city: given(values.city),
      companyName: given(values.companyName),
      message: given(values.message),
      quantity: given(values.quantity) === undefined ? undefined : numberOf(values.quantity),
      budgetPaise:
        given(values.budgetRupees) === undefined ? undefined : paiseOf(values.budgetRupees),
      categorySlug: given(values.categorySlug),
      productSlug: given(values.productSlug),
      website: given(values.website),
    };
  })
  .pipe(enquiryCreateSchema);

const checkForm = zodResolver(formSchema);

/**
 * The API's schema checks the budget in paise, so that error comes back as `budgetPaise`: it
 * belongs to the rupees field the shopper typed in (and clears when that field is fixed).
 */
const resolver: typeof checkForm = async (values, context, options) => {
  const result = await checkForm(values, context, options);
  const { budgetPaise, ...errors } = result.errors as Record<string, FieldError | undefined>;
  return budgetPaise ? { values: {}, errors: { ...errors, budgetRupees: budgetPaise } } : result;
};

const FIELD_MESSAGES: Partial<Record<Field, string>> = {
  name: 'Please tell us your name.',
  email: 'Please check this email.',
  phone: 'Give an email or a mobile number so we can reply.',
  pincode: 'Enter a 6-digit pincode.',
  quantity: 'Enter a whole number of pieces, like 12.',
  budgetRupees: 'Enter an amount in rupees, like 50000.',
};

/** Backend `87d80ed`: the form refused as a whole (`details.field` formKey), in its words. */
const FORM_GONE = 'This enquiry form isn’t available right now. Call or WhatsApp us instead.';

/**
 * What a shopper sees once the enquiry is in: a plain confirmation, then the shop's phone and
 * hours from the settings when they exist. The receipt's `reference` is a database id, so it is
 * never shown (it means nothing to a shopper and nothing they could quote).
 */
function EnquirySent() {
  const { phone, phoneHref, hours } = useEnquiryContact();
  const heading = useRef<HTMLParagraphElement>(null);
  // The form (and its focused button) is gone: move focus to the confirmation.
  useEffect(() => heading.current?.focus(), []);
  return (
    <div role="status" className="flex flex-col gap-4">
      <p ref={heading} tabIndex={-1} className="text-body-lg text-ink outline-none">
        Thank you — our workshop will contact you soon.
      </p>
      {phone || hours ? (
        <div className="flex flex-col gap-2 text-body text-ink-soft">
          <p>Need us sooner?</p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
            {phone ? (
              <>
                <dt className="text-ink">Phone</dt>
                <dd>
                  {phoneHref ? (
                    <a href={phoneHref} className={`${textLinkClasses} tabular`}>
                      {phone}
                    </a>
                  ) : (
                    <span className="tabular">{phone}</span>
                  )}
                </dd>
              </>
            ) : null}
            {hours ? (
              <>
                <dt className="text-ink">Hours</dt>
                <dd>{hours}</dd>
              </>
            ) : null}
          </dl>
        </div>
      ) : null}
    </div>
  );
}

/**
 * The enquiry form's state, held by whoever shows the form (the dialog keeps it while closed, so
 * an accidental close loses nothing; the lead-form page holds its own).
 */
export function useEnquiryForm(formKey: string, context?: EnquiryContext) {
  const [receipt, setReceipt] = useState<EnquiryReceiptDto | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, EnquiryCreateInput>({
    resolver,
    // 12A C (D68): a field is checked when the shopper leaves it, never while they type.
    mode: 'onBlur',
    reValidateMode: 'onBlur',
    defaultValues: {
      formKey,
      name: '',
      email: '',
      phone: '',
      pincode: '',
      city: '',
      companyName: '',
      message: context?.message ?? '',
      quantity: '',
      budgetRupees: '',
      categorySlug: context?.categorySlug ?? '',
      productSlug: context?.productSlug ?? '',
      website: '',
    },
  });

  const submit = handleSubmit(async (payload) => {
    setProblem(null);
    try {
      const { data } = await browserRequest<EnquiryReceiptDto>(contentRoutes.enquiry, {
        body: payload,
      });
      setReceipt(data);
    } catch (error) {
      // Backend `87d80ed`: the form itself was refused (switched off while it was open): nothing
      // in a field to fix, so the ways to reach us instead.
      if (
        (error as { details?: { field?: unknown } | null } | null)?.details?.field === 'formKey'
      ) {
        setProblem(FORM_GONE);
        return;
      }
      const described = describeError(error);
      if (described.kind === 'validation') {
        for (const [field, fieldMessage] of Object.entries(described.fields)) {
          if (isField(field)) setError(field, { message: fieldMessage });
        }
      }
      setProblem(
        `${described.title}. ${described.message}${
          described.reference && described.kind !== 'rate-limited'
            ? ` Reference: ${described.reference}`
            : ''
        }`,
      );
    }
  });

  const message = (field: Field) =>
    errors[field]
      ? (FIELD_MESSAGES[field] ?? errors[field]?.message ?? 'Please check this.')
      : undefined;

  return { formKey, receipt, problem, register, submit, message, isSubmitting };
}

/**
 * B9 / §5.17: the one enquiry form. Fields are exactly the API's; the honeypot `website` is
 * invisible to people; success shows a confirmation with the shop's phone and hours (never the
 * receipt's id); a 422 maps to fields; a 429 is explained. Company, quantity and budget sit in a
 * "Buying for a business?" disclosure on every form: no form key decides it (fix-up 0.4, RULES
 * §3.1: the admin names forms, and no API says which fields a form wants).
 * Loaded lazily (react-hook-form and zod never reach a page's initial bundle).
 */
export function EnquiryFormBody({ form }: { form: ReturnType<typeof useEnquiryForm> }) {
  const { receipt, problem, register, submit, message, isSubmitting } = form;
  const business = useRef<HTMLDetailsElement>(null);
  const businessError = Boolean(
    message('companyName') ?? message('quantity') ?? message('budgetRupees'),
  );
  // An error opens the business fields and only the shopper closes them: a controlled `open`
  // would fold them away mid-typing the moment the error is fixed.
  useEffect(() => {
    if (businessError && business.current) business.current.open = true;
  }, [businessError]);
  if (receipt) return <EnquirySent />;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {problem ? (
        <p role="alert" className="rounded-sm bg-danger/10 px-4 py-3 text-small text-danger">
          {problem}
        </p>
      ) : null}
      <input type="hidden" {...register('formKey')} />
      <input type="hidden" {...register('categorySlug')} />
      <input type="hidden" {...register('productSlug')} />
      <TextField
        label="Name"
        autoComplete="name"
        enterKeyHint="next"
        error={message('name')}
        {...register('name')}
      />
      <TextField
        label="Mobile number"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        enterKeyHint="next"
        hint="Or leave your email below"
        error={message('phone')}
        {...register('phone')}
      />
      <TextField
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        enterKeyHint="next"
        optionalLabel="(optional if you gave a mobile number)"
        error={message('email')}
        {...register('email')}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextField
          label="Pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          enterKeyHint="next"
          optionalLabel="(optional)"
          error={message('pincode')}
          {...register('pincode')}
        />
        <TextField
          label="City"
          autoComplete="address-level2"
          optionalLabel="(optional)"
          error={message('city')}
          {...register('city')}
        />
      </div>
      <details ref={business} className="group/business rounded-sm border border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 text-small font-medium text-ink [&::-webkit-details-marker]:hidden">
          Buying for a business?
          <span
            aria-hidden="true"
            className="text-ink-soft transition-transform duration-(--d-2) group-open/business:rotate-180 motion-reduce:transition-none"
          >
            ▾
          </span>
        </summary>
        <div className="flex flex-col gap-4 px-4 pt-1 pb-4">
          <TextField
            label="Company"
            autoComplete="organization"
            optionalLabel="(optional)"
            error={message('companyName')}
            {...register('companyName')}
          />
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Quantity"
              inputMode="numeric"
              optionalLabel="(optional)"
              error={message('quantity')}
              {...register('quantity')}
            />
            <TextField
              label="Budget (₹)"
              inputMode="numeric"
              optionalLabel="(optional)"
              error={message('budgetRupees')}
              {...register('budgetRupees')}
            />
          </div>
        </div>
      </details>
      <TextArea
        label="Message"
        optionalLabel="(optional)"
        error={message('message')}
        {...register('message')}
      />
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Website
          <input tabIndex={-1} autoComplete="off" {...register('website')} />
        </label>
      </div>
      <Button type="submit" loading={isSubmitting} className="mt-2 w-full">
        Send enquiry
      </Button>
      <p className="text-caption text-ink-soft">
        We use these details only to reply to you. See our{' '}
        <Link href="/privacy-policy" prefetch={false} className={textLinkClasses}>
          privacy policy
        </Link>
        .
      </p>
    </form>
  );
}
