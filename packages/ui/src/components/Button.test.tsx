import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { Button } from './Button';

describe('Button', () => {
  it('renders a 48px touch target and invokes onClick when idle', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Open privately</Button>);

    const button = screen.getByRole('button', { name: 'Open privately' });
    expect(button).toHaveClass('min-h-12', 'min-w-12');
    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('disables interaction and sets aria-busy and busyLabel while busy', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button busy busyLabel="Saving…" onClick={onClick}>
        Save draft
      </Button>,
    );

    const button = screen.getByRole('button', { name: 'Saving…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('marks pine surface when using brass variant so focus ring stays high-contrast', async () => {
    const { container } = render(
      <div>
        <Button variant="primary">Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="wax">Seal</Button>
        <Button variant="brass">Verify</Button>
        <Button variant="ghost">Cancel</Button>
      </div>,
    );

    expect(screen.getByRole('button', { name: 'Verify' })).toHaveAttribute('data-surface', 'pine');
    expect(await axe(container)).toHaveNoViolations();
  });
});
