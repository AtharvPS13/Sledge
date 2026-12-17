import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U5_REVEAL_LETTER_FIXTURES } from '../fixtures/u5Reveal';
import { RevealLetterScreen } from './RevealLetterScreen';

describe('RevealLetterScreen', () => {
  it('mounts zero recipient or wish text when sealed, pending, paused, stale, or mismatch, and disables purchasing on mismatch', async () => {
    const privateStrings = [
      'Velvet Robin',
      'Frosty Cardamom',
      'Amber Thistle',
      'Filter coffee beans',
      'Hand-stitched tea cozy',
    ];

    const nonOpenFixtures = [
      U5_REVEAL_LETTER_FIXTURES.sealed,
      U5_REVEAL_LETTER_FIXTURES.pending,
      U5_REVEAL_LETTER_FIXTURES.pausedOffline,
      U5_REVEAL_LETTER_FIXTURES.staleV1,
      U5_REVEAL_LETTER_FIXTURES.mismatch,
    ];

    for (const view of nonOpenFixtures) {
      const serialized = JSON.stringify(view);
      for (const secret of privateStrings) {
        expect(serialized).not.toContain(secret);
      }

      const { container, unmount } = render(<RevealLetterScreen view={view} />);
      for (const secret of privateStrings) {
        expect(container.textContent).not.toContain(secret);
      }
      expect(screen.queryByRole('heading', { name: 'Gift wish card' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Receipt details' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Acknowledge/i })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('dispatches open, hide, ack-version, check-receipt, and open-receipt-details intents cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <RevealLetterScreen view={U5_REVEAL_LETTER_FIXTURES.sealed} onIntent={onIntent} />,
    );

    await user.click(screen.getByRole('button', { name: 'Open privately' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'open-letter',
      roomId: 'room-kerala-books',
      roundVersion: 1,
    });

    rerender(
      <RevealLetterScreen view={U5_REVEAL_LETTER_FIXTURES.openV2NeedsAck} onIntent={onIntent} />,
    );

    const revealedHeading = screen.getByRole('heading', {
      level: 2,
      name: 'You are giving to Amber Thistle',
    });
    expect(revealedHeading).toHaveFocus();
    expect(screen.getByRole('heading', { level: 2, name: 'Gift wish card' })).toBeInTheDocument();
    expect(screen.getByText(/Included in draw 7\./)).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('fair');
    expect(container.textContent?.toLowerCase()).not.toContain('gift guaranteed');

    await user.click(screen.getAllByRole('button', { name: 'Acknowledge v2' })[0]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'ack-version',
      roomId: 'room-kerala-books',
      roundVersion: 2,
      assignmentId: 'asgn-monsoon-v2-07',
    });

    await user.click(screen.getByRole('button', { name: 'Retry check' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'check-receipt',
      roomId: 'room-kerala-books',
      roundVersion: 2,
    });

    await user.click(screen.getAllByRole('button', { name: 'Receipt details' })[0]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'open-receipt-details',
      roomId: 'room-kerala-books',
      roundVersion: 2,
    });

    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'hide-letter',
      roomId: 'room-kerala-books',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('disables ack-version buy controls when opened verification is historical, checking, or unavailable', () => {
    const base = U5_REVEAL_LETTER_FIXTURES.openV2NeedsAck;
    const gatedStates = [
      { kind: 'checking', drawNumber: 7, networkLabel: 'Solana devnet' },
      { kind: 'unavailable', drawNumber: 7, reason: 'Ledger offline.' },
      { kind: 'historical', drawNumber: 6, supersededByVersion: 7, reason: 'Old round.' },
    ] as const;

    for (const verification of gatedStates) {
      const { unmount } = render(
        <RevealLetterScreen
          view={{
            ...base,
            assignment: {
              ...base.assignment,
              receipt: {
                roundVersion: 2,
                verification,
                canInspectDetails: true as const,
              },
            },
          }}
        />,
      );

      expect(screen.queryByRole('button', { name: /Acknowledge/i })).not.toBeInTheDocument();
      unmount();
    }
  });
});
