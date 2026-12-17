import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { GalleryApp } from './GalleryApp';

describe('GalleryApp', () => {
  it('renders standalone contrast and keyboard showcase without axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12\.64:1 · AA pass/)).toBeInTheDocument();
    expect(screen.getByText(/1\.46:1 · Banned/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview field error' }));
    const nameInput = screen.getByLabelText(/Your room name/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a display name your friends will recognise.')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly between U1 Letter kit and U2 entry fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await user.click(screen.getByRole('button', { name: 'U2 · New visitor' }));
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Write a letter, draw a friend, keep the postmark',
      }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U2 · Returning active' }));
    expect(screen.getByRole('heading', { level: 1, name: 'My letters' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open room: Monsoon Book Club' }));
    expect(screen.getByText(/open-room \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U2 · Quota cooldown' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Wait before requesting another link' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U1 · Letter kit' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
  });

  it('switches cleanly across U3 room setup and invite fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await user.click(screen.getByRole('button', { name: 'U3 · Unordered dates' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Update room terms' })).toBeInTheDocument();
    expect(
      screen.getByText('Send-by deadline must be after the join-by cutoff.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U3 · Host ready playing' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run gift draw' }));
    expect(screen.getByText(/run-draw \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U3 · Invite ₹0 offer' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Studio Chai Circle' })).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U4 wish and waiting fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await user.click(screen.getByRole('button', { name: 'U4 · Wish default' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText(/save-wish-draft \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U4 · Wish roster changed' }));
    expect(
      screen.getByText('Room membership changed since your last confirmation.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U4 · Waiting 9 of 10' }));
    expect(screen.getAllByText('9 of 10 ready').length).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'U4 · Waiting forced hold' }));
    expect(
      screen.getByText('Draw paused to protect assignment privacy.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
