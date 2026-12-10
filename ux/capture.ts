import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { devices, type Browser, type Page } from '@playwright/test';

import { signInByApi } from '../e2e/support/account';
import { WIDTHS } from '../e2e/support/guard';

import { layoutAudit } from './layout';

/**
 * 14A (Q1, Q3): one cell of the width matrix is a state of a route, a variant (signed out, signed
 * in, or without JavaScript) and one of RULES §8's twelve widths. Each cell writes a full-page
 * capture and its measurements under UX_OUT (git-ignored; .artifacts/ux-14a/ when unset, 14A's
 * record, which later captures never write into); `npm run ux:gallery` with the same UX_OUT turns
 * them into index.html. A cell already written is skipped, so a stopped run resumes.
 */
export const SITE = 'http://localhost:3201';
export const OUT = path.resolve(process.env.UX_OUT ?? path.join('.artifacts', 'ux-14a'));

/** 14C (B3): a direction's token file, injected over the page's own (`UX_DIRECTION=B`). */
const DIRECTION = process.env.UX_DIRECTION
  ? readFileSync(
      path.resolve('src', 'styles', 'directions', `${process.env.UX_DIRECTION.toLowerCase()}.css`),
      'utf8',
    )
  : null;

/**
 * 14C (B2, B3, B6): the ten states the design pass compares, each in one variant, at 390 and 1440
 * (`UX_SET=design`).
 */
const DESIGN_SET: Readonly<Record<string, Variant>> = {
  'home-cms': 'out',
  home: 'out',
  category: 'out',
  'pdp-made-to-order': 'out',
  'cart-lines': 'out',
  'checkout-review': 'out',
  'account-order-confirmed': 'in',
  'account-home': 'in',
  'help-article': 'out',
  'not-found': 'out',
};
const DESIGN_WIDTHS = [390, 1440] as const;

/** The states and variants a run captures: all, or `UX_ONLY=<regexp>`, or `UX_SET=design`. */
export function selection(state: State): { state: State; variants: readonly Variant[] } | null {
  const only = process.env.UX_ONLY ? new RegExp(process.env.UX_ONLY) : null;
  if (only && !only.test(state.id)) return null;
  if (process.env.UX_SET === 'design') {
    const variant = DESIGN_SET[state.id];
    return variant ? { state: { ...state, widths: DESIGN_WIDTHS }, variants: [variant] } : null;
  }
  return { state, variants: state.variants };
}

export type Variant = 'out' | 'in' | 'nojs';

export interface State {
  id: string;
  /** The route family, for the gallery's grouping. */
  route: string;
  variants: readonly Variant[];
  /** Signed in for every variant (the nojs variant too): the account's pages. */
  signedIn?: boolean;
  /** The path to open, or a setup that prepares the context and answers it. */
  path?: string;
  setup?: (page: Page, variant: Variant) => Promise<string>;
  /** With JavaScript, once the page has settled: opens a drawer or a dialog; false to skip. */
  open?: (page: Page) => Promise<boolean>;
  widths?: readonly number[];
}

const HEIGHTS: Record<number, number> = {
  320: 568,
  375: 667,
  390: 844,
  412: 915,
  480: 854,
  768: 1024,
  820: 1180,
  1024: 768,
  1280: 800,
  1366: 768,
  1440: 900,
  1920: 1080,
};
/** A phone's (or a tablet's) user agent up to 820 px, a desktop's from 1024. */
const PHONE_MAX = 820;
/** axe, the head and the page's words are read at these widths only. */
const DEEP_WIDTHS = new Set([390, 1440]);

const fileOf = (kind: 'data' | 'shots', state: string, variant: Variant, width: number) =>
  path.join(OUT, kind, variant, state, `${width}.${kind === 'data' ? 'json' : 'jpg'}`);

/* ------------------------------------------------------------ measured in the page */

/** Layout shifts without recent input, summed (CLS), from the first paint. */
export function watchShifts() {
  const holder = window as typeof window & { __cls?: number };
  holder.__cls = 0;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries() as (PerformanceEntry & {
      value: number;
      hadRecentInput: boolean;
    })[]) {
      if (!entry.hadRecentInput) holder.__cls = (holder.__cls ?? 0) + entry.value;
    }
  }).observe({ type: 'layout-shift', buffered: true });
}

