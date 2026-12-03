'use client';

import { Clock, Search, X } from 'lucide-react';
import type { useRouter } from 'next/navigation';
import { Dialog as Radix } from 'radix-ui';
import { useEffect, useId, useState, useRef, type KeyboardEvent } from 'react';

import { IconButton } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { OVERLAY, useReturnFocus } from '@/components/ui/overlay';
import { browserRequest } from '@/lib/api/browser';
import { searchRoutes } from '@/lib/api/endpoints';
import { clearRecentSearches, recentSearches, rememberSearch } from '@/lib/recent-searches';
import {
  groupSuggestions,
  highlightParts,
  type SuggestionGroup,
  type SuggestionItem,
} from '@/lib/search/suggestions';
import { searchPath } from '@/lib/urls';

/** Lead decision 5: suggestions from 2 characters, after a ~200 ms pause, at most 8. */
const MIN_CHARS = 2;
const DEBOUNCE_MS = 200;
const LIMIT = 8;
/** The history entry an open panel adds, so the back button closes it (lead decision 6). */
const ENTRY = 'cwSearch';

function ownEntry(): boolean {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null && ENTRY in state;
}

const countLabel = (count: number) =>
  count === 0 ? 'No suggestions' : count === 1 ? '1 suggestion' : `${count} suggestions`;

/**
 * Prompt 08 B3/B4: the header's search, downloaded on the first hover, focus or tap of the
 * header's search link (`search-trigger.tsx`). A panel from the top from 640 px, a full-screen sheet
 * below it; a Radix dialog (focus trapped, Escape closes, focus returns to the link). Inside, an
 * APG combobox: `aria-activedescendant` over a grouped listbox, arrows wrap, Enter opens the active
 * option or searches, Escape closes the list and then the panel. Each request aborts the one
 * before; a failed one shows nothing and the field still searches. Suggestions are never logged
 * as searches (the API does not log them, and nothing else is sent: lead decision 7).
 */
