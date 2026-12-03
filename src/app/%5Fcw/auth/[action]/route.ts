import { handleAccountForm } from '@/lib/account/forms';

/** `POST /_cw/auth/{action}`: sign-in, register, sign-out, password reset and OTP forms (D55). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleAccountForm(request, 'auth', action);
}
