import axe from 'axe-core';

/**
 * The component-test accessibility check (jsdom). Colour contrast is not computable in jsdom, so
 * it is covered by the token contrast test and by @axe-core/playwright in the browser suites.
 */
export async function axeViolations(container: Element): Promise<string[]> {
  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  return results.violations.map(
    (violation) =>
      `${violation.id}: ${violation.help} (${violation.nodes.map((node) => node.target.join(' ')).join(', ')})`,
  );
}
