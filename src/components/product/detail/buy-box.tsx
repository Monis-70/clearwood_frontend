'use client';

import { Minus, Plus } from 'lucide-react';
import dynamic from 'next/dynamic';
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import type { CartDto } from '@shared/types/cart';

import { EnquiryButton } from '@/components/enquiry/enquiry-button';
import { ResponsiveImage } from '@/components/media/responsive-image';
import { Button, buttonClasses, IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Price } from '@/components/ui/price';
import { announce } from '@/lib/announce';
import { cn } from '@/lib/cn';
import { telHref, whatsappHref } from '@/lib/contact';
import { formatINR } from '@/lib/format';
import type { ResolvedImage } from '@/lib/media/resolve';
import type { AvailabilityTone } from '@/lib/product/display';
import { choose, isPossible, unavailableReason } from '@/lib/product/variants';

import { DeliveryCheck } from './delivery-check';
import { usePdp } from './pdp-state';

/** The mini cart and the cart calls download on the first "Add to cart". */
const MiniCart = dynamic(() => import('./mini-cart'), { ssr: false });
const loadCart = () => import('./mini-cart');

const subscribeNever = () => () => undefined;

const TONE: Record<AvailabilityTone, string> = {
  'in-stock': 'text-success',
  'low-stock': 'text-warning',
  'out-of-stock': 'text-danger',
  'made-to-order': 'text-walnut',
  'pre-order': 'text-walnut',
};

export interface SwatchImages {
  [valueId: string]: ResolvedImage;
}

/** The price block (§5.9.3): the API's price, MRP and savings when allowed, the tax note. */
function PriceBlock({ note }: { note: string | null }) {
  const { price, status, retry } = usePdp();
  return (
    <div
      aria-busy={status === 'pending'}
      className="transition-opacity duration-(--d-1) aria-busy:opacity-55"
    >
      {price ? (
        <>
          <Price
            pricePaise={price.pricePaise}
            compareAtPricePaise={price.mrpPaise}
            savingsPercentBp={price.savingsPercentBp}
            showSavings={price.savingsPercentBp !== null}
            size="lg"
          />
          {price.taxNote || note ? (
            <p className="mt-1 text-small text-ink-soft">
              {[price.taxNote, note].filter(Boolean).join(' · ')}
            </p>
          ) : null}
        </>
      ) : null}
      {status === 'failed' ? (
        <p role="alert" className="mt-1 text-small text-danger">
          We couldn&apos;t load the price for this choice.{' '}
          <button
            type="button"
            onClick={retry}
            className="font-medium underline underline-offset-4"
          >
            Try again
          </button>
        </p>
      ) : null}
    </div>
  );
}

