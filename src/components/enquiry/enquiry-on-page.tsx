'use client';

import dynamic from 'next/dynamic';

/**
 * The lead-form page's form (Prompt 07): it downloads with the page and fills a box that keeps its
 * height until then. Never rendered on the server: without its handler a form would submit the
 * shopper's details as a GET query, so without JavaScript the page offers the phone instead.
 */
const EnquiryInline = dynamic(() => import('./enquiry-inline'), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="min-h-[38rem]" />,
});

export function EnquiryOnPage({ formKey }: { formKey: string }) {
  return (
    <div className="min-h-[38rem]" data-enquiry-form={formKey}>
      <EnquiryInline formKey={formKey} />
    </div>
  );
}
