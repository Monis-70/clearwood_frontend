import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { NavigationNode } from '@shared/types/catalog';

import type { Banner, Store } from '@/lib/data/content';
import { toNavEntries } from '@/lib/navigation';
import { axeViolations } from '@/tests/axe';
import { cardImage, source } from '@/tests/fixtures/media';

import { FooterBanner, FooterColumn, FooterStores, footerStores } from './footer';

const node = (overrides: Partial<NavigationNode>): NavigationNode => ({
  id: 'item',
  label: 'Item',
  type: 'URL',
  position: 0,
  isHighlighted: false,
  badgeText: null,
  badgeColor: null,
  url: null,
  categorySlug: null,
  collectionSlug: null,
  leadFormKey: null,
  iconMediaId: null,
  icon: null,
  menuColumn: null,
  openInNewTab: false,
  children: [],
  ...overrides,
});

const panelImage = () =>
  cardImage({
    width: 1200,
    height: 800,
    sources: [source('LARGE', 'WEBP', 1024, 683), source('LARGE', 'JPEG', 1024, 683)],
  });

const banner = (overrides: Partial<Banner> = {}): Banner => ({
  id: 'banner-1',
  placement: 'FOOTER',
  media: panelImage(),
  mobileMedia: null,
  altText: 'A workbench',
  headline: 'Visit the workshop',
  subheadline: 'See a piece being made.',
  ctaLabel: 'Book a visit',
  ctaUrl: '/contact-us',
  ctaStyle: 'PRIMARY',
  backgroundHex: null,
  textHex: null,
  ...overrides,
});

const store = (id: string, overrides: Partial<Store> = {}): Store => ({
  id,
  name: `Store ${id}`,
  slug: `store-${id}`,
  addressLine1: null,
  addressLine2: null,
  city: 'City',
  state: null,
  pincode: null,
  phone: null,
  email: null,
  mapsUrl: null,
  isFlagship: false,
  position: 0,
  images: [],
  openingHours: [],
  ...overrides,
});

describe('footer menu items (tel: and mailto:)', () => {
  it('render as working links in place, even when the admin ticked "open in new tab"', () => {
    const links = toNavEntries([
      node({ id: 'call', label: 'Call us', url: 'tel:+910000000000', openInNewTab: true }),
      node({ id: 'mail', label: 'Write to us', url: 'mailto:care@example.test', position: 1 }),
      node({
        id: 'out',
        label: 'Blog',
        url: 'https://example.test/blog',
        position: 2,
        openInNewTab: true,
      }),
    ]);
    render(<FooterColumn column={{ id: 'care', title: 'Customer care', links }} />);

    const call = screen.getAllByRole('link', { name: 'Call us' })[0];
    expect(call).toHaveAttribute('href', 'tel:+910000000000');
    expect(call).not.toHaveAttribute('target');
    const mail = screen.getAllByRole('link', { name: 'Write to us' })[0];
    expect(mail).toHaveAttribute('href', 'mailto:care@example.test');
    expect(mail).not.toHaveAttribute('target');
    // An ordinary external item keeps the admin's choice.
    expect(screen.getAllByRole('link', { name: 'Blog' })[0]).toHaveAttribute('target', '_blank');
  });
});