/** §5.9.4 option groups: named radio groups that are plain links without JavaScript. */
function OptionGroups({ swatches }: { swatches: SwatchImages }) {
  const { data, selection, choose: select, variantId } = usePdp();
  // False on the server and while hydrating, true afterwards: no effect, no extra render pass.
  const ready = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  const base = useId();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const radios = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const focused = radios.indexOf(document.activeElement as HTMLElement);
    if (event.key === ' ' && focused >= 0) {
      event.preventDefault();
      radios[focused]?.click();
      return;
    }
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = radios[(focused + step + radios.length) % radios.length];
    next?.focus();
    if (next?.getAttribute('aria-disabled') !== 'true') next?.click();
  };

  return data.options.attributes.map((attribute, index) => {
    const chosen = attribute.values.find(
      (value) => value.valueId === selection[attribute.attributeId],
    );
    const labelId = `${base}-${index}`;
    const swatch = attribute.values.some((value) => value.colorHex || swatches[value.valueId]);
    return (
      <div key={attribute.attributeId} className="flex flex-col gap-2">
        <p id={labelId} className="flex items-baseline justify-between gap-3 text-small">
          <span className="text-ink">
            {attribute.name}
            {chosen ? <span className="font-medium">: {chosen.label}</span> : null}
          </span>
          <span className="text-ink-soft">{attribute.values.length} options</span>
        </p>
        <div
          role="radiogroup"
          aria-labelledby={labelId}
          onKeyDown={onKeyDown}
          className="flex flex-wrap gap-2"
        >
          {attribute.values.map((value, position) => {
            const checked = value.valueId === chosen?.valueId;
            const possible = isPossible(data.options, selection, index, value.valueId);
            const outcome = possible
              ? choose(data.options, selection, attribute.attributeId, value.valueId)
              : null;
            const target = outcome?.variantId ?? null;
            const soldOut =
              target !== null && data.variants[target]?.stockStatus === 'OUT_OF_STOCK';
            const reason = possible ? null : unavailableReason(data.options, selection, index);
            const delta =
              value.priceDeltaPaise && value.priceDeltaPaise > 0
                ? `+${formatINR(value.priceDeltaPaise)}`
                : null;
            const name = [value.label, delta, soldOut ? 'out of stock' : null, reason]
              .filter(Boolean)
              .join(', ');
            const image = swatches[value.valueId];
            const look = swatch
              ? cn(
                  'relative inline-flex size-11 items-center justify-center rounded-pill',
                  checked
                    ? 'ring-2 ring-ink ring-offset-2 ring-offset-porcelain'
                    : 'ring-1 ring-line',
                )
              : cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-pill px-4 text-small',
                  checked ? 'bg-ink text-ivory' : 'bg-cream text-ink hover:bg-oat',
                );
            const inner = swatch ? (
              <span
                aria-hidden="true"
                className="relative size-8 overflow-hidden rounded-pill"
                style={{ backgroundColor: value.colorHex ?? undefined }}
              >
                {image ? (
                  <ResponsiveImage image={image} slot="swatch" alt="" className="size-full" />
                ) : null}
              </span>
            ) : (
              <>
                {value.label}
                {delta ? <span className="tabular opacity-75">{delta}</span> : null}
              </>
            );
            const common = {
              'aria-label': swatch || reason || soldOut ? name : undefined,
              title: reason ?? (swatch ? value.label : undefined),
              // Roving focus once hydrated (one tab stop per group); before that every value is
              // reachable, because without JavaScript there are no arrow keys.
              tabIndex: ready
                ? checked || (!chosen && position === 0)
                  ? 0
                  : -1
                : reason
                  ? 0
                  : undefined,
            } as const;
            if (!target || reason) {
              const explain = () => announce(reason ?? 'Not available');
              return (
                <span
                  key={value.valueId}
                  role="radio"
                  aria-checked={checked}
                  {...common}
                  aria-disabled="true"
                  onClick={explain}
                  onKeyDown={(event) => event.key === 'Enter' && explain()}
                  className={cn(
                    look,
                    'cursor-not-allowed opacity-40 outline-offset-2',
                    !swatch && 'line-through',
                  )}
                >
                  {inner}
                </span>
              );
            }
            return (
              <a
                key={value.valueId}
                role="radio"
                aria-checked={checked}
                {...common}
                href={`?variant=${encodeURIComponent(target)}`}
                rel="nofollow"
                onClick={(event) => {
                  event.preventDefault();
                  if (target !== variantId) select(attribute.attributeId, value.valueId);
                }}
                className={cn(look, 'outline-offset-2', soldOut && !checked && 'opacity-60')}
              >
                {inner}
              </a>
            );
          })}
        </div>
        {chosen?.description ? (
          <p className="text-small text-ink-soft">{chosen.description}</p>
        ) : null}
      </div>
    );
  });
}

