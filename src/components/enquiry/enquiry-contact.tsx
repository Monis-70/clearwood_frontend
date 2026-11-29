'use client';

import { createContext, useContext, type ReactNode } from 'react';

/** The shop's phone and opening hours (settings), for the enquiry dialog's confirmation. */
export interface EnquiryContact {
  phone: string | null;
  phoneHref: string | null;
  hours: string | null;
}

const NONE: EnquiryContact = { phone: null, phoneHref: null, hours: null };
const EnquiryContactContext = createContext<EnquiryContact>(NONE);

/** Set once by the device shell, so every enquiry button's lazy dialog can read it. */
export function EnquiryContactProvider({
  value,
  children,
}: {
  value: EnquiryContact;
  children: ReactNode;
}) {
  return <EnquiryContactContext value={value}>{children}</EnquiryContactContext>;
}

export function useEnquiryContact(): EnquiryContact {
  return useContext(EnquiryContactContext);
}
