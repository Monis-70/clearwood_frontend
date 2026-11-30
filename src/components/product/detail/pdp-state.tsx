'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { announce } from '@/lib/announce';
import { formatPaise } from '@/lib/format/number';
import type { Slide } from '@/lib/media/gallery';
import {
  availabilityOf,
  priceView,
  type Availability,
  type PriceView,
} from '@/lib/product/display';
import {
  choose as chooseValue,
  selectionOf,
  type ProductOptions,
  type Selection,
} from '@/lib/product/variants';

/** What the browser knows about each sellable variant: never `stockQty` (lead decision 5). */
export interface VariantFacts {
  stockStatus: string;
  leadTimeDays: number | null;
}

/** Everything the product page's islands share; serialisable, built on the server. */
export interface PdpData {
  slug: string;
  name: string;
  /** The absolute canonical URL (WhatsApp messages carry it). */
  url: string;
  device: 'MOBILE' | 'DESKTOP';
  options: ProductOptions;
  variants: Record<string, VariantFacts>;
  /** The product's own state, for products without variants. */
  product: VariantFacts;
  showSavings: boolean;
  minQty: number;
  maxQty: number | null;
}

export type PdpStatus = 'idle' | 'pending' | 'failed';

interface PdpState {
  data: PdpData;
  variantId: string | null;
  selection: Selection;
  price: PriceView | null;
  slides: Slide[];
  /** True until a variant change replaces the server-rendered gallery. */
  pristine: boolean;
  availability: Availability | null;
  status: PdpStatus;
  choose: (attributeId: string, valueId: string) => void;
  retry: () => void;
}

const Context = createContext<PdpState | null>(null);

export function usePdp(): PdpState {
  const state = useContext(Context);
  if (!state) throw new Error('usePdp outside PdpProvider');
  return state;
}

/** The browser's API calls for the page download on first use, with the API client. */
export const loadPdpApi = () => import('./pdp-api');

/**
 * One provider per product page (Next may keep a visited page alive, hidden: D29), holding the
 * selected variant and what follows from it. A change updates the options in the same frame,
 * then `/price` and `/gallery` in parallel (lead decision 4); the URL follows with
 * `replaceState`, so a reload or a shared link renders the same variant on the server.
 */
export function PdpProvider({
  data,
  initialVariantId,
  initialPrice,
  initialSlides,
  children,
}: {
  data: PdpData;
  initialVariantId: string | null;
  initialPrice: PriceView | null;
  initialSlides: Slide[];
  children: ReactNode;
}) {
  const [variantId, setVariantId] = useState(initialVariantId);
  const [selection, setSelection] = useState(() => selectionOf(data.options, initialVariantId));
  const [price, setPrice] = useState(initialPrice);
  const [slides, setSlides] = useState(initialSlides);
  const [status, setStatus] = useState<PdpStatus>(initialPrice ? 'idle' : 'failed');
  const ticket = useRef(0);

  const facts = (variantId && data.variants[variantId]) || data.product;
  const availability = availabilityOf(
    facts.stockStatus,
    facts.leadTimeDays ?? data.product.leadTimeDays,
  );

  const refresh = useCallback(
    (id: string | null) => {
      const mine = ++ticket.current;
      setStatus('pending');
      loadPdpApi()
        .then((api) => api.loadVariant(data.slug, id, data.device, data.name))
        .then(
          ({ breakdown, slides: next }) => {
            if (mine !== ticket.current) return;
            const view = priceView(breakdown, data.showSavings);
            setPrice(view);
            if (next) setSlides(next);
            setStatus(view ? 'idle' : 'failed');
            if (view) announce(`Price ${formatPaise(view.pricePaise)}`);
          },
          () => {
            if (mine === ticket.current) setStatus('failed');
          },
        );
    },
    [data],
  );

  const choose = useCallback(
    (attributeId: string, valueId: string) => {
      const next = chooseValue(data.options, selection, attributeId, valueId);
      setSelection(next.selection);
      if (next.variantId === variantId || next.variantId === null) return;
      setVariantId(next.variantId);
      const url = new URL(window.location.href);
      url.searchParams.set('variant', next.variantId);
      window.history.replaceState(null, '', url);
      refresh(next.variantId);
    },
    [data.options, selection, variantId, refresh],
  );

  const value = useMemo<PdpState>(
    () => ({
      data,
      variantId,
      selection,
      price,
      slides,
      pristine: slides === initialSlides,
      availability,
      status,
      choose,
      retry: () => refresh(variantId),
    }),
    [
      data,
      variantId,
      selection,
      price,
      slides,
      initialSlides,
      availability,
      status,
      choose,
      refresh,
    ],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