export default function SearchDialog({
  open,
  onOpenChange,
  router,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The app's router: the panel renders in a root of its own (`search-trigger.tsx`). */
  router: ReturnType<typeof useRouter>;
}) {
  const focus = useReturnFocus();
  const id = useId();
  const inputId = `${id}-field`;
  const listId = `${id}-list`;
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState<{
    term: string;
    groups: SuggestionGroup[];
    failed: boolean;
  } | null>(null);
  const [recent, setRecent] = useState(recentSearches);
  const [listOpen, setListOpen] = useState(true);
  const [active, setActive] = useState(-1);
  const leaving = useRef(false);

  const term = text.trim();
  const showRecent = term === '' && recent.length > 0;
  const answered = term.length >= MIN_CHARS && answer?.term === term ? answer : null;
  const groups: SuggestionGroup[] = showRecent
    ? [
        {
          type: 'QUERY',
          label: 'Recent searches',
          items: recent.map((query) => ({
            type: 'QUERY' as const,
            label: query,
            href: searchPath(query),
            highlight: null,
            imageUrl: null,
          })),
        },
      ]
    : (answered?.groups ?? []);
  const options = groups.flatMap((group) => group.items);
  const expanded = listOpen && options.length > 0;
  const current = expanded && active < options.length ? active : -1;
  const status = answered && !answered.failed ? countLabel(options.length) : '';

  // The open panel owns one history entry: the back button closes it.
  useEffect(() => {
    if (!open) return;
    if (!ownEntry()) {
      window.history.pushState({ ...(window.history.state ?? {}), [ENTRY]: true }, '');
    }
    const onPop = () => {
      if (ownEntry()) return;
      leaving.current = true;
      onOpenChange(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (term.length < MIN_CHARS) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      browserRequest<unknown>(searchRoutes.suggest, {
        query: { q: term, limit: LIMIT },
        signal: controller.signal,
      })
        .then(({ data }) => {
          if (controller.signal.aborted) return;
          setAnswer({ term, groups: groupSuggestions(data), failed: false });
          setActive(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) setAnswer({ term, groups: [], failed: true });
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  const close = (next: boolean) => {
    if (next) return;
    onOpenChange(false);
    if (!leaving.current && ownEntry()) window.history.back();
  };

  // Leaving from the panel replaces its history entry: back returns to the page before it.
  const go = (href: string) => {
    leaving.current = true;
    const replace = ownEntry();
    onOpenChange(false);
    if (replace) router.replace(href);
    else router.push(href);
  };

  const choose = (item: SuggestionItem) => {
    if (item.type === 'QUERY') rememberSearch(item.label);
    go(item.href);
  };

  const submit = () => {
    if (!term) return;
    rememberSearch(term);
    go(searchPath(term));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (options.length === 0) return;
      event.preventDefault();
      const down = event.key === 'ArrowDown';
      if (!expanded) {
        setListOpen(true);
        setActive(down ? 0 : options.length - 1);
        return;
      }
      setActive(
        down ? (current + 1) % options.length : current <= 0 ? options.length - 1 : current - 1,
      );
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = current >= 0 ? options[current] : undefined;
      if (option) choose(option);
      else submit();
    }
  };

  return (
    <Radix.Root open={open} onOpenChange={close}>
      <Radix.Portal>
        <Radix.Overlay className={OVERLAY} />
        <Radix.Content
          {...focus}
          data-search-dialog=""
          onEscapeKeyDown={(event) => {
            // Escape closes the list first, then the panel (APG).
            if (!expanded) return;
            event.preventDefault();
            setListOpen(false);
            setActive(-1);
          }}
          className="fixed inset-0 z-50 flex flex-col bg-porcelain pt-[env(safe-area-inset-top)] shadow-2 data-[state=open]:animate-[cw-fade-in_var(--d-2)_var(--ease-out)] sm:bottom-auto sm:max-h-[min(80dvh,640px)] sm:rounded-b-md"
        >
          <Radix.Title className="sr-only">Search</Radix.Title>
          <Radix.Description className="sr-only">
            Suggestions appear as you type at least {MIN_CHARS} characters.
          </Radix.Description>
          <div className="mx-auto flex w-full max-w-3xl items-center gap-2 border-b border-line px-4 py-3 sm:px-6">
            <form
              action="/search"
              role="search"
              className="relative flex-1"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <label htmlFor={inputId} className="sr-only">
                Search furniture
              </label>
              <Icon
                icon={Search}
                size={20}
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft"
              />
              <input
                id={inputId}
                name="q"
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={expanded}
                aria-controls={listId}
                aria-activedescendant={current >= 0 ? `${listId}-${current}` : undefined}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="search"
                maxLength={120}
                placeholder="Search furniture"
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setListOpen(true);
                  setActive(-1);
                }}
                onKeyDown={onKeyDown}
                className="h-13 w-full rounded-pill border border-input bg-ivory pr-4 pl-12 text-[16px] text-ink"
              />
            </form>
            <Radix.Close asChild>
              <IconButton label="Close search">
                <Icon icon={X} size={24} />
              </IconButton>
            </Radix.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <div className="mx-auto w-full max-w-3xl px-4 pb-4 sm:px-6">
              <div
                id={listId}
                role="listbox"
                aria-label={showRecent ? 'Recent searches' : 'Suggestions'}
                hidden={!expanded}
              >
                {groups.map((group, groupIndex) => {
                  const labelId = `${listId}-group-${groupIndex}`;
                  return (
                    <ul key={group.label} role="group" aria-labelledby={labelId} className="pt-3">
                      <li
                        role="presentation"
                        id={labelId}
                        className="px-3 pb-1 text-small font-semibold text-ink-soft"
                      >
                        {group.label}
                      </li>
                      {group.items.map((item) => {
                        const index = options.indexOf(item);
                        return (
                          // The keyboard drives the options from the field (aria-activedescendant,
                          // APG): focus never leaves it, so an option has no key handler of its own.
                          // eslint-disable-next-line jsx-a11y/click-events-have-key-events
                          <li
                            key={item.href}
                            id={`${listId}-${index}`}
                            role="option"
                            aria-selected={index === current}
                            data-suggestion={item.type}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => choose(item)}
                            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-sm px-3 text-body text-ink hover:bg-ink/6 aria-selected:bg-ink/6"
                          >
                            {showRecent ? (
                              <Icon icon={Clock} size={16} className="shrink-0 text-ink-soft" />
                            ) : null}
                            {item.imageUrl ? (
                              // BC-21: the API's THUMB rendition in a fixed 40 px box (no layout
                              // shift); `alt=""` because the label beside it names the product.
                              <span
                                data-suggestion-thumb=""
                                className="size-10 shrink-0 overflow-hidden rounded-sm bg-oat"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element -- the backend makes the rendition (D5) */}
                                <img
                                  src={item.imageUrl}
                                  alt=""
                                  width={40}
                                  height={40}
                                  loading="lazy"
                                  decoding="async"
                                  className="size-full object-cover"
                                />
                              </span>
                            ) : null}
                            <span className="min-w-0 truncate">
                              {highlightParts(item.label, item.highlight).map((part, partIndex) =>
                                part.mark ? (
                                  <mark
                                    key={partIndex}
                                    className="bg-transparent font-semibold text-ink"
                                  >
                                    {part.text}
                                  </mark>
                                ) : (
                                  <span key={partIndex}>{part.text}</span>
                                ),
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  );
                })}
              </div>
              {showRecent && expanded ? (
                <button
                  type="button"
                  onClick={() => {
                    clearRecentSearches();
                    setRecent([]);
                    document.getElementById(inputId)?.focus();
                  }}
                  className="mt-2 min-h-11 rounded-sm px-3 text-small font-medium text-ink underline underline-offset-4 hover:text-ink-soft"
                >
                  Clear recent searches
                </button>
              ) : null}
              <p role="status" className="sr-only">
                {status}
              </p>
            </div>
          </div>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}