/** Everything one cell measures (12A's audit, grown for 14A). Self-contained: runs in the page. */
export function audit(deep: boolean) {
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const vh = window.innerHeight;
  const visible = (node: Element) =>
    node.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const clean = (value: string | null | undefined, max = 120) =>
    (value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const nameOf = (node: Element) =>
    clean(
      node.getAttribute('aria-label') ?? (node as HTMLElement).innerText ?? node.textContent,
      80,
    );
  const where = (node: Element) =>
    node.closest('[role="dialog"]')
      ? 'dialog'
      : node.closest('header')
        ? 'header'
        : node.closest('footer')
          ? 'footer'
          : node.closest('main')
            ? 'main'
            : 'other';
  const describe = (node: Element) => {
    const id = node.id ? `#${node.id}` : '';
    const cls = (node.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 3);
    return `${node.tagName.toLowerCase()}${id}${cls.length ? `.${cls.join('.')}` : ''}`;
  };
  const hidden = (node: Element) =>
    Boolean(node.closest('[inert], [aria-hidden="true"], [hidden]')) || !visible(node);

  // The type scale at this width: each token resolved through its utility class.
  const tokens = [
    'display',
    'display-l',
    'display-m',
    'h1',
    'h2',
    'h3',
    'h4',
    'eyebrow',
    'body-lg',
    'body',
    'small',
    'caption',
    'micro',
  ];
  const probe = document.createElement('span');
  document.body.append(probe);
  const scale: Record<string, number> = {};
  for (const token of tokens) {
    probe.className = `text-${token}`;
    scale[token] = parseFloat(getComputedStyle(probe).fontSize);
  }
  probe.remove();
  const sizes = Object.values(scale);

  // Text: off the scale, under 12 px, clipped (by itself or a clipping ancestor).
  const offScale: Array<Record<string, unknown>> = [];
  const tiny: Array<Record<string, unknown>> = [];
  const clipped: Array<Record<string, unknown>> = [];
  const words = new Set<string>();
  const seen = new Set<string>();
  for (const node of document.body.querySelectorAll('*')) {
    if (node.closest('svg, script, style, noscript, template')) continue;
    const own = [...node.childNodes].some(
      (child) => child.nodeType === 3 && (child.textContent ?? '').trim(),
    );
    if (!own || hidden(node)) continue;
    const box = node.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) continue; // visually hidden (read out only)
    const style = getComputedStyle(node);
    const size = parseFloat(style.fontSize);
    const text = clean(node.textContent, 60);
    if (deep) words.add(clean(node.textContent, 240));
    if (size < 12 && !seen.has(`tiny|${size}|${describe(node)}`)) {
      seen.add(`tiny|${size}|${describe(node)}`);
      tiny.push({ size, text, where: where(node), el: describe(node) });
    }
    if (!sizes.some((token) => Math.abs(token - size) < 0.6)) {
      const key = `${size}|${describe(node)}`;
      if (!seen.has(key)) {
        seen.add(key);
        offScale.push({ size, text, where: where(node), el: describe(node) });
      }
    }
    const clamp = style.webkitLineClamp && style.webkitLineClamp !== 'none';
    const ellipsis = style.textOverflow === 'ellipsis';
    const cutX = /hidden|clip/.test(style.overflowX) && node.scrollWidth > node.clientWidth + 1;
    const cutY = /hidden|clip/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 1;
    let by: Element | null = null;
    for (let up = node.parentElement, depth = 0; up && depth < 8; up = up.parentElement) {
      depth += 1;
      const upStyle = getComputedStyle(up);
      if (/auto|scroll/.test(upStyle.overflowX) || /auto|scroll/.test(upStyle.overflowY)) break;
      if (/hidden|clip/.test(upStyle.overflowX) || /hidden|clip/.test(upStyle.overflowY)) {
        const outer = up.getBoundingClientRect();
        if (
          box.right > outer.right + 1 ||
          box.left < outer.left - 1 ||
          box.bottom > outer.bottom + 1 ||
          box.top < outer.top - 1
        )
          by = up;
        break;
      }
    }
    if (cutX || cutY || by) {
      clipped.push({
        text,
        el: describe(node),
        where: where(node),
        kind: ellipsis ? 'ellipsis' : clamp ? 'clamp' : 'cut',
        by: by ? describe(by) : null,
      });
    }
  }
  if (deep) {
    for (const node of document.querySelectorAll(
      '[aria-label], [placeholder], [title], img[alt]',
    )) {
      if (hidden(node)) continue;
      for (const name of ['aria-label', 'placeholder', 'title', 'alt']) {
        const value = clean(node.getAttribute(name), 240);
        if (value) words.add(`[${name}] ${value}`);
      }
    }
  }

  // Controls: their touch target (a `cw-hit` grown area counts), the primary ones in view.
  const controls = [
    ...document.querySelectorAll(
      'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]',
    ),
  ].filter((node) => !hidden(node));
  const small: Array<Record<string, unknown>> = [];
  let primaries = 0;
  for (const node of controls) {
    const drawn = node.getBoundingClientRect();
    if (drawn.width <= 2 || drawn.height <= 2) continue;
    const after = getComputedStyle(node, '::after');
    const grown = after.content !== 'none' && after.position === 'absolute';
    const width = Math.max(drawn.width, grown ? parseFloat(after.width) || 0 : 0);
    const height = Math.max(drawn.height, grown ? parseFloat(after.height) || 0 : 0);
    const style = getComputedStyle(node);
    const parentText = clean(node.parentElement?.textContent, 400);
    const inline =
      node.tagName === 'A' &&
      style.display === 'inline' &&
      parentText.length > nameOf(node).length + 12;
    const input = node as HTMLInputElement;
    const choice = input.type === 'checkbox' || input.type === 'radio';
    // Half a pixel of tolerance: a 44 px control often measures 43.99 after sub-pixel layout.
    if ((width < 43.5 || height < 43.5) && !inline && !choice) {
      small.push({
        tag: node.tagName.toLowerCase(),
        text: nameOf(node),
        w: Math.round(width),
        h: Math.round(height),
        where: where(node),
      });
    }
    const primary = /\bbg-action\b/.test(node.getAttribute('class') ?? '');
    if (primary && drawn.top < vh && drawn.bottom > 0) primaries += 1;
  }

  const fields = [...document.querySelectorAll('input:not([type="hidden"]), select, textarea')]
    .filter((node) => !hidden(node))
    .map((node) => {
      const field = node as HTMLInputElement;
      return {
        name: field.name,
        type: field.type,
        label: clean(field.labels?.[0]?.textContent ?? field.getAttribute('aria-label'), 60),
        autocomplete: field.getAttribute('autocomplete'),
        inputmode: field.getAttribute('inputmode'),
        maxlength: field.getAttribute('maxlength'),
        required: field.required,
        invalid: field.getAttribute('aria-invalid'),
      };
    });

  const images = [...document.images]
    .filter((image) => !hidden(image))
    .map((image) => {
      const box = image.getBoundingClientRect();
      const fit = getComputedStyle(image).objectFit;
      const natural =
        image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : null;
      const shown = box.height ? box.width / box.height : null;
      return {
        alt: image.getAttribute('alt'),
        stretched:
          fit === 'fill' && natural && shown ? Math.abs(natural / shown - 1) > 0.03 : false,
        box: `${Math.round(box.width)}x${Math.round(box.height)}`,
      };
    });

  const headings = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')]
    .filter((node) => !hidden(node))
    .map((node) => Number(node.tagName.slice(1)));
  const skips = headings.filter(
    (level, index) => index > 0 && level > (headings[index - 1] ?? level) + 1,
  );

  // Words a shopper must never read: raw values, codes and backend text.
  const body = document.body.innerText;
  const raw = [
    /\bundefined\b/,
    /\bNaN\b/,
    /\[object [A-Za-z]+\]/,
    /\b(?:INTERNAL_ERROR|RATE_LIMITED|NOT_FOUND|VALIDATION_ERROR|UNEXPECTED_RESPONSE)\b/,
    /raw backend text/i,
    /\b(?:TypeError|ReferenceError|SyntaxError)\b/,
    /\bnull\b/,
  ]
    .map((pattern) => pattern.exec(body)?.[0])
    .filter((found): found is string => Boolean(found));
  const prices = [...new Set(body.match(/₹\s?[\d,]+(?:\.\d+)?/g) ?? [])];
  const badPrices = prices.filter(
    (price) => !/^₹(?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3})(?:\.\d{2})?$/.test(price),
  );
  const currency = [...new Set(body.match(/\b(?:Rs\.?|INR)\s?\d/g) ?? [])];
  const dates = [
    ...new Set(
      body.match(
        /\b\d{1,2}\s(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s\d{4}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s\d{1,2},\s\d{4}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g,
      ) ?? [],
    ),
  ];

  const header = document.querySelector('header');
  const footer = document.querySelector('footer');
  const fab = document.querySelector('[data-whatsapp-button]');
  return {
    overflow: doc.scrollWidth - vw,
    height: doc.scrollHeight,
    scale,
    offScale,
    tiny,
    clipped,
    small,
    primaries,
    fields,
    images,
    h1: [...document.querySelectorAll('h1')].filter((node) => !hidden(node)).map(nameOf),
    headingSkips: skips.length,
    landmarks: {
      main: document.querySelectorAll('main').length,
      header: Boolean(header),
      footer: Boolean(footer),
    },
    raw,
    prices,
    badPrices,
    currency,
    dates,
    textLength: clean(document.querySelector('main')?.textContent, 100_000).length,
    cls: (window as typeof window & { __cls?: number }).__cls ?? null,
    header: header ? Math.round(header.getBoundingClientRect().height) : null,
    footerLinks: footer ? footer.querySelectorAll('a[href]').length : null,
    fab: Boolean(fab && visible(fab)),
    words: deep ? [...words] : [],
  };
}

