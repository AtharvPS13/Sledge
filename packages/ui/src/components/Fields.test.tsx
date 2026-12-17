import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { AudienceHint, CheckboxField, TextArea, TextField } from './Fields';

describe('Fields', () => {
  it('links clickable labels, audience hints, inline errors, and allows pasting', async () => {
    const user = userEvent.setup();
    render(
      <form>
        <TextField
          name="alias"
          label="Display name"
          hint="Friends use this name in the room."
          audience={{ audience: 'shared', text: 'Visible to room members.' }}
          error="Enter a display name."
        />
        <TextArea
          name="wish"
          label="Gift wish"
          audience={{ audience: 'private', text: 'Only your giver sees this.' }}
        />
        <CheckboxField
          name="confirm"
          label="I agree to exchange terms"
          hint="Single 48px hit target."
        />
      </form>,
    );

    const input = screen.getByLabelText(/Display name/i);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a display name.');

    // Paste must never be blocked
    await user.click(input);
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
    const notCanceled = input.dispatchEvent(pasteEvent);
    expect(notCanceled).toBe(true);
    fireEvent.change(input, { target: { value: 'Åsa Østergaard' } });
    expect(input).toHaveValue('Åsa Østergaard');

    const checkbox = screen.getByLabelText(/I agree to exchange terms/i);
    await user.click(checkbox);
    expect(checkbox).toBeChecked();
  });

  it('passes axe accessibility checks across all field primitives', async () => {
    const { container } = render(
      <main>
        <AudienceHint audience="host" text="Host sees status only." />
        <TextField name="code" label="Invite code" placeholder="ABCD-1234…" />
        <TextArea name="notes" label="Notes" />
        <CheckboxField name="terms" label="Accept terms" />
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
