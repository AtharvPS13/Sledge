import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U2_RECOVERY_FIXTURES } from '../fixtures/u2Entry';
import { SignInRecoveryScreen } from './SignInRecoveryScreen';

describe('SignInRecoveryScreen', () => {
  it('renders verified-inbox handoff with zero password or OTP inputs', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <SignInRecoveryScreen view={U2_RECOVERY_FIXTURES.signInHandoff} onIntent={onIntent} />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Continue with your verified inbox' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('input')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Continue to verified inbox' }));
    await user.click(screen.getAllByRole('button', { name: 'Back to welcome' })[0]);

    expect(onIntent.mock.calls.map(([arg]) => arg)).toEqual([
      { type: 'continue-verified-inbox' },
      { type: 'back-to-welcome' },
    ]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders wrong-inbox anti-enumeration copy and switch account action', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <SignInRecoveryScreen view={U2_RECOVERY_FIXTURES.wrongInbox} onIntent={onIntent} />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Wrong inbox signed in' })).toBeInTheDocument();
    expect(screen.getByText('work.desk@sledge.example')).toBeInTheDocument();
    expect(
      screen.getByText('Open the invite from the inbox that originally received it.'),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('input')).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: 'Switch account' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'switch-account' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders prop-driven tabular cooldown and unlocks retry when cooldown reaches 0', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container, rerender } = render(
      <SignInRecoveryScreen view={U2_RECOVERY_FIXTURES.quotaCooldown} onIntent={onIntent} />,
    );

    expect(screen.getByText('01:15')).toHaveClass('tabular-nums');
    expect(screen.getByText('3 of 3')).toHaveClass('tabular-nums');
    const blockedRetry = screen.getByRole('button', { name: 'Retry in 01:15' });
    expect(blockedRetry).toBeDisabled();
    expect(container.querySelectorAll('input')).toHaveLength(0);
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <SignInRecoveryScreen
        view={{
          ...U2_RECOVERY_FIXTURES.quotaCooldown,
          cooldownSecondsRemaining: 0,
        }}
        onIntent={onIntent}
      />,
    );

    const readyRetry = screen.getByRole('button', { name: 'Request new sign-in link' });
    expect(readyRetry).toBeEnabled();
    await user.click(readyRetry);
    expect(onIntent).toHaveBeenCalledWith({ type: 'retry-resend' });
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <SignInRecoveryScreen
        view={{
          kind: 'quota-cooldown',
          cooldownSecondsRemaining: Number.NaN,
          attemptsUsed: Number.NaN,
          attemptsLimit: Number.POSITIVE_INFINITY,
        }}
        onIntent={onIntent}
      />,
    );
    expect(screen.getByText('00:00')).toHaveClass('tabular-nums');
    expect(screen.getByText('0 of 0')).toHaveClass('tabular-nums');
  });

  it('renders expired-session and callback-mismatch recovery states without inputs', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container, rerender } = render(
      <SignInRecoveryScreen view={U2_RECOVERY_FIXTURES.expiredSession} onIntent={onIntent} />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Your sign-in session expired' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('input')).toHaveLength(0);
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <SignInRecoveryScreen
        view={{
          kind: 'session-recovery',
          reason: 'callback-mismatch',
          detail: 'The verification state token did not match this browser.',
        }}
        onIntent={onIntent}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Sign-in link did not match this browser' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start fresh sign-in' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'continue-verified-inbox' });
    expect(await axe(container)).toHaveNoViolations();
  });
});