/**
 * Controls whose centre another element covers, at the top or the bottom of the page, where no
 * scroll can move them out from under it: the top half of the first screen, the bottom half of the
 * last (or anywhere on a page that does not scroll).
 */
export function coveredNow(at: 'top' | 'bottom') {
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const vh = window.innerHeight;
  const scrolls = doc.scrollHeight > vh + 1;
  const describe = (node: Element) => {
    const id = node.id ? `#${node.id}` : '';
    const cls = (node.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 3);
    return `${node.tagName.toLowerCase()}${id}${cls.length ? `.${cls.join('.')}` : ''}`;
  };
  const found: Array<Record<string, string>> = [];
  const controls = document.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]',
  );
  // 14C (D109): a control clipped out of sight (an ancestor with a clip-path, or a ≤ 1 px box that
  // hides its overflow: the listing rail's "Show N products" until it has focus) is not covered.
  const clippedAway = (node: Element) => {
    for (let up: Element | null = node; up && up !== document.body; up = up.parentElement) {
      const style = getComputedStyle(up);
      if (style.clipPath && style.clipPath !== 'none') return true;
      const rect = up.getBoundingClientRect();
      if ((rect.width <= 1 || rect.height <= 1) && /hidden|clip/.test(style.overflow)) return true;
    }
    return false;
  };
  for (const node of controls) {
    if (node.closest('[inert], [aria-hidden="true"]')) continue;
    if (!node.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    if (clippedAway(node)) continue;
    const box = node.getBoundingClientRect();
    if (box.width < 4 || box.height < 4) continue;
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
    if (scrolls && (at === 'top' ? y > vh / 2 : y < vh / 2)) continue;
    const top = document.elementFromPoint(x, y);
    if (!top || top === node || node.contains(top) || top.contains(node)) continue;
    const field = node as HTMLInputElement;
    if (field.labels && [...field.labels].some((label) => label.contains(top))) continue;
    if (node.closest('label')?.contains(top)) continue;
    found.push({
      control: `${describe(node)} "${(node.getAttribute('aria-label') ?? node.textContent ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 50)}"`,
      by: describe(top),
      at,
    });
  }
  return found;
}

