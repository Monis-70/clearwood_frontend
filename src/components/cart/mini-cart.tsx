'use client';

import { Minus, Plus } from 'lucide-react';
import { useState, type MouseEvent } from 'react';

import type { CartDto, CartIssueDto, CartLineDto } from '@shared/types/cart';

import { ResponsiveImage } from '@/components/media/responsive-image';
import { Button, buttonClasses, IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Drawer } from '@/components/ui/overlay';
import { announce } from '@/lib/announce';
import { browserRequest, newIdempotencyKey } from '@/lib/api/browser';
import { cartRoutes } from '@/lib/api/endpoints';
import { describeError, isApiError } from '@/lib/api/errors';
import { formatINR, plural } from '@/lib/format';
import { resolveImage } from '@/lib/media/resolve';
import { CART_HINT, setCount } from '@/lib/shopper-hints';
import {
  CART_PAGE_LIVE,
  CART_PATH,
  CHECKOUT_PAGE_LIVE,
  CHECKOUT_PATH,
  productPath,
} from '@/lib/urls';

/**
 * The mini cart (Prompt 06, shared since Prompt 09 B2): opened by "Add to cart" on the product
 * page and by the header's cart link. Add with ONE Idempotency-Key per click, then a drawer with
 * the lines, quantities, the API's subtotal, price changes and "Remove". Money is only ever the
 * API's; every error and issue is our own calm copy, never the backend's text (which can contain
 * stock numbers). It also keeps the header badge and the "this browser has a cart" hint current.
 */
export interface AddInput {
  slug: string;
  variantId: string | null;
  qty: number;
}

export async function addToCart(input: AddInput, idempotencyKey: string): Promise<CartDto> {
  const result = await browserRequest<CartDto>(cartRoutes.addItem, {
    body: {
      slug: input.slug,
      ...(input.variantId ? { variantId: input.variantId } : {}),
      qty: input.qty,
    },
    idempotencyKey,
  });
  setCount(CART_HINT, result.data.quantityTotal);
  return result.data;
}

/** The cart as it is now (the header's mini cart opens with it). */
export async function loadCart(): Promise<CartDto> {
  const result = await browserRequest<CartDto>(cartRoutes.get);
  setCount(CART_HINT, result.data.quantityTotal);
  return result.data;
}

const SOLD_OUT = new Set(['NOT_FOUND', 'OUT_OF_STOCK', 'INSUFFICIENT_STOCK', 'UNAVAILABLE']);

/** Plain words for a failed cart call. */
export function cartProblem(error: unknown): string {
  if (isApiError(error)) {
    if (error.status === 404 || SOLD_OUT.has(error.code)) {
      return 'This option is not available right now. Please choose another.';
    }
    if (error.status === 409 && error.code === 'CART_CONFLICT') {
      return 'Your cart changed in another tab. Here it is as it is now.';
    }
    if (error.status === 400 || error.status === 409 || error.status === 422) {
      return 'We couldn’t add that quantity. Please try a smaller number.';
    }
  }
  const described = describeError(error);
  return `${described.title}. ${described.message}`;
}

const ISSUE_TEXT: Partial<Record<CartIssueDto['code'], string>> = {
  OUT_OF_STOCK: 'Out of stock. Please remove it to continue.',
  INSUFFICIENT_STOCK: 'Fewer are available than you asked for. Please lower the quantity.',
  ABOVE_MAX_QTY: 'That is more than one order can take. Please lower the quantity.',
  BELOW_MIN_QTY: 'Please choose a larger quantity.',
  UNAVAILABLE: 'No longer available. Please remove it.',
  NOT_SERVICEABLE: 'We don’t deliver this to your pincode yet.',
};

function noteFor(cart: CartDto, line: CartLineDto): string | null {
  const issue = cart.issues.find((item) => item.lineId === line.id && ISSUE_TEXT[item.code]);
  if (issue) return ISSUE_TEXT[issue.code] ?? null;
  // Reported once by the API (Prompt 09 fact 10): this answer may be the only one that says so.
  return cart.priceChanges.some((change) => change.lineId === line.id)
    ? 'The price has changed since you added it.'
    : null;
}

