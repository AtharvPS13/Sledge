import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U2_WELCOME_FIXTURES } from '../fixtures/u2Entry';
import { WelcomeScreen } from './WelcomeScreen';

describe('WelcomeScreen', () => {
  it('renders signed-out landing hero with static snow texture only on hero and all privacy disclosures', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <WelcomeScreen view={U2_WELCOME_FIXTURES.newVisitor} onIntent={onIntent} />,
    );

    const heroHeading = screen.getByRole('heading', {
      level: 1,
      name: 'Write a letter, draw a friend, keep the postmark',
    });
    const heroSection = heroHeading.closest('section');
    expect(heroSection).toHaveClass('sledge-landing-texture');

    const privacySection = screen
      .getByRole('heading', { level: 2, name: 'Before you write a letter' })
      .closest('section');
    expect(privacySection).not.toHaveClass('sledge-landing-texture');
    expect(container.querySelectorAll('.sledge-landing-texture')).toHaveLength(1);

    expect(screen.getByText('Operator processes matches')).toBeInTheDocument();
    expect(screen.getByText('Past givers may remember them')).toBeInTheDocument();
    expect(screen.getByText('Public receipts cannot be deleted')).toBeInTheDocument();
    expect(screen.getByText('No wallet, address, or phone here')).toBeInTheDocument();

    const signInButtons = screen.getAllByRole('button', { name: 'Sign in with verified inbox' });
    await user.click(signInButtons[0]);
    await user.click(screen.getByRole('button', { name: 'Open invite link' }));
    await user.click(screen.getByRole('button', { name: 'Browse gift themes' }));

    expect(onIntent.mock.calls.map(([arg]) => arg)).toEqual([
      { type: 'start-sign-in' },
      { type: 'use-invite-link' },
      { type: 'browse-themes' },
    ]);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders returning-active rooms with tabular INR, IST dates, non-playing host support, and notice statuses', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <WelcomeScreen view={U2_WELCOME_FIXTURES.returningActive} onIntent={onIntent} />,
    );

    expect(container.querySelectorAll('.sledge-landing-texture')).toHaveLength(0);
    expect(screen.getByRole('heading', { level: 1, name: 'My letters' })).toBeInTheDocument();
    expect(screen.getByText('Monsoon Book Club')).toBeInTheDocument();
    expect(screen.getByText('Studio Chai Circle')).toBeInTheDocument();
    expect(screen.getByText('Non-playing host · Organiser only (no seat)')).toBeInTheDocument();
    expect(screen.getByText('Playing host · Seat: Pine Lantern')).toBeInTheDocument();
    expect(screen.getByText('₹700')).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getAllByText(/IST$/)).toHaveLength(3);
    expect(screen.getByText(/Protected:/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open room: Monsoon Book Club' }));
    await user.click(screen.getByRole('button', { name: 'Start a room' }));
    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(onIntent.mock.calls.map(([arg]) => arg)).toEqual([
      { type: 'open-room', roomId: 'room-kerala-books' },
      { type: 'create-room' },
      { type: 'sign-out' },
    ]);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders returning-empty invitation state without room cards', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <WelcomeScreen view={U2_WELCOME_FIXTURES.returningEmpty} onIntent={onIntent} />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No exchange rooms yet' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Your exchange rooms' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open invite link' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'use-invite-link' });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('immediately unmounts all prior room titles, account aliases, and member aliases when transitioning from returning-active to loading or error', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container, rerender } = render(
      <WelcomeScreen view={U2_WELCOME_FIXTURES.returningActive} onIntent={onIntent} />,
    );

    const sensitiveActiveStrings = [
      'Monsoon Book Club',
      'Studio Chai Circle',
      'North Wing Winter Post',
      'Asha Menon',
      'asha.demo@sledge.example',
      'Cedar Sparrow',
      'Pine Lantern',
    ];

    for (const label of sensitiveActiveStrings) {
      expect(screen.getAllByText(new RegExp(label)).length).toBeGreaterThan(0);
    }

    rerender(<WelcomeScreen view={U2_WELCOME_FIXTURES.loading} onIntent={onIntent} />);
    expect(screen.getByText('Loading your letters…')).toBeInTheDocument();
    for (const label of sensitiveActiveStrings) {
      expect(screen.queryAllByText(new RegExp(label))).toHaveLength(0);
    }
    expect(await axe(container)).toHaveNoViolations();

    rerender(<WelcomeScreen view={U2_WELCOME_FIXTURES.retryError} onIntent={onIntent} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Could not load your letters' })).toBeInTheDocument();
    for (const label of sensitiveActiveStrings) {
      expect(screen.queryAllByText(new RegExp(label))).toHaveLength(0);
    }

    await user.click(screen.getByRole('button', { name: 'Retry loading letters' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'retry-load' });
    expect(await axe(container)).toHaveNoViolations();

    rerender(<WelcomeScreen view={{ kind: 'loading', skeletonCount: Number.NaN }} onIntent={onIntent} />);
    expect(container.querySelectorAll('[aria-busy="true"] [aria-hidden="true"] .sledge-fold')).toHaveLength(2);
  });
});