/** The head as a crawler reads it, and what the page shows beside it (Q5). */
export function headData() {
  const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim();
  const content = (selector: string) =>
    document.querySelector(selector)?.getAttribute('content') ?? null;
  const metas: Record<string, string> = {};
  for (const meta of document.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')) {
    const key = meta.getAttribute('property') ?? meta.getAttribute('name') ?? '';
    metas[key] = metas[key]
      ? `${metas[key]} | ${meta.getAttribute('content')}`
      : (meta.getAttribute('content') ?? '');
  }
  const jsonLd = [...document.querySelectorAll('script[type="application/ld+json"]')].map(
    (script) => {
      try {
        return JSON.parse(script.textContent ?? '') as unknown;
      } catch {
        return { invalid: (script.textContent ?? '').slice(0, 200) };
      }
    },
  );
  const crumbs = [
    ...document.querySelectorAll(
      'nav[aria-label="Breadcrumb"] li, nav[aria-label="breadcrumb"] li',
    ),
  ].map((item) => ({
    name: clean(item.textContent),
    href: item.querySelector('a')?.getAttribute('href') ?? null,
  }));
  return {
    title: document.title,
    titles: document.querySelectorAll('title').length,
    description: content('meta[name="description"]'),
    descriptions: document.querySelectorAll('meta[name="description"]').length,
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
    robots: content('meta[name="robots"]'),
    lang: document.documentElement.lang,
    metas,
    jsonLd,
    h1: [...document.querySelectorAll('h1')].map((node) => clean(node.textContent)),
    crumbs,
  };
}

