import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './Button';
import { ConfirmDialog } from './ConfirmDialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  return (
    <main>
      <Button onClick={() => setOpen(true)}>Open confirmation</Button>
      {confirmed ? <p>Confirmed</p> : null}
      <ConfirmDialog
        open={open}
        title="Seal this room?"
        description="Once sealed, latecomers cannot join this roster."
        confirmLabel="Seal room"
        cancelLabel="Keep open"
        tone="wax"
        onConfirm={() => {
          setConfirmed(true);
          setOpen(false);
        }}
        onCancel={() => setOpen(false)}
      />
    </main>
  );
}

describe('ConfirmDialog', () => {
  it('opens modally, closes on Escape, and restores focus to the trigger button', async () => {
    const user = userEvent.setup();
    const { container } = render(<DialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Open confirmation' });
    trigger.focus();
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Seal this room?' });
    expect(dialog).toHaveAttribute('open');
    expect(await axe(container)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('confirms when activating the confirm button and restores focus', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByRole('button', { name: 'Open confirmation' });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Seal room' }));

    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
