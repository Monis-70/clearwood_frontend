'use client';

import { EnquiryFormBody, useEnquiryForm } from './enquiry-form';

/** The enquiry form on its own page (Prompt 07, `/enquiry/{formKey}`); a lazy chunk. */
export default function EnquiryInline({ formKey }: { formKey: string }) {
  const form = useEnquiryForm(formKey);
  return <EnquiryFormBody form={form} />;
}
