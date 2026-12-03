'use client';

import type { useRouter } from 'next/navigation';
import { createRoot, type Root } from 'react-dom/client';

type Router = ReturnType<typeof useRouter>;

const loadDialog = () => import('./search-dialog');

/**
 * Prompt 08 B3: wires the header's search link, downloaded by `HeaderBehaviour` after hydration
 * (lazy: none of this is in a page's initial JavaScript, D47). Without JavaScript, or until this
 * arrives, the link simply opens `/search`. The panel's own code downloads on the link's first
 * hover, focus or touch, and a click opens it, in a React root of its own (the router is passed in).
 * Returns the detach function.
 */
export function attachSearch(header: HTMLElement, router: Router): () => void {
  const link = header.querySelector<HTMLAnchorElement>('a[data-search-trigger]');
  if (!link) return () => {};
  const controller = new AbortController();
  const { signal } = controller;
  let host: HTMLElement | null = null;
  let root: Root | null = null;
  let opened = 0;

  const preload = () => void loadDialog();
  const render = async (open: boolean) => {
    const { default: SearchDialog } = await loadDialog();
    if (signal.aborted) return;
    if (!root) {
      host = document.createElement('div');
      host.setAttribute('data-search-root', '');
      document.body.append(host);
      root = createRoot(host);
    }
    if (open) opened += 1;
    root.render(
      <SearchDialog
        key={opened}
        open={open}
        router={router}
        onOpenChange={(next) => void render(next)}
      />,
    );
  };

  link.setAttribute('aria-haspopup', 'dialog');
  for (const type of ['pointerenter', 'focus', 'touchstart'] as const) {
    link.addEventListener(type, preload, { once: true, passive: true, signal });
  }
  link.addEventListener(
    'click',
    (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      void render(true);
    },
    { signal },
  );
  return () => {
    controller.abort();
    link.removeAttribute('aria-haspopup');
    root?.unmount();
    host?.remove();
  };
}
