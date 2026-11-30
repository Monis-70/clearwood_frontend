'use client';

import { Dialog } from '@/components/ui/overlay';

import { EnquiryFormBody, useEnquiryForm, type EnquiryContext } from './enquiry-form';

export type { EnquiryContext };

/**
 * The enquiry form in a dialog (B9 / §5.17), loaded lazily with its callers' first click. The form
 * state lives here, outside the dialog's content, so closing the dialog by accident loses nothing.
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
  const form = useEnquiryForm(formKey, context);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} closeLabel="Close">
      <EnquiryFormBody form={form} />
    </Dialog>
  );
}
