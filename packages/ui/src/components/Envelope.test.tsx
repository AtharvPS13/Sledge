import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { AssignmentVM } from '../contracts/reveal';
import { Envelope } from './Envelope';

const OPEN_ASSIGNMENT: AssignmentVM = {
  kind: 'open',
  assignmentId: 'asgn-1',
  roundVersion: 2,
  requiresAck: false,
  recipient: {
    memberId: 'mem-robin',
    displayAlias: 'Velvet Robin',
    greetingLine: 'Across the winter rain,',
  },
  wish: {
    surpriseMe: false,
    likes: ['Filter coffee beans', 'Wool socks'],
    avoid: 'Scented candles',
  },
  receipt: {
    roundVersion: 2,
    verification: {
      kind: 'included',
      drawNumber: 4,
      networkLabel: 'Solana devnet',
    },
    canInspectDetails: true,
  },
};

describe('Envelope', () => {
  it('renders sealed state with deliberate button activation and zero recipient DOM, then moves focus on open and restores focus on hide', async () => {
    const user = userEvent.setup();
    const onOpen = vi.fn();
    const onHide = vi.fn();

    const sealedAssignment: AssignmentVM = {
      kind: 'sealed',
      roundVersion: 2,
      canOpen: true,
    };

    const { container, rerender } = render(
      <Envelope
        assignment={sealedAssignment}
        postmarkDateLabel="22 DEC"
        viewerAlias="Cedar Sparrow"
        onOpen={onOpen}
        onHide={onHide}
      />,
    );

    expect(
      screen.getByRole('heading', { level: 2, name: 'Somewhere, a friend wrote this for you.' }),
    ).toBeInTheDocument();
    expect(container.textContent).not.toContain('Velvet Robin');
    expect(container.textContent).not.toContain('Filter coffee beans');
    expect(await axe(container)).toHaveNoViolations();

    const openBtn = screen.getByRole('button', { name: 'Open privately' });
    await user.click(openBtn);
    expect(onOpen).toHaveBeenCalledWith(2);

    rerender(
      <Envelope
        assignment={OPEN_ASSIGNMENT}
        postmarkDateLabel="22 DEC"
        viewerAlias="Cedar Sparrow"
        onOpen={onOpen}
        onHide={onHide}
      />,
    );

    const revealedHeading = screen.getByRole('heading', {
      level: 2,
      name: 'You are giving to Velvet Robin',
    });
    expect(revealedHeading).toBeInTheDocument();
    expect(revealedHeading).toHaveFocus();
    expect(screen.getByText('Across the winter rain,')).toHaveClass('font-greeting', 'italic');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onHide).toHaveBeenCalledTimes(1);

    rerender(
      <Envelope
        assignment={sealedAssignment}
        postmarkDateLabel="22 DEC"
        viewerAlias="Cedar Sparrow"
        onOpen={onOpen}
        onHide={onHide}
      />,
    );

    expect(screen.getByRole('button', { name: 'Open privately' })).toHaveFocus();
    expect(container.textContent).not.toContain('Velvet Robin');
  });

  it('mounts zero recipient or wish text across pending, paused, stale, gone, and mismatch states', async () => {
    const onReportMismatch = vi.fn();
    const onRefresh = vi.fn();

    const closedStates: AssignmentVM[] = [
      {
        kind: 'pending',
        roundVersion: 2,
        headline: 'Sealing in progress',
        reason: 'Waiting on commitment.',
      },
      {
        kind: 'paused',
        roundVersion: 2,
        offline: true,
        headline: 'Offline pause',
        reason: 'Reconnect to open your letter.',
      },
      {
        kind: 'stale',
        staleVersion: 1,
        latestVersion: 2,
        headline: 'Outdated version',
        reason: 'Old letter cleared.',
      },
      {
        kind: 'gone',
        headline: 'Room closed',
        reason: 'This assignment is no longer available.',
      },
      {
        kind: 'mismatch',
        roundVersion: 2,
        verification: {
          kind: 'mismatch',
          drawNumber: 7,
          reason: 'Root prefix mismatch detected.',
        },
      },
    ];

    for (const assignment of closedStates) {
      const { container, unmount } = render(
        <Envelope
          assignment={assignment}
          postmarkDateLabel="22 DEC"
          onRefresh={onRefresh}
          onReportMismatch={onReportMismatch}
        />,
      );

      expect(container.textContent).not.toContain('Velvet Robin');
      expect(container.textContent).not.toContain('Filter coffee beans');
      expect(container.textContent).not.toContain('Scented candles');
      expect(screen.queryByRole('button', { name: 'Open privately' })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('guards non-finite version numbers and triggers mismatch report action', async () => {
    const user = userEvent.setup();
    const onReportMismatch = vi.fn();

    const { rerender } = render(
      <Envelope
        assignment={{
          kind: 'stale',
          staleVersion: Number.NaN,
          latestVersion: Number.POSITIVE_INFINITY,
          headline: 'Stale letter',
          reason: 'Cleared old contents.',
        }}
        postmarkDateLabel="22 DEC"
      />,
    );

    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();

    rerender(
      <Envelope
        assignment={{
          kind: 'mismatch',
          roundVersion: 3,
          verification: {
            kind: 'mismatch',
            drawNumber: 9,
            reason: 'Prefix did not match.',
          },
        }}
        postmarkDateLabel="22 DEC"
        onReportMismatch={onReportMismatch}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Report mismatch' }));
    expect(onReportMismatch).toHaveBeenCalledWith(3, 9);
  });
});