/* ------------------------------------------------------------ the capture loop */

/**
 * Loads lazy images down the page, then returns to the top. The pauses are the runner's: in a
 * context without JavaScript the page's timers never fire (an in-page `setTimeout` would hang).
 */
async function settle(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight).catch(() => 0);
  for (let top = 0; top < height; top += 600) {
    await page.evaluate((y) => window.scrollTo(0, y), top).catch(() => undefined);
    await page.waitForTimeout(40);
  }
  await page.evaluate(() => window.scrollTo(0, 0)).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready.then(() => true)).catch(() => undefined);
  await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => undefined);
}

async function axeOf(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact ?? null,
    nodes: violation.nodes.length,
    targets: violation.nodes.slice(0, 4).map((node) => node.target.join(' ')),
  }));
}

function writeCell(state: State, variant: Variant, width: number, data: Record<string, unknown>) {
  const file = fileOf('data', state.id, variant, width);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(
    file,
    JSON.stringify({ state: state.id, route: state.route, variant, width, ...data }, null, 1),
  );
}

/** Captures one state in one variant at each of its widths (a phone context, then a desktop one). */
export async function captureState(browser: Browser, state: State, variant: Variant) {
  const widths = state.widths ?? WIDTHS;
  const redo = process.env.UX_REDO ? new RegExp(process.env.UX_REDO) : null;
  const signedIn = variant === 'in' || (variant === 'nojs' && state.signedIn === true);
  for (const phone of [true, false]) {
    const todo = widths.filter(
      (width) =>
        (phone ? width <= PHONE_MAX : width > PHONE_MAX) &&
        (Boolean(redo?.test(state.id)) || !existsSync(fileOf('data', state.id, variant, width))),
    );
    const first = todo[0];
    if (first === undefined) continue;
    const context = await browser.newContext({
      ...(phone ? devices['Pixel 7'] : devices['Desktop Edge']),
      viewport: { width: first, height: HEIGHTS[first] ?? 900 },
      deviceScaleFactor: 1,
      javaScriptEnabled: variant !== 'nojs',
      baseURL: SITE,
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    await context.addInitScript(watchShifts);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text().slice(0, 200));
    });
    page.on('pageerror', (error) => errors.push(`pageerror: ${String(error).slice(0, 200)}`));
    try {
      if (signedIn) await signInByApi(page);
      const target = state.setup ? await state.setup(page, variant) : (state.path ?? '/');
      for (const width of todo) {
        await page.setViewportSize({ width, height: HEIGHTS[width] ?? 900 });
        errors.length = 0;
        const response = await page.goto(target, { waitUntil: 'load' });
        if (DIRECTION) await page.addStyleTag({ content: DIRECTION });
        await settle(page);
        if (state.open && variant !== 'nojs' && !(await state.open(page))) {
          writeCell(state, variant, width, { skipped: 'not at this width' });
          continue;
        }
        const deep = DEEP_WIDTHS.has(width);
        const measured = await page.evaluate(audit, deep);
        const layout = await page.evaluate(layoutAudit);
        const covered = await page.evaluate(coveredNow, 'top' as const);
        if (!state.open) {
          await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
          await page.waitForTimeout(150);
          covered.push(...(await page.evaluate(coveredNow, 'bottom' as const)));
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        // axe runs on timers, which never fire without JavaScript: the JS variant's run covers
        // the same server-rendered page.
        const axe = deep && variant !== 'nojs' ? await axeOf(page) : null;
        const head = deep ? await page.evaluate(headData) : null;
        const shot = fileOf('shots', state.id, variant, width);
        mkdirSync(path.dirname(shot), { recursive: true });
        await page.screenshot({
          path: shot,
          type: 'jpeg',
          quality: 50,
          fullPage: !state.open,
          animations: 'disabled',
        });
        const final = new URL(page.url());
        writeCell(state, variant, width, {
          path: target,
          url: final.pathname + final.search,
          status: response?.status() ?? null,
          // 14C: a dialog was opened over the page (its h1 is behind inert content by design).
          opened: Boolean(state.open) && variant !== 'nojs',
          errors: [...errors],
          ...measured,
          layout,
          covered,
          axe,
          head,
        });
      }
    } catch (error) {
      for (const width of todo) {
        if (!existsSync(fileOf('data', state.id, variant, width)))
          writeCell(state, variant, width, { failed: String(error).slice(0, 400) });
      }
    } finally {
      await context.close();
    }
  }
}
