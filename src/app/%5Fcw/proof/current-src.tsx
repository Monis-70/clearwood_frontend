'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * /_cw/proof only: shows which candidate the browser actually downloaded for the image inside
 * the wrapped element (`currentSrc`), after it loads.
 */
export function CurrentSrc({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const read = () =>
      setChosen(
        [...element.querySelectorAll('img')]
          .map((img) => img.currentSrc)
          .filter((src) => src && !src.startsWith('data:')),
      );
    read();
    element.addEventListener('load', read, true);
    return () => element.removeEventListener('load', read, true);
  }, []);
  return (
    <div>
      <div ref={root}>{children}</div>
      <p className="mt-2 text-caption break-all text-ink-soft">
        currentSrc: {chosen.length > 0 ? chosen.join(' · ') : '(not loaded yet)'}
      </p>
    </div>
  );
}
