'use client';

import { ChevronRight } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

import { Icon } from '@/components/ui/icon';
import { clsx as cn } from 'clsx';

const INTENT_DELAY = 80;

export interface MegaTab {
  id: string;
  label: string;
}

/**
 * 03B T2: the mega panel as vertical WAI-ARIA tabs. Every pane is server-rendered and passed in;
 * switching only toggles `hidden`, so it costs no fetch. Hover switches after an 80 ms intent
 * delay; Up/Down/Home/End move between groups; Tab enters the active pane. Escape is handled by
 * the surrounding disclosure (it closes the panel and returns focus to its trigger).
 */
export function MegaTabs({
  label,
  lead,
  tabs,
  panes,
}: {
  label: string;
  /** Links shown above the groups ("All products"). */
  lead: ReactNode;
  tabs: MegaTab[];
  panes: ReactNode[];
}) {
  const [active, setActive] = useState(0);
  const base = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const select = (index: number, focus: boolean) => {
    window.clearTimeout(timer.current);
    setActive(index);
    if (focus) buttons.current[index]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = tabs.length - 1;
    const keys: Record<string, number> = {
      ArrowDown: index === last ? 0 : index + 1,
      ArrowUp: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    select(next, true);
  };

  return (
    <div className="grid h-[clamp(440px,62vh,520px)] grid-cols-[17rem_minmax(0,1fr)]">
      <div className="flex min-h-0 flex-col border-r border-line py-4">
        {lead}
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-label={label}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          {tabs.map((tab, index) => (
            <button
              key={tab.id}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${index}`}
              aria-selected={index === active}
              aria-controls={`${base}-pane-${index}`}
              tabIndex={index === active ? 0 : -1}
              onClick={() => select(index, false)}
              onKeyDown={(event) => onKeyDown(event, index)}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'mouse') return;
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setActive(index), INTENT_DELAY);
              }}
              onPointerLeave={() => window.clearTimeout(timer.current)}
              className={cn(
                // Rows share the pane: 40 px when they fit, never under 32 px (then it scrolls).
                'flex max-h-10 min-h-8 flex-1 items-center justify-between gap-2 px-5 text-left text-[15px] text-ink transition-colors duration-(--d-1)',
                index === active ? 'bg-cream font-medium' : 'hover:bg-cream/60',
              )}
            >
              <span className="truncate">{tab.label}</span>
              <Icon icon={ChevronRight} size={16} className="shrink-0 text-ink-soft" />
            </button>
          ))}
        </div>
      </div>
      {panes.map((pane, index) => (
        <div
          key={tabs[index]?.id ?? index}
          role="tabpanel"
          id={`${base}-pane-${index}`}
          aria-labelledby={`${base}-tab-${index}`}
          hidden={index !== active}
          className="min-h-0 overflow-y-auto px-8 py-6"
        >
          {pane}
        </div>
      ))}
    </div>
  );
}
