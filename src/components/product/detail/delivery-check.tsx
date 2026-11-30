'use client';

import { useEffect, useId, useState, useSyncExternalStore, type FormEvent } from 'react';

import type { ServiceabilityResult } from '@shared/types/pricing';

import { Button } from '@/components/ui/button';
import { announce } from '@/lib/announce';
import { rememberedPincode, rememberPincode } from '@/lib/preferences';
import { isPincode } from '@/lib/product/display';

import { loadPdpApi } from './pdp-state';

type Result =
  { kind: 'ok'; data: ServiceabilityResult } | { kind: 'invalid' } | { kind: 'failed' } | null;

function describe(result: ServiceabilityResult, madeToOrder: boolean): string[] {
  if (!result.isServiceable) {
    return [`We don't deliver to ${result.pincode} yet. Call or WhatsApp us and we'll help.`];
  }
  const place = result.city ? ` to ${result.city}` : '';
  const { etaMinDays: min, etaMaxDays: max } = result;
  const days =
    min !== null && max !== null && max > min
      ? `${min}–${max} days`
      : (max ?? min) !== null
        ? `${max ?? min} days`
        : null;
  return [
    days
      ? `Delivers${place} in ${days}${madeToOrder ? ' once it is ready' : ''}.`
      : `We deliver${place}.`,
    ...(result.codAvailable ? ['Cash on delivery available.'] : []),
  ];
}

const subscribeNever = () => () => undefined;

/**
 * §5.9.8 delivery check: a pincode (6 digits, first 1–9, checked here and by the API), the ETA
 * and COD exactly as the serviceability endpoint returns them, remembered on this device.
 */
export function DeliveryCheck({ madeToOrder }: { madeToOrder: boolean }) {
  const id = useId();
  // The device's remembered pincode once hydrated (never on the server).
  const remembered = useSyncExternalStore(subscribeNever, rememberedPincode, () => null);
  const [typed, setTyped] = useState<string | null>(null);
  const pincode = typed ?? remembered ?? '';
  const [result, setResult] = useState<Result>(null);
  const [checking, setChecking] = useState(false);

  const check = async (value: string) => {
    if (!isPincode(value)) {
      setResult({ kind: 'invalid' });
      return;
    }
    setChecking(true);
    try {
      const api = await loadPdpApi();
      const data = await api.checkDelivery(value);
      setResult({ kind: 'ok', data });
      rememberPincode(value);
      announce(describe(data, madeToOrder).join(' '));
    } catch {
      setResult({ kind: 'failed' });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    // After the API chunk loads, so the state updates happen in a callback, not in the effect.
    if (remembered && isPincode(remembered)) void loadPdpApi().then(() => check(remembered));
    // Once per page view, for the pincode this device remembers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remembered]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void check(pincode);
  };

  const invalid = result?.kind === 'invalid';
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-2"
      aria-label="Check delivery"
    >
      <label htmlFor={`${id}-pin`} className="text-small text-ink">
        Check delivery to your pincode
      </label>
      <div className="flex gap-2">
        <input
          id={`${id}-pin`}
          name="pincode"
          value={pincode}
          onChange={(event) => setTyped(event.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          autoComplete="postal-code"
          enterKeyHint="go"
          maxLength={6}
          placeholder="e.g. 560034"
          aria-invalid={invalid || undefined}
          aria-describedby={`${id}-result`}
          className="h-13 w-40 rounded-sm border border-input bg-porcelain px-3.5 text-[16px] text-ink tabular aria-invalid:border-2 aria-invalid:border-danger"
        />
        <Button type="submit" variant="secondary" loading={checking}>
          Check
        </Button>
      </div>
      <div id={`${id}-result`} className="text-small">
        {result?.kind === 'invalid' ? (
          <p className="text-danger">Please enter a 6-digit pincode, for example 560034.</p>
        ) : result?.kind === 'failed' ? (
          <p className="text-danger">We couldn&apos;t check that pincode. Please try again.</p>
        ) : result?.kind === 'ok' ? (
          describe(result.data, madeToOrder).map((line) => (
            <p key={line} className={result.data.isServiceable ? 'text-ink' : 'text-ink-soft'}>
              {line}
            </p>
          ))
        ) : null}
      </div>
    </form>
  );
}
