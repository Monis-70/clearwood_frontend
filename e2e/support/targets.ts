import type { Locator } from '@playwright/test';

/**
 * 14A (UX_AUDIT_14 F2–F4): a control's touch target, in CSS px: its drawn box, or the larger hit
 * area `cw-hit` grows around it (a transparent `::after`, 12A D68). RULES §8: at least 44 × 44.
 */
export async function hitArea(control: Locator): Promise<{ width: number; height: number }> {
  return control.evaluate((node) => {
    const box = node.getBoundingClientRect();
    const after = getComputedStyle(node, '::after');
    const grown = after.content !== 'none' && after.position === 'absolute';
    return {
      width: Math.round(Math.max(box.width, grown ? parseFloat(after.width) || 0 : 0)),
      height: Math.round(Math.max(box.height, grown ? parseFloat(after.height) || 0 : 0)),
    };
  });
}

/** Every control the locator matches that is smaller than 44 × 44, as "name w×h". */
export async function smallTargets(controls: Locator): Promise<string[]> {
  const small: string[] = [];
  for (const control of await controls.all()) {
    if (!(await control.isVisible())) continue;
    const { width, height } = await hitArea(control);
    if (width < 44 || height < 44) {
      const name = ((await control.getAttribute('aria-label')) ?? (await control.innerText()))
        .replace(/\s+/g, ' ')
        .trim();
      small.push(`${name} ${width}×${height}`);
    }
  }
  return small;
}
