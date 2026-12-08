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
  await user.type(screen.getByLabelText(/^Mobile number/), '+91 00000 00000');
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

  it('a form the API refuses as a whole says how to reach us instead (87d80ed)', async () => {
    server.use(
      http.post(`${ORIGIN}/api/v1/enquiries`, () =>
        HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'This form is not available',
              details: { formKey: 'custom-work', field: 'formKey' },
            },
          },
          { status: 422 },
        ),
      ),
    );
    const user = userEvent.setup();
    render(
      <EnquiryContactProvider value={{ phone: null, phoneHref: null, hours: null }}>
        <EnquiryDialog formKey="custom-work" title="Custom work" open onOpenChange={() => {}} />
      </EnquiryContactProvider>,
    );
    await user.type(screen.getByLabelText('Name'), 'A Shopper');
    await user.type(screen.getByLabelText(/^Mobile number/), '+91 00000 00000');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(
      await screen.findByText(
        'This enquiry form isn’t available right now. Call or WhatsApp us instead.',
      ),
    ).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Please check the highlighted details');
  });
});

describe('EnquiryDialog fields', () => {
  it('offers the same business fields on every form, whatever the admin named it', () => {
    const labels = (formKey: string) => {
      const { unmount } = render(
        <EnquiryContactProvider value={{ phone: null, phoneHref: null, hours: null }}>
          <EnquiryDialog formKey={formKey} title="A form" open onOpenChange={() => {}} />
        </EnquiryContactProvider>,
      );
      const found = [...document.querySelectorAll('label')].map((label) => label.textContent);
      expect(screen.getByText('Buying for a business?')).toBeInTheDocument();
      expect(screen.getByLabelText(/^Company/)).not.toBeVisible();
      unmount();
      return found;
    };
    const named = labels('an-admin-named-form');
    expect(named).toEqual(expect.arrayContaining([expect.stringMatching(/^Quantity/)]));
    expect(labels('bulk-order')).toEqual(named);
  });

  it('shows a bad quantity or budget on its field, and fixing them never folds the fields away', async () => {
    let sent: unknown;
    server.use(
      http.post(`${ORIGIN}/api/v1/enquiries`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(
          { success: true, data: { reference: RAW_ID, receivedAt: '2026-11-30T00:00:00.000Z' } },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    render(
      <EnquiryContactProvider value={{ phone: null, phoneHref: null, hours: null }}>
        <EnquiryDialog formKey="custom-work" title="Custom work" open onOpenChange={() => {}} />
      </EnquiryContactProvider>,
    );
    await user.type(screen.getByLabelText('Name'), 'A Shopper');
    await user.type(screen.getByLabelText(/^Mobile number/), '+91 00000 00000');
    await user.click(screen.getByText('Buying for a business?'));
    const quantity = screen.getByLabelText(/^Quantity/);
    const budget = screen.getByLabelText(/^Budget/);
    await user.type(quantity, 'a dozen');
    await user.type(budget, '50k');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    expect(await screen.findByText('Enter a whole number of pieces, like 12.')).toBeVisible();
    expect(screen.getByText('Enter an amount in rupees, like 50000.')).toBeVisible();

    await user.clear(quantity);
    await user.type(quantity, '12');
    await user.clear(budget);
    await user.type(budget, '50,000');
    // 12A C (D68): a field is checked when the shopper leaves it, never while they type.
    expect(screen.queryByText('Enter a whole number of pieces, like 12.')).toBeNull();
    expect(screen.getByText('Enter an amount in rupees, like 50000.')).toBeVisible();
    await user.tab();
    expect(screen.queryByText('Enter an amount in rupees, like 50000.')).toBeNull();
    expect(quantity).toBeVisible();
    expect(budget).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));
    await screen.findByText('Thank you — our workshop will contact you soon.');
    expect(sent).toMatchObject({ formKey: 'custom-work', quantity: 12, budgetPaise: 5_000_000 });
  });
});