/** §5.10 availability: one plain line, or the made-to-order notice. */
function AvailabilityLine({ madeNote }: { madeNote: string | null }) {
  const { availability } = usePdp();
  if (!availability) return null;
  if (availability.tone === 'made-to-order') {
    return (
      <div className="rounded-sm border-l-3 border-walnut bg-cream px-5 py-4">
        <p className="text-body font-medium text-ink">Made in our workshop, to your order</p>
        <p className="mt-1 text-small text-ink-soft">{availability.text}.</p>
        {madeNote ? <p className="mt-1 text-small text-ink-soft">{madeNote}</p> : null}
      </div>
    );
  }
  return (
    <p
      className={cn('text-body font-medium', TONE[availability.tone])}
      data-availability={availability.tone}
    >
      {availability.text}
    </p>
  );
}

/** §5.9.9 "Customise this": WhatsApp with the product, variant and link pre-filled, the phone, and the enquiry when a form is offered. */
function CustomisePanel({
  whatsapp,
  phone,
  enquiry,
}: {
  whatsapp: string | null;
  phone: string | null;
  enquiry: { formKey: string; title: string } | null;
}) {
  const { data, selection, variantId } = usePdp();
  const choice = data.options.attributes
    .map(
      (attribute) =>
        attribute.values.find((value) => value.valueId === selection[attribute.attributeId])?.label,
    )
    .filter(Boolean)
    .join(' / ');
  const link = variantId ? `${data.url}?variant=${encodeURIComponent(variantId)}` : data.url;
  const message = `Hello! I'd like to customise ${data.name}${choice ? ` (${choice})` : ''}: ${link}`;
  if (!whatsapp && !phone && !enquiry) return null;
  return (
    <section aria-labelledby="customise-heading" className="rounded-md bg-cream p-5">
      <h2 id="customise-heading" className="text-body font-semibold text-ink">
        Customise this
      </h2>
      <p className="mt-1 text-small text-ink-soft">
        Want a different size, wood or fabric? Talk to our workshop.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {whatsapp ? (
          <a
            href={whatsappHref(whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: 'secondary', size: 'compact' })}
          >
            WhatsApp the workshop
          </a>
        ) : null}
        {phone ? (
          <a href={telHref(phone)} className={buttonClasses({ variant: 'quiet', size: 'compact' })}>
            Call {phone}
          </a>
        ) : null}
        {enquiry ? (
          <EnquiryButton
            formKey={enquiry.formKey}
            title={enquiry.title}
            context={{ productSlug: data.slug, message }}
            className={buttonClasses({ variant: 'quiet', size: 'compact' })}
          >
            Send a request
          </EnquiryButton>
        ) : null}
      </div>
    </section>
  );
}

/**
 * The purchase panel's interactive part (§5.9): price, options, availability, quantity, "Add to
 * cart" (one Idempotency-Key per click; a second click while one is in flight does nothing),
 * delivery, customise, and the phone's sticky bar.
 */
