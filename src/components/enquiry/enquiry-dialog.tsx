'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { enquiryCreateSchema, type EnquiryCreateInput } from '@shared/schemas/enquiry';
import type { EnquiryReceiptDto } from '@shared/types/enquiry';

import { Button, textLinkClasses } from '@/components/ui/button';
import { TextArea, TextField } from '@/components/ui/field';
import { Dialog } from '@/components/ui/overlay';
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

/** Forms that ask for a company, quantities and a budget (§5.17). */
const COMMERCIAL_FORMS = new Set(['bulk-order', 'contract-work', 'become-a-partner']);
const QUANTITY_FORMS = new Set(['bulk-order', 'contract-work']);

const RATE_LIMITED = "We've had a lot of enquiries in the last minute — please try again shortly.";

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
      quantity: given(values.quantity) === undefined ? undefined : Number(values.quantity),
      budgetPaise:
        given(values.budgetRupees) === undefined ? undefined : toPaise(Number(values.budgetRupees)),
      categorySlug: given(values.categorySlug),
      productSlug: given(values.productSlug),
      website: given(values.website),
    };
  })
  .pipe(enquiryCreateSchema);

const FIELD_MESSAGES: Partial<Record<Field, string>> = {
  name: 'Please tell us your name.',
  email: 'Please check this email address.',
  phone: 'Give an email address or a phone number so we can reply.',
  pincode: 'Enter a 6-digit pincode.',
};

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
 * B9 / §5.17: the one enquiry form. Fields are exactly the API's; the honeypot `website` is
 * invisible to people; success shows a confirmation with the shop's phone and hours (never the
 * receipt's id); a 422 maps to fields; a 429 is explained.
 * Loaded lazily with its dialog (react-hook-form and zod never reach the initial bundle).
 */
export default function EnquiryDialog({
  formKey,
  title,
  context,
  open,
  onOpenChange,
}: {
  formKey: string;
  title: string;
  context?: EnquiryContext;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [receipt, setReceipt] = useState<EnquiryReceiptDto | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, EnquiryCreateInput>({
    resolver: zodResolver(formSchema),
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
      const described = describeError(error);
      if (described.kind === 'validation') {
        for (const [field, fieldMessage] of Object.entries(described.fields)) {
          if (isField(field)) setError(field, { message: fieldMessage });
        }
      }
      setProblem(
        described.kind === 'rate-limited'
          ? RATE_LIMITED
          : `${described.title}. ${described.message}${described.reference ? ` Reference: ${described.reference}` : ''}`,
      );
    }
  });

  const message = (field: Field) =>
    errors[field]
      ? (FIELD_MESSAGES[field] ?? errors[field]?.message ?? 'Please check this.')
      : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} closeLabel="Close">
      {receipt ? (
        <EnquirySent />
      ) : (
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
            label="Phone"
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
            optionalLabel="(optional if you gave a phone)"
            error={message('email')}
            {...register('email')}
          />
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Pincode"
              inputMode="numeric"
              autoComplete="postal-code"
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
          {COMMERCIAL_FORMS.has(formKey) ? (
            <TextField
              label="Company"
              autoComplete="organization"
              optionalLabel="(optional)"
              error={message('companyName')}
              {...register('companyName')}
            />
          ) : null}
          {QUANTITY_FORMS.has(formKey) ? (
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
          ) : null}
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
      )}
    </Dialog>
  );
}
