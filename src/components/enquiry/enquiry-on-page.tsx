'use client';

import dynamic from 'next/dynamic';

/**
 * The lead-form page's form (Prompt 07): it downloads with the page and fills a box that keeps its
 * height until then. Never rendered on the server: without its handler a form would submit the
 * shopper's details as a GET query, so without JavaScript the page offers the phone instead.
 * 12A C (D68): the box is the form's own height (719–738 px measured for the fixture's six fields
 * at 390–1920), so the footer no longer jumps when it arrives in view (CLS 0.067 at 1024).
 */
const EnquiryInline = dynamic(() => import('./enquiry-inline'), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="min-h-[46rem]" />,
});

export function EnquiryOnPage({ formKey }: { formKey: string }) {
  return (
    <div className="min-h-[46rem]" data-enquiry-form={formKey}>
      <EnquiryInline formKey={formKey} />
    </div>
  );
}