export function BuyBox({
  header,
  footer,
  priceNote,
  madeNote,
  swatches,
  customise,
  whatsapp,
  phone,
  enquiry,
}: {
  header: ReactNode;
  footer: ReactNode;
  priceNote: string | null;
  madeNote: string | null;
  swatches: SwatchImages;
  customise: boolean;
  whatsapp: string | null;
  phone: string | null;
  enquiry: { formKey: string; title: string } | null;
}) {
  const { data, variantId, price, availability, status } = usePdp();
  const [qty, setQty] = useState(data.minQty);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [cart, setCart] = useState<CartDto | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [barShown, setBarShown] = useState(false);
  const inFlight = useRef(false);
  const button = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const max = data.maxQty ?? 99;

  const reason = !price
    ? 'The price for this choice is not available right now'
    : status === 'pending'
      ? 'Updating the price for this choice'
      : availability && !availability.purchasable
        ? 'This option is out of stock'
        : undefined;

  const add = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setAdding(true);
    setProblem(null);
    const cartApi = await loadCart();
    try {
      const next = await cartApi.addToCart(
        { slug: data.slug, variantId, qty },
        cartApi.newIdempotencyKey(),
      );
      setCart(next);
      setDrawer(true);
      announce(`Added ${data.name} to your cart`);
    } catch (error) {
      setProblem(cartApi.cartProblem(error));
    } finally {
      inFlight.current = false;
      setAdding(false);
    }
  };

  useEffect(() => {
    const target = button.current;
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) =>
      setBarShown(entry ? !entry.isIntersecting : false),
    );
    observer.observe(target);
    // The desktop panel sticks by its bottom edge when it is taller than the viewport (CSS).
    const panel = box.current?.parentElement;
    const sizes = new ResizeObserver(([entry]) => {
      if (entry && panel)
        panel.style.setProperty('--cw-panel-h', `${Math.ceil(entry.contentRect.height)}px`);
    });
    if (box.current) sizes.observe(box.current);
    return () => {
      observer.disconnect();
      sizes.disconnect();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (barShown && matchMedia('(max-width: 1023px)').matches)
      root.style.setProperty('--cw-fab-lift', '76px');
    else root.style.removeProperty('--cw-fab-lift');
    return () => {
      root.style.removeProperty('--cw-fab-lift');
    };
  }, [barShown]);

  const action = (compact: boolean) => (
    <Button
      size={compact ? 'compact' : 'default'}
      className={compact ? 'shrink-0' : 'w-full'}
      loading={adding}
      disabledReason={reason}
      onClick={add}
    >
      Add to cart
    </Button>
  );

  return (
    <div ref={box} className="flex flex-col gap-5">
      {header}
      <PriceBlock note={priceNote} />
      <OptionGroups swatches={swatches} />
      <AvailabilityLine madeNote={madeNote} />
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span id="pdp-qty-label" className="sr-only">
            Quantity
          </span>
          <div
            role="group"
            aria-labelledby="pdp-qty-label"
            className="flex h-13 shrink-0 items-center rounded-pill border border-line"
          >
            <IconButton
              label="Decrease quantity"
              aria-disabled={qty <= data.minQty}
              onClick={() =>
                qty > data.minQty ? setQty(qty - 1) : announce(`The minimum is ${data.minQty}`)
              }
            >
              <Icon icon={Minus} size={20} />
            </IconButton>
            <output aria-live="polite" className="w-8 text-center text-body tabular">
              {qty}
            </output>
            <IconButton
              label="Increase quantity"
              aria-disabled={qty >= max}
              onClick={() => (qty < max ? setQty(qty + 1) : announce(`The maximum is ${max}`))}
            >
              <Icon icon={Plus} size={20} />
            </IconButton>
          </div>
          <div ref={button} className="min-w-0 flex-1">
            {action(false)}
          </div>
        </div>
        {problem ? (
          <p role="alert" className="text-small text-danger">
            {problem}
          </p>
        ) : null}
      </div>
      <DeliveryCheck madeToOrder={availability?.tone === 'made-to-order'} />
      {customise ? <CustomisePanel whatsapp={whatsapp} phone={phone} enquiry={enquiry} /> : null}
      {footer}
      <div
        data-shown={barShown || undefined}
        aria-hidden={!barShown}
        inert={!barShown}
        className="invisible fixed inset-x-0 bottom-0 z-30 translate-y-full border-t border-line bg-porcelain px-(--cw-gutter) pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2 transition-[translate,visibility] duration-(--d-2) data-shown:visible data-shown:translate-y-0 lg:hidden"
      >
        <div className="flex min-h-13 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-small text-ink-soft">{data.name}</p>
            {price ? (
              <p className="text-body font-medium text-ink tabular">
                {formatINR(price.pricePaise)}
              </p>
            ) : null}
          </div>
          {action(true)}
        </div>
      </div>
      {cart ? (
        <MiniCart cart={cart} open={drawer} onOpenChange={setDrawer} onCart={setCart} />
      ) : null}
    </div>
  );
}
