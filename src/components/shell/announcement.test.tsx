import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { Announcement } from '@/lib/data/content';

import { AnnouncementBar } from './announcement';

const announcement = (overrides: Partial<Announcement> = {}): Announcement => ({
  id: 'announcement-1',
  message: 'The workshop is open on Sunday',
  linkUrl: null,
  linkLabel: 'Call us',
  backgroundHex: null,
  textHex: null,
  isDismissible: false,
  ...overrides,
});

describe('AnnouncementBar links', () => {
  it.each([
    ['tel:+910000000000', 'tel:+910000000000'],
    ['mailto:care@example.test', 'mailto:care@example.test'],
  ])('renders %s as a working link in place', (linkUrl, href) => {
    render(<AnnouncementBar announcement={announcement({ linkUrl })} />);
    const link = screen.getByRole('link', { name: 'Call us' });
    expect(link).toHaveAttribute('href', href);
    expect(link).not.toHaveAttribute('target');
  });

  it('drops a link safeHref refuses', () => {
    render(<AnnouncementBar announcement={announcement({ linkUrl: 'javascript:alert(1)' })} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('The workshop is open on Sunday')).toBeInTheDocument();
  });
});
