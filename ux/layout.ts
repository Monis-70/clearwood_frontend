/**
 * 14C (B2): the grid, measured in the page so it stays true (DESIGN_AUDIT_14C; `npm run ux:check`
 * fails on what it finds). Self-contained: Playwright serialises it into the page.
 *
 * - edges: the content edges of main's sections (each section's container). Sections side by side
 *   on one page share one left edge, and a section's "View all" ends on its content's right edge.
 * - holes: a designed set (a CMS block's tiles, or any `[data-set]`) whose row leaves tracks or
 *   width empty. Product grids, forms and scrolling rails are not sets.
 * - dead: in a grid of product cards, the space between one row's last words and the next row's
 *   images beyond the grid's own row gap (reserved lines left empty).
 * - measure: paragraphs in main (16 px text and up) whose widest line runs past 70 ch: 68
 *   characters in the CSS `ch` unit DESIGN_LANGUAGE §2.1 and the code measure text in (`--cw-prose`,
 *   `max-w-[68ch]`), with 2 for rounding. (The first 14C capture counted average characters.)
 * - fill: a product photo shown whole (`contain`) that fills under 70 % of its frame.
 * - fab: what the WhatsApp button covers on the first screen.
 */
export function layoutAudit() {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const round = (value: number) => Math.round(value);
  const shown = (node: Element) =>
    !node.closest('[inert], [aria-hidden="true"], [hidden]') &&
    node.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const name = (node: Element) => {
    const holder = node.closest('[data-set], [data-block], section[id], section');
    const tag = holder
      ? (holder.getAttribute('data-set') ??
        holder.getAttribute('data-block') ??
        holder.getAttribute('aria-label') ??
        holder.id ??
        'section')
      : node.tagName.toLowerCase();
    return tag || 'section';
  };
  const words = (node: Element | null | undefined, max = 50) =>
    (node?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const main = document.querySelector('main');
  if (!main) return null;

  // Containers: §2.1's gutter-padded, centred wrapper (Container), outermost ones in main.
  const isContainer = (node: Element) =>
    (node.getAttribute('class') ?? '').includes('px-(--cw-gutter)');
  const containers = [...main.querySelectorAll('*')].filter(
    (node) =>
      isContainer(node) &&
      shown(node) &&
      !node.parentElement?.closest('[class*="px-(--cw-gutter)"]'),
  );
  const contentOf = (node: Element) => {
    const box = node.getBoundingClientRect();
    const style = getComputedStyle(node);
    return {
      left: box.left + parseFloat(style.paddingLeft),
      right: box.right - parseFloat(style.paddingRight),
    };
  };

  const sections = containers.map((node) => ({ node, ...contentOf(node), section: name(node) }));
  const lefts: number[] = [];
  for (const section of sections)
    if (!lefts.some((left) => Math.abs(left - section.left) <= 1)) lefts.push(section.left);

  // A section header's action ("View all", "All questions") ends where the content below ends.
  const actions: Array<Record<string, unknown>> = [];
  for (const section of sections) {
    const header = section.node.firstElementChild;
    if (!header || section.node.children.length < 2) continue;
    const heading = header.querySelector('h2');
    const action = header.lastElementChild;
    if (
      !heading ||
      !action ||
      action.contains(heading) ||
      (!action.querySelector('a, button') && !action.matches('a, button'))
    )
      continue;
    let right = 0;
    for (const child of [...section.node.children].slice(1))
      if (shown(child)) right = Math.max(right, child.getBoundingClientRect().right);
    const end = action.getBoundingClientRect().right;
    // A header that wraps puts the action under the heading: it then starts on the left edge.
    const wrapped =
      action.getBoundingClientRect().top >= heading.getBoundingClientRect().bottom - 1;
    if (!wrapped && right > 0 && Math.abs(end - right) > 1)
      actions.push({
        section: section.section,
        action: words(action),
        end: round(end),
        content: round(right),
      });
  }

  // Sets: grids and lists of tiles whose rows must be full. A rail that scrolls is never one; a
  // rail too short to scroll is (its tiles stop short of the edge).
  const holes: Array<Record<string, unknown>> = [];
  const candidates = new Set<Element>([
    ...main.querySelectorAll('[data-set]'),
    ...[...main.querySelectorAll('[data-block] *')].filter((node) => {
      const display = getComputedStyle(node).display;
      return display === 'grid' || (/^(ul|ol)$/i.test(node.tagName) && display === 'flex');
    }),
  ]);
  for (const set of candidates) {
    if (!shown(set) || set.querySelector('[data-product-card], input, select, textarea')) continue;
    const style = getComputedStyle(set);
    if (set.scrollWidth > set.clientWidth + 1) continue;
    const items = [...set.children].filter(
      (child) => shown(child) && child.getBoundingClientRect().width > 0,
    );
    // Dots, chips and other small marks are not tiles.
    if (items.length === 0 || items.every((item) => item.getBoundingClientRect().width < 64))
      continue;
    const tracks =
      style.display === 'grid'
        ? style.gridTemplateColumns.split(' ').filter((track) => parseFloat(track) > 0).length
        : 0;
    if (style.display === 'grid' && tracks < 2) continue;
    const box = set.getBoundingClientRect();
    const inner = box.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    // A row is the items whose boxes overlap vertically: items centred in their row (an image
    // beside its text) start at different heights but share it.
    const rows: Array<{ bottom: number; rects: DOMRect[] }> = [];
    for (const rect of items
      .map((item) => item.getBoundingClientRect())
      .sort((a, b) => a.top - b.top)) {
      const row = rows.find((candidate) => rect.top < candidate.bottom - 1);
      if (row) {
        row.rects.push(rect);
        row.bottom = Math.max(row.bottom, rect.bottom);
      } else rows.push({ bottom: rect.bottom, rects: [rect] });
    }
    for (const [index, { rects: row }] of rows.entries()) {
      const span =
        Math.max(...row.map((rect) => rect.right)) - Math.min(...row.map((rect) => rect.left));
      // Measured, not counted: a tile may span several tracks.
      const empty = 1 - span / inner;
      if (empty > 0.04)
        holes.push({
          set: name(set),
          items: items.length,
          tracks: tracks || null,
          row: index + 1,
          empty: Math.round(empty * 100) / 100,
        });
    }
  }

  // Card grids: the space between a row's last words and the next row, beyond the row gap.
  const dead: Array<Record<string, unknown>> = [];
  const grids = new Set(
    [...main.querySelectorAll('[data-product-card]')]
      .map((card) => card.closest('ul, ol, div[class*="grid"]'))
      .filter(
        (grid): grid is Element =>
          Boolean(grid) && getComputedStyle(grid as Element).display === 'grid',
      ),
  );
  const textBottom = (card: Element) => {
    let bottom = 0;
    for (const node of card.querySelectorAll('*')) {
      if (!shown(node)) continue;
      if (node.matches('.cw-card-media, .cw-swatch, [class*="cw-swatch"] li')) {
        bottom = Math.max(bottom, node.getBoundingClientRect().bottom);
        continue;
      }
      for (const child of node.childNodes) {
        if (child.nodeType !== 3 || !(child.textContent ?? '').trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(child);
        for (const rect of range.getClientRects())
          if (rect.height > 0) bottom = Math.max(bottom, rect.bottom);
      }
    }
    return bottom;
  };
  for (const grid of grids) {
    const cards = [...grid.children].filter(shown);
    const rows = new Map<number, Element[]>();
    for (const card of cards) {
      const top = card.getBoundingClientRect().top;
      const key = [...rows.keys()].find((value) => Math.abs(value - top) <= 2) ?? top;
      rows.set(key, [...(rows.get(key) ?? []), card]);
    }
    const tops = [...rows.keys()].sort((a, b) => a - b);
    // The designed row gap: the grid's own, or the rhythm token when the gap is the cards'
    // bottom padding (14C: a grid `row-gap` also opens between each card's subgrid rows).
    const gridStyle = getComputedStyle(grid);
    const gap = Math.max(
      parseFloat(gridStyle.rowGap) || 0,
      parseFloat(gridStyle.getPropertyValue('--cw-grid-row-gap')) || 0,
    );
    let worst = 0;
    for (let index = 0; index + 1 < tops.length; index += 1) {
      const row = rows.get(tops[index] as number) ?? [];
      const words = Math.max(...row.map(textBottom));
      worst = Math.max(worst, (tops[index + 1] as number) - words - gap);
    }
    if (tops.length > 1 && worst > 12)
      dead.push({ grid: name(grid), rows: tops.length, gap: round(gap), dead: round(worst) });
  }

  // Line length: the widest line of a wrapped paragraph, in its own font's characters.
  const measure: Array<Record<string, unknown>> = [];
  const canvas = document.createElement('canvas').getContext('2d');
  for (const node of main.querySelectorAll('p, li, dd, blockquote')) {
    if (!shown(node) || node.querySelector('p, li, ul, ol, div')) continue;
    const style = getComputedStyle(node);
    const size = parseFloat(style.fontSize);
    const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (size < 16 || text.length < 80 || !canvas) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter((rect) => rect.width > 0);
    if (lines.length < 2) continue;
    canvas.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const chars = Math.max(...lines.map((rect) => rect.width)) / canvas.measureText('0').width;
    if (chars > 70) measure.push({ text: text.slice(0, 50), chars: round(chars), size });
  }

  // Product photos shown whole (contain) that leave most of their frame empty.
  const fill: Array<Record<string, unknown>> = [];
  for (const image of main.querySelectorAll<HTMLImageElement>(
    '[data-gallery] img, [class*="aspect-[4/3]"] img',
  )) {
    if (!shown(image) || !image.naturalWidth || !image.naturalHeight) continue;
    if (getComputedStyle(image).objectFit !== 'contain') continue;
    const box = image.getBoundingClientRect();
    if (box.width < 120 || box.height < 120) continue;
    const natural = image.naturalWidth / image.naturalHeight;
    const frame = box.width / box.height;
    const share = Math.min(natural / frame, frame / natural);
    if (share < 0.7)
      fill.push({
        alt: (image.getAttribute('alt') ?? '').slice(0, 40),
        box: `${round(box.width)}x${round(box.height)}`,
        share: Math.round(share * 100) / 100,
      });
  }

  // The WhatsApp button on the first screen: the words and controls under it.
  const fabNode = document.querySelector('[data-whatsapp-button]');
  const fab: Array<Record<string, unknown>> = [];
  if (fabNode && shown(fabNode) && window.scrollY === 0) {
    const area = fabNode.getBoundingClientRect();
    for (const node of document.body.querySelectorAll('*')) {
      if (fabNode.contains(node) || node.contains(fabNode) || !shown(node)) continue;
      const own = [...node.childNodes].some(
        (child) => child.nodeType === 3 && (child.textContent ?? '').trim(),
      );
      if (!own && !node.matches('a[href], button, input, select, textarea')) continue;
      const rect = node.getBoundingClientRect();
      if (rect.bottom > vh || rect.top < 0) continue;
      const x = Math.min(rect.right, area.right) - Math.max(rect.left, area.left);
      const y = Math.min(rect.bottom, area.bottom) - Math.max(rect.top, area.top);
      if (x > 2 && y > 2) fab.push({ text: words(node, 40), tag: node.tagName.toLowerCase() });
    }
  }

  return {
    viewport: vw,
    edges: sections.map((section) => ({
      section: section.section,
      left: round(section.left),
      right: round(section.right),
    })),
    lefts: lefts.map(round).sort((a, b) => a - b),
    actions,
    holes,
    dead,
    measure,
    fill,
    fab: fab.slice(0, 8),
  };
}
