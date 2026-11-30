'use client';

import dynamic from 'next/dynamic';
import { useState, type ReactNode } from 'react';

import { enquiryPath } from '@/lib/urls';

const EnquiryDialog = dynamic(() => import('./enquiry-dialog'), { ssr: false });

/**
 * A call to enquire that works without JavaScript (Prompt 07): a link to the lead-form page
 * (`/enquiry/{formKey}`); once hydrated, a plain click opens the same form in the dialog instead,
 * so the shopper stays on the page. Modified clicks still open the page in a new tab.
 */
export function EnquiryLink({
  formKey,
  title,
  className,
  children,
}: {
  formKey: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  return (
    <>
      <a
        href={enquiryPath(formKey)}
        className={className}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          setRequested(true);
          setOpen(true);
        }}
      >
        {children}
      </a>
      {requested ? (
        <EnquiryDialog formKey={formKey} title={title} open={open} onOpenChange={setOpen} />
      ) : null}
    </>
  );
}
