import { handleAccountForm } from '@/lib/account/forms';

/** `POST /_cw/account/{action}`: the profile, password and address forms (D55). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleAccountForm(request, 'account', action);
}
