import { handleForm } from '@/lib/cart/forms';

/** `POST /_cw/cart/{action}`: the cart's no-JavaScript forms (Prompt 09 A3, PRG to `/cart`). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleForm(request, 'cart', action);
}
