import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { LiveRegion } from '@/components/layout/a11y';
import { axeViolations } from '@/tests/axe';

import { Badge, Chip, StatusPill } from './badge';
import { Button, IconButton, buttonClasses } from './button';
import { Accordion, Skeleton } from './display';
import { Checkbox, Radio, Select, TextArea, TextField } from './field';
import { Icon } from './icon';
import { Dialog, Drawer } from './overlay';
import { Price } from './price';
import { Toaster, toast } from './toast';

describe('Button', () => {
  it('renders every variant and size accessibly', async () => {
    const { container } = render(
      <main>
        {(['primary', 'secondary', 'tertiary', 'quiet', 'destructive'] as const).map((variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ))}
        <Button size="compact">Compact</Button>
        <Button size="chip">Chip</Button>
        <IconButton label="Search">
          <Icon icon={Search} />
        </IconButton>
      </main>,
    );
    expect(await axeViolations(container)).toEqual([]);
    expect(screen.getByRole('button', { name: 'Search' })).toHaveClass('size-11');
    expect(buttonClasses({ variant: 'primary' })).toContain('bg-action');
  });

  it('keeps a loading button focusable, busy and inert', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Send
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Send' });
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('explains an aria-disabled button instead of acting', async () => {
    const onClick = vi.fn();
    render(
      <>
        <LiveRegion />
        <Button disabledReason="Choose a size first" onClick={onClick}>
          Add
        </Button>
      </>,
    );
    const button = screen.getByRole('button', { name: 'Add' });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    button.focus();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    await vi.waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Choose a size first'),
    );
  });
});

describe('form controls', () => {
  it('label every control and wire errors to it', async () => {
    const { container } = render(
      <form>
        <TextField label="Name" name="name" autoComplete="name" />
        <TextField label="Phone" name="phone" error="Please check this." inputMode="numeric" />
        <TextArea
          label="Message"
          name="message"
          hint="What should we build?"
          optionalLabel="(optional)"
        />
        <Select label="City" name="city" defaultValue="">
          <option value="">Choose</option>
          <option value="a">A</option>
        </Select>
        <Checkbox label="Send me updates" name="updates" />
        <fieldset>
          <legend>Contact by</legend>
          <Radio label="Phone" name="by" value="phone" />
          <Radio label="Email" name="by" value="email" />
        </fieldset>
      </form>,
    );
    expect(await axeViolations(container)).toEqual([]);
    const phone = screen.getByLabelText('Phone', { selector: 'input[name="phone"]' });
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveAccessibleDescription('Please check this.');
    expect(screen.getByLabelText(/Message/)).toHaveAccessibleDescription('What should we build?');
  });
});

describe('display', () => {
  it('honours an API badge colour only when white text on it is AA', async () => {
    const { container } = render(
      <main>
        <Badge label="Sale" color="#8F4A2B" />
        <Badge label="Pale" color="#F4E3B0" />
        <Badge label="Broken" color="not-a-colour" />
        <StatusPill status="success">In stock</StatusPill>
        <Chip selected>Teak</Chip>
        <Chip disabledReason="None left">Oak</Chip>
      </main>,
    );
    expect(screen.getByText('Sale')).toHaveStyle({ backgroundColor: '#8f4a2b' });
    expect(screen.getByText('Pale')).toHaveClass('text-walnut');
    expect(screen.getByText('Broken')).toHaveClass('bg-cream');
    expect(screen.getByRole('button', { name: 'Teak' })).toHaveAttribute('aria-pressed', 'true');
    expect(await axeViolations(container)).toEqual([]);
  });

  it('formats prices from paise and shows savings only when allowed', () => {
    const { rerender } = render(
      <Price
        pricePaise={4599900}
        compareAtPricePaise={5499900}
        savingsPercentBp={1636}
        showSavings
      />,
    );
    expect(screen.getByText('₹45,999')).toBeInTheDocument();
    expect(screen.getByText(/₹54,999/)).toBeInTheDocument();
    expect(screen.getByText('16% off')).toBeInTheDocument();
    rerender(<Price pricePaise={4599900} compareAtPricePaise={5499900} savingsPercentBp={1636} />);
    expect(screen.queryByText('16% off')).toBeNull();
    rerender(<Price pricePaise={4599900} compareAtPricePaise={3999900} />);
    expect(screen.queryByText(/₹39,999/)).toBeNull();
  });

  it('renders skeletons as decoration and accordions as native disclosures', async () => {
    const { container } = render(
      <main>
        <Skeleton className="h-4 w-24" />
        <Accordion title="Care" defaultOpen>
          <p>Wipe with a dry cloth.</p>
        </Accordion>
      </main>,
    );
    expect(container.querySelector('[aria-hidden="true"].animate-skeleton')).not.toBeNull();
    expect(container.querySelector('details')).toHaveAttribute('open');
    expect(await axeViolations(container)).toEqual([]);
  });
});

function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog open={open} onOpenChange={setOpen} title="Talk to our workshop" closeLabel="Close">
        <p>Body</p>
      </Dialog>
    </>
  );
}

function DrawerHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Menu
      </button>
      <Drawer open={open} onOpenChange={setOpen} title="Menu" closeLabel="Close menu">
        <p>Drawer content</p>
      </Drawer>
    </>
  );
}

describe('overlays', () => {
  it('dialog: labelled, Escape closes, focus returns to the trigger', async () => {
    render(<DialogHarness />);
    const trigger = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Talk to our workshop' });
    expect(await axeViolations(dialog)).toEqual([]);
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    await vi.waitFor(() => expect(trigger).toHaveFocus());
  });

  it('drawer: labelled and closable', async () => {
    render(<DrawerHarness />);
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const drawer = screen.getByRole('dialog', { name: 'Menu' });
    expect(await axeViolations(drawer)).toEqual([]);
    await userEvent.click(within(drawer).getByRole('button', { name: 'Close menu' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('toasts announce politely and can be dismissed', async () => {
    render(<Toaster closeLabel="Dismiss" />);
    toast('Enquiry sent');
    expect(await screen.findByText('Enquiry sent')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Enquiry sent')).toBeNull();
  });

  it('a toast with no region on the page mounts one, empty first, then speaks into it', async () => {
    toast('Saved to your wishlist');
    const region = await screen.findByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).not.toHaveTextContent('Saved to your wishlist');
    expect(await within(region).findByText('Saved to your wishlist')).toBeInTheDocument();
    toast('Removed');
    expect(await within(region).findByText('Removed')).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });
});
