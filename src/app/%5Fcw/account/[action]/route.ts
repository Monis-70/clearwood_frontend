import { handleAccountForm } from '@/lib/account/forms';
import { handleInvoice } from '@/lib/account/invoice';

/** `POST /_cw/account/{action}`: the profile, password and address forms (D55). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleAccountForm(request, 'account', action);
}

/** `GET /_cw/account/invoice?order=…`: the customer's own tax invoice, streamed (D62). */
export async function GET(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== 'invoice') {
    return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
  }
  return handleInvoice(request);
}
