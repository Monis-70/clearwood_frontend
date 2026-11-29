import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/tests/msw';

import { EnquiryContactProvider, type EnquiryContact } from './enquiry-contact';
import EnquiryDialog from './enquiry-dialog';

const ORIGIN = 'http://localhost:3001';
const RAW_ID = 'cmx9db1d00000test0000rawid';

async function sendEnquiry(contact: EnquiryContact) {
  server.use(
    http.post(`${ORIGIN}/api/v1/enquiries`, () =>
      HttpResponse.json(
        { success: true, data: { reference: RAW_ID, receivedAt: '2026-11-30T00:00:00.000Z' } },
        { status: 201 },
      ),
    ),
  );
  const user = userEvent.setup();
  render(
    <EnquiryContactProvider value={contact}>
      <EnquiryDialog formKey="custom-work" title="Custom work" open onOpenChange={() => {}} />
    </EnquiryContactProvider>,
  );
  await user.type(screen.getByLabelText('Name'), 'A Shopper');
  await user.type(screen.getByLabelText(/^Phone/), '+91 00000 00000');
  await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
  return screen.findByText('Thank you — our workshop will contact you soon.');
}

describe('EnquiryDialog confirmation', () => {
  it('confirms in plain words with the shop phone and hours, and never shows the raw id', async () => {
    const heading = await sendEnquiry({
      phone: '+91 00000 00000',
      phoneHref: 'tel:+910000000000',
      hours: 'Mon–Sat, 10 am – 7 pm',
    });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+91 00000 00000' })).toHaveAttribute(
      'href',
      'tel:+910000000000',
    );
    expect(screen.getByText('Mon–Sat, 10 am – 7 pm')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent(RAW_ID);
    expect(document.body).not.toHaveTextContent(/reference/i);
  });

  it('leaves out the contact block when the settings have neither phone nor hours', async () => {
    await sendEnquiry({ phone: null, phoneHref: null, hours: null });
    expect(screen.queryByText('Need us sooner?')).toBeNull();
    expect(screen.queryByRole('link', { name: /\+91/ })).toBeNull();
    expect(document.body).not.toHaveTextContent(RAW_ID);
  });
});