describe('FooterBanner', () => {
  it('renders the image, headline, subheadline and button, the image linking to the same place', async () => {
    const { container } = render(<FooterBanner banner={banner()} />);
    expect(screen.getByText('Visit the workshop')).toBeInTheDocument();
    expect(screen.getByText('See a piece being made.')).toBeInTheDocument();
    const button = screen.getByRole('link', { name: 'Book a visit' });
    expect(button).toHaveAttribute('href', '/contact-us');
    expect(button.className).toContain('bg-action');
    // The image link is a mouse convenience: hidden from assistive technology and the tab order.
    const imageLink = container.querySelector('a[aria-hidden="true"]');
    expect(imageLink).toHaveAttribute('href', '/contact-us');
    expect(imageLink).toHaveAttribute('tabindex', '-1');
    expect(imageLink?.querySelector('img')).not.toBeNull();
    expect(await axeViolations(container)).toEqual([]);
  });

  it('maps SECONDARY and LINK onto the secondary and tertiary buttons', () => {
    const { rerender } = render(<FooterBanner banner={banner({ ctaStyle: 'SECONDARY' })} />);
    expect(screen.getByRole('link', { name: 'Book a visit' }).className).toContain('border-ink');
    rerender(<FooterBanner banner={banner({ ctaStyle: 'LINK' })} />);
    const link = screen.getByRole('link', { name: 'Book a visit' });
    expect(link.className).toContain('text-action');
    expect(link.className).toContain('underline');
  });

  it('a tel: or mailto: button opens the phone or mail app in place', () => {
    const { rerender } = render(<FooterBanner banner={banner({ ctaUrl: 'tel:+910000000000' })} />);
    const call = screen.getByRole('link', { name: 'Book a visit' });
    expect(call).toHaveAttribute('href', 'tel:+910000000000');
    expect(call).not.toHaveAttribute('target');
    rerender(<FooterBanner banner={banner({ ctaUrl: 'mailto:care@example.test' })} />);
    const mail = screen.getByRole('link', { name: 'Book a visit' });
    expect(mail).toHaveAttribute('href', 'mailto:care@example.test');
    expect(mail).not.toHaveAttribute('target');
  });

  it('uses the admin colours only when they reach AA, and draws the button in them', () => {
    const { container, rerender } = render(
      <FooterBanner banner={banner({ backgroundHex: '#1E1A16', textHex: '#FFFFFF' })} />,
    );
    const panel = screen.getByText('Visit the workshop').parentElement as HTMLElement;
    expect(panel).toHaveStyle({ backgroundColor: '#1e1a16', color: '#ffffff' });
    expect(panel.style.getPropertyValue('--cw-panel-fg')).toBe('#ffffff');
    expect(screen.getByRole('link', { name: 'Book a visit' }).className).toContain(
      'bg-(--cw-panel-fg)',
    );

    rerender(<FooterBanner banner={banner({ backgroundHex: '#FAF7F2', textHex: '#EBE3D9' })} />);
    const fallback = screen.getByText('Visit the workshop').parentElement as HTMLElement;
    expect(fallback.style.backgroundColor).toBe('');
    expect(fallback.style.getPropertyValue('--cw-panel-fg')).toBe('');
    expect(fallback.className).toContain('bg-oat');
    expect(container.querySelector('[data-footer-banner]')).not.toBeNull();
  });

  it('renders nothing for empty fields: no button without a usable link, no image without media', () => {
    const { container, rerender } = render(
      <FooterBanner banner={banner({ subheadline: '  ', ctaUrl: 'javascript:alert(1)' })} />,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(container.querySelectorAll('p')).toHaveLength(1);

    rerender(<FooterBanner banner={banner({ media: null })} />);
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByRole('link', { name: 'Book a visit' })).toBeInTheDocument();

    rerender(
      <FooterBanner
        banner={banner({ media: null, headline: null, subheadline: null, ctaLabel: null })}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows an image-only banner across the full width, unlinked', () => {
    const { container } = render(
      <FooterBanner banner={banner({ headline: null, subheadline: null, ctaLabel: null })} />,
    );
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')?.getAttribute('sizes')).toContain('1360px');
  });
});

describe('FooterStores', () => {
  it('puts the flagship first, keeps the API order, and shows at most three', () => {
    const stores = [
      store('a'),
      store('b'),
      store('c', { isFlagship: true }),
      store('d'),
      store('e'),
    ];
    expect(footerStores(stores).visible.map((item) => item.id)).toEqual(['c', 'a', 'b']);
    expect(footerStores(stores).more).toBe(2);

    render(<FooterStores stores={stores} moreHref={null} />);
    const list = screen.getByRole('list');
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(within(list).getAllByRole('listitem')[0]).toHaveTextContent('Store c');
    expect(screen.getByText('+2 more showrooms')).toBeInTheDocument();
    // Without a store page the remainder is named, not linked.
    expect(screen.queryByRole('link', { name: /more showroom/ })).toBeNull();
  });

  it('links the remainder once a store page exists, and says nothing when all fit', () => {
    const { rerender } = render(
      <FooterStores stores={[store('a'), store('b'), store('c'), store('d')]} moreHref="/stores" />,
    );
    expect(screen.getByRole('link', { name: '+1 more showroom' })).toHaveAttribute(
      'href',
      '/stores',
    );

    rerender(<FooterStores stores={[store('a'), store('b')]} moreHref="/stores" />);
    expect(screen.queryByText(/more showroom/)).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
