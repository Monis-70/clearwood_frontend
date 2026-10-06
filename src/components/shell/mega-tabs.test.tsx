import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { axeViolations } from '@/tests/axe';

import { MegaTabs } from './mega-tabs';

const GROUPS = ['Sofas', 'Chairs', 'Tables'];

function renderTabs() {
  return render(
    <nav aria-label="Main">
      <MegaTabs
        label="Furnitures"
        lead={<a href="#all">All products</a>}
        tabs={GROUPS.map((label) => ({ id: label, label }))}
        panes={GROUPS.map((label) => (
          <a key={label} href={`#${label.toLowerCase()}`}>
            {label} link
          </a>
        ))}
      />
    </nav>,
  );
}

describe('MegaTabs (03B T2)', () => {
  it('shows one pane at a time and exposes vertical tabs', async () => {
    const { container } = renderTabs();
    expect(screen.getByRole('tablist', { name: 'Furnitures' })).toHaveAttribute(
      'aria-orientation',
      'vertical',
    );
    expect(screen.getByRole('tab', { name: 'Sofas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Sofas link');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('moves with the arrows, Home and End, and Tab enters the active pane', async () => {
    const user = userEvent.setup();
    renderTabs();
    await user.click(screen.getByRole('tab', { name: 'Sofas' }));
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('tab', { name: 'Chairs' })).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Chairs link');
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Tables' })).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('tab', { name: 'Sofas' })).toHaveFocus();
    await user.keyboard('{ArrowUp}{Home}');
    expect(screen.getByRole('tab', { name: 'Sofas' })).toHaveAttribute('aria-selected', 'true');
    await user.tab();
    expect(screen.getByRole('link', { name: 'Sofas link' })).toHaveFocus();
  });
});