export default function MiniCart({
  cart,
  open,
  onOpenChange,
  onCart,
  navigate,
}: {
  cart: CartDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCart: (cart: CartDto) => void;
  /** The app router's push: links navigate in the app (the drawer may live in its own root). */
  navigate?: (href: string) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const follow = (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    onOpenChange(false);
    if (!navigate || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
      return;
    }
    event.preventDefault();
    navigate(href);
  };

  const change = async (line: CartLineDto, qty: number | null) => {
    setBusy(line.id);
    setProblem(null);
    try {
      const result =
        qty === null
          ? await browserRequest<CartDto>(cartRoutes.removeItem, {
              params: { lineId: line.id },
              ifMatch: cart.version,
            })
          : await browserRequest<CartDto>(cartRoutes.updateItem, {
              params: { lineId: line.id },
              body: { qty },
              ifMatch: cart.version,
            });
      onCart(result.data);
      setCount(CART_HINT, result.data.quantityTotal);
      announce(qty === null ? `Removed ${line.name}` : `Quantity ${qty}`);
    } catch (error) {
      setProblem(cartProblem(error));
      // A 409 means another tab moved first: show the cart as it is now (Prompt 09, D51).
      if (isApiError(error) && error.status === 409) {
        await loadCart().then(onCart, () => undefined);
      }
    } finally {
      setBusy(null);
    }
  };

  const lines = cart.lines;
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      side="right"
      title={`Your cart (${plural(cart.quantityTotal, { one: 'item', other: 'items' })})`}
      closeLabel="Close cart"
    >
      <div className="flex min-h-full flex-col" data-mini-cart="">
        {lines.length === 0 ? (
          <p className="p-6 text-body text-ink-soft">Your cart is empty.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line px-4">
            {lines.map((line) => {
              const image = resolveImage(line.image, { frame: 1, slot: 'mini-cart', crop: true });
              const options =
                line.options.map((option) => option.label).join(' · ') || line.variantName;
              const note = noteFor(cart, line);
              const max = line.maxOrderQty ?? Number.POSITIVE_INFINITY;
              return (
                <li key={line.id} className="flex gap-3 py-4" aria-busy={busy === line.id}>
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-sm bg-oat">
                    {image ? (
                      <ResponsiveImage image={image} slot="pdpThumb" alt="" className="size-full" />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <a
                      href={productPath(line.productSlug)}
                      onClick={follow(productPath(line.productSlug))}
                      className="cw-hit text-body font-medium text-ink hover:underline"
                    >
                      {line.name}
                    </a>
                    {options ? <p className="text-small text-ink-soft">{options}</p> : null}
                    <p className="text-body text-ink tabular">{formatINR(line.subtotalPaise)}</p>
                    {note ? <p className="text-small text-danger">{note}</p> : null}
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <div className="flex items-center rounded-pill border border-line">
                        <IconButton
                          label={`Decrease quantity of ${line.name}`}
                          aria-disabled={line.qty <= line.minOrderQty || busy !== null}
                          onClick={() =>
                            line.qty > line.minOrderQty && !busy && change(line, line.qty - 1)
                          }
                        >
                          <Icon icon={Minus} size={20} />
                        </IconButton>
                        <span className="w-8 text-center text-body tabular" aria-live="polite">
                          <span className="sr-only">Quantity </span>
                          {line.qty}
                        </span>
                        <IconButton
                          label={`Increase quantity of ${line.name}`}
                          aria-disabled={line.qty >= max || busy !== null}
                          onClick={() => line.qty < max && !busy && change(line, line.qty + 1)}
                        >
                          <Icon icon={Plus} size={20} />
                        </IconButton>
                      </div>
                      <Button
                        variant="destructive"
                        size="chip"
                        className="min-h-11"
                        loading={busy === line.id}
                        onClick={() => !busy && change(line, null)}
                      >
                        Remove<span className="sr-only"> {line.name}</span>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-auto border-t border-line p-4">
          {problem ? (
            <p role="alert" className="mb-3 text-small text-danger">
              {problem}
            </p>
          ) : null}
          {lines.length > 0 ? (
            <>
              <p className="flex items-baseline justify-between text-body text-ink">
                <span>Subtotal</span>
                <span className="font-medium tabular">
                  {formatINR(cart.breakdown.subtotalPaise)}
                </span>
              </p>
              <p className="mt-1 text-small text-ink-soft">
                {cart.breakdown.pricesIncludeTax
                  ? 'Delivery is shown in your cart.'
                  : 'GST and delivery are shown in your cart.'}
              </p>
            </>
          ) : null}
          <div className="mt-4 flex flex-col gap-2">
            {CHECKOUT_PAGE_LIVE && lines.length > 0 ? (
              <a
                href={CHECKOUT_PATH}
                onClick={follow(CHECKOUT_PATH)}
                className={buttonClasses({ variant: 'primary' })}
              >
                Checkout
              </a>
            ) : null}
            {CART_PAGE_LIVE ? (
              <a
                href={CART_PATH}
                onClick={follow(CART_PATH)}
                className={buttonClasses({
                  variant: CHECKOUT_PAGE_LIVE || lines.length === 0 ? 'secondary' : 'primary',
                })}
              >
                View cart
              </a>
            ) : null}
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Continue shopping
            </Button>
          </div>
        </div>
      </div>
    </Drawer>
  );
}

export { newIdempotencyKey };
