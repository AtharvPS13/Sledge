import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { GalleryApp } from './GalleryApp';

async function selectFixture(user: ReturnType<typeof userEvent.setup>, label: string) {
  const toggle = screen.getByRole('button', { name: /Switch fixture|Hide fixtures/ });
  if (toggle.getAttribute('aria-expanded') !== 'true') {
    await user.click(toggle);
  }
  await user.click(screen.getByRole('button', { name: label }));
}

describe('GalleryApp', () => {
  it('renders standalone contrast and keyboard showcase with collapsed switcher and zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/12\.64:1 · AA pass/)).toBeInTheDocument();
    expect(screen.getByText(/1\.46:1 · Banned/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Switch fixture/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('navigation', { name: 'Gallery views' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Preview field error' }));
    const nameInput = screen.getByLabelText(/Your room name/i);
    expect(nameInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Enter a display name your friends will recognise.')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly between U1 Letter kit and U2 entry fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U2 · New visitor');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Write a letter, draw a friend, keep the postmark',
      }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U2 · Returning active');
    expect(screen.getByRole('heading', { level: 1, name: 'My letters' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Open room: Monsoon Book Club' }));
    expect(screen.getByText(/open-room \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U2 · Quota cooldown');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Wait before requesting another link' }),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U1 · Letter kit');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Winter post office letter kit' }),
    ).toBeInTheDocument();
  });

  it('switches cleanly across U3 room setup and invite fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U3 · Unordered dates');
    expect(screen.getByRole('heading', { level: 1, name: 'Update room terms' })).toBeInTheDocument();
    expect(
      screen.getByText('Send-by deadline must be after the join-by cutoff.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U3 · Host ready playing');
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run gift draw' }));
    expect(screen.getByText(/run-draw \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U3 · Invite ₹0 offer');
    expect(screen.getByRole('heading', { level: 1, name: 'Studio Chai Circle' })).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U4 wish and waiting fixtures without router', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U4 · Wish default');
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText(/save-wish-draft \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Wish roster changed');
    expect(
      screen.getByText('Room membership changed since your last confirmation.'),
    ).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Waiting 9 of 10');
    expect(screen.getAllByText('9 of 10 ready').length).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U4 · Waiting forced hold');
    expect(screen.getByText('Draw paused to protect assignment privacy.')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches across U5 reveal and receipt fixtures and wires open/hide focus transitions cleanly', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U5 · Letter sealed');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Somewhere, a friend wrote this for you.' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Open privately' }));
    const revealedHeading = screen.getByRole('heading', {
      level: 2,
      name: 'You are giving to Frosty Cardamom',
    });
    expect(revealedHeading).toBeInTheDocument();
    expect(revealedHeading).toHaveFocus();
    expect(screen.getByText(/open-letter \(room-kerala-books\)/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.getByRole('button', { name: 'Open privately' })).toHaveFocus();
    expect(container.textContent).not.toContain('Frosty Cardamom');

    await selectFixture(user, 'U5 · Stale v1');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Your earlier letter version is out of date' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U5 · Receipt mismatch');
    expect(screen.getByText(/The published commitment prefix does not match/i)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('switches cleanly across U6 purchase and exit/revision fixtures with zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(<GalleryApp />);

    await selectFixture(user, 'U6 · Purchase pending lock');
    expect(
      screen.getAllByText('Pending lock — wait before buying').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Locking reservation…' })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Purchase reserved protected');
    expect(
      screen.getAllByText('Protected — locked against repair').length,
    ).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Revision sealed');
    expect(screen.getByText(/Reassigned — sealed:/)).toBeInTheDocument();
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Protection hold');
    expect(screen.getByText(/Protection hold:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await selectFixture(user, 'U6 · Exit withdrawn');
    expect(screen.getByText(/Withdrawn:/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
