import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FieldChecks } from './field-checks';
import { TextField } from './field';

function Form({ onSubmit }: { onSubmit: () => void }) {
  return (
    <form
      action="/_cw/auth/register"
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <TextField id="email" label="Email" name="email" type="email" required />
      <TextField id="phone" label="Mobile number" name="phone" type="tel" />
      <TextField id="name" label="Full name" name="fullName" required minLength={2} />
      <button type="submit">Create an account</button>
      <FieldChecks />
    </form>
  );
}

describe('FieldChecks (14A, UX_AUDIT_12 row 22)', () => {
  it('says a field’s problem when the shopper leaves it, and clears it once it is right', async () => {
    const user = userEvent.setup();
    render(<Form onSubmit={vi.fn()} />);
    const email = screen.getByLabelText('Email');
    await user.type(email, 'meera@example');
    await user.tab();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(email).toHaveAccessibleDescription('Please enter an email like name@example.com.');
    await user.type(email, '.com');
    expect(email).not.toHaveAttribute('aria-invalid');
    expect(email).not.toHaveAccessibleDescription();
  });

  it('never calls out an empty field the shopper only passed through', async () => {
    const user = userEvent.setup();
    render(<Form onSubmit={vi.fn()} />);
    await user.click(screen.getByLabelText('Email'));
    await user.tab();
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
    // An optional mobile number may stay empty; a wrong one is said.
    await user.type(screen.getByLabelText('Mobile number'), '98123');
    await user.tab();
    expect(screen.getByLabelText('Mobile number')).toHaveAccessibleDescription(
      'Please enter a 10-digit mobile number.',
    );
  });

  it('a submit with problems says them all, sends nothing and puts the keyboard on the first', async () => {
    const user = userEvent.setup();
    const sent = vi.fn();
    render(<Form onSubmit={sent} />);
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Please enter your email.');
    expect(screen.getByLabelText('Full name')).toHaveAccessibleDescription('Please fill this in.');
    await user.type(screen.getByLabelText('Email'), 'meera@example.com');
    await user.type(screen.getByLabelText('Full name'), 'Meera Iyer');
    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('a press on the form’s button waits for the submit check: the button never moves under the pointer', async () => {
    const user = userEvent.setup();
    const sent = vi.fn();
    render(<Form onSubmit={sent} />);
    await user.type(screen.getByLabelText('Email'), 'meera@example');
    const button = screen.getByRole('button', { name: 'Create an account' });
    // Pressed (not yet released) straight from the field: the field has lost the focus, and
    // nothing was inserted above the button, so the release still lands on it.
    await user.pointer({ keys: '[MouseLeft>]', target: button });
    expect(screen.getByLabelText('Email')).not.toHaveFocus();
    expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
    await user.pointer({ keys: '[/MouseLeft]', target: button });
    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
      'Please enter an email like name@example.com.',
    );
  });

  it('turns the browser’s own bubbles off only once it runs', () => {
    render(<Form onSubmit={vi.fn()} />);
    const form = screen.getByRole('button', { name: 'Create an account' }).closest('form');
    expect(form?.noValidate).toBe(true);
  });
});
