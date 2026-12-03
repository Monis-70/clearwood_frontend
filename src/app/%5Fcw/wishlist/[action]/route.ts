import { handleForm } from '@/lib/cart/forms';

/** `POST /_cw/wishlist/{action}`: the wishlist's no-JavaScript forms (Prompt 09 A3, PRG). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleForm(request, 'wishlist', action);
}
