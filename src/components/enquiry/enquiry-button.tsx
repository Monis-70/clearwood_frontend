'use client';

import dynamic from 'next/dynamic';
import { useState, type ReactNode } from 'react';

import type { EnquiryContext } from './enquiry-dialog';

/** The dialog (Radix + react-hook-form + zod) downloads only when someone asks to enquire. */
const EnquiryDialog = dynamic(() => import('./enquiry-dialog'), { ssr: false });

/**
 * Opens the enquiry form for a form key that comes from the admin (a LEAD_FORM navigation
 * item, a SERVICE category, a CTA block). Renders as whatever the caller styles it as.
 */
export function EnquiryButton({
  formKey,
  title,
  context,
  className,
  children,
}: {
  formKey: string;
  title: string;
  context?: EnquiryContext;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        onClick={() => {
          setRequested(true);
          setOpen(true);
        }}
      >
        {children}
      </button>
      {requested ? (
        <EnquiryDialog
          formKey={formKey}
          title={title}
          context={context}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </>
  );
}
