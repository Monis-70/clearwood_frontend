import { handleCheckoutForm } from '@/lib/checkout/forms';

/** `POST /_cw/checkout/{action}`: Details, Place order and "Place order at ₹Y" (D58–D60). */
export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  return handleCheckoutForm(request, action);
}
