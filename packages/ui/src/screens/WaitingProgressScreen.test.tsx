import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { WaitingProgressView } from '../contracts/wishWait';
import { WaitingProgressScreen } from './WaitingProgressScreen';

const BASE_TERMS = {
  title: 'Winter Chai & Books',
  budgetInr: 700,
  joinByIso: '2026-12-19T14:30:00Z',
  sendByIso: '2026-12-22T12:30:00Z',
  openAtIso: '2026-12-25T04:30:00Z',
  giftMode: 'bought' as const,
  settlementMode: 'solana-devnet-memo' as const,
};

describe('WaitingProgressScreen', () => {
  it('renders participant RoomVM aggregate summary without requiring roster, shows neutral deadline notice, and confirms leave-room', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const view: WaitingProgressView = {
      kind: 'waiting',
      roomId: 'room-winter-chai',
      terms: BASE_TERMS,
      postmarkDateLabel: '22 DEC',
      hostMode: 'playing-host',
      viewerRole: 'participant',
      viewerAlias: 'Cedar Sparrow',
      summary: { activeCount: 10, readyCount: 9 },
      admissionsFrozen: false,
      deadlineReached: true,
    };

    const { container } = render(<WaitingProgressScreen view={view} onIntent={onIntent} />);

    expect(screen.getAllByText('9 of 10 ready').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('heading', { name: 'Roster readiness' })).not.toBeInTheDocument();
    expect(
      screen.getByText(/Unready friends remain on the roster until the host runs the draw or closes this round/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Leave room' }));
    expect(screen.getByRole('dialog', { name: 'Leave this exchange room?' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Leave room' })[1]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'leave-room',
      roomId: 'room-winter-chai',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders host ReadyList and ConfirmDialog for end-room-incomplete on forced-match hold without leaking pair or count info', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const view: WaitingProgressView = {
      kind: 'forced-hold',
      roomId: 'room-winter-chai',
      terms: BASE_TERMS,
      postmarkDateLabel: '22 DEC',
      hostMode: 'non-playing-host',
      viewerRole: 'non-playing-host',
      summary: { activeCount: 4, readyCount: 4 },
      roster: [
        {
          memberId: 'm1',
          displayAlias: 'Cedar Sparrow',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish card sealed.',
        },
        {
          memberId: 'm2',
          displayAlias: 'Velvet Robin',
          role: 'participant',
          readyStatus: 'ready',
          statusVerb: 'Ready',
          statusText: 'Wish card sealed.',
        },
      ],
      admissionsFrozen: true,
      headline: 'Draw paused to protect assignment privacy.',
      holdReason: 'Only one valid assignment pattern remained under current exclusions.',
      guidance: 'Reopen wish editing so members can adjust exclusions or invite another friend.',
    };

    const { container } = render(<WaitingProgressScreen view={view} onIntent={onIntent} />);

    expect(screen.getByRole('heading', { name: 'Roster readiness' })).toBeInTheDocument();
    expect(screen.getByText(/Only one valid assignment pattern remained/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit wishes & exclusions' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Reopen wish editing' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'reopen-wish-editing',
      roomId: 'room-winter-chai',
    });

    await user.click(screen.getByRole('button', { name: 'End room incomplete' }));
    expect(screen.getByRole('dialog', { name: 'End this room incomplete?' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'End room incomplete' })[1]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'end-room-incomplete',
      roomId: 'room-winter-chai',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('guards non-finite summary counts and renders sealing & retry-error states cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { rerender, container } = render(
      <WaitingProgressScreen
        view={{
          kind: 'sealing',
          roomId: 'room-seal',
          terms: BASE_TERMS,
          postmarkDateLabel: '22 DEC',
          hostMode: 'playing-host',
          viewerRole: 'participant',
          summary: { activeCount: Number.NaN, readyCount: Number.POSITIVE_INFINITY },
          admissionsFrozen: true,
          stageLabel: 'Sealing letters and recording commitment…',
          stageDetail: 'All participants are ready.',
          commitmentLabel: 'Solana devnet memo',
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getAllByText('0 of 0 ready').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: 'Leave room' })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <WaitingProgressScreen
        view={{
          kind: 'retry-error',
          roomId: 'room-seal',
          headline: 'Could not load waiting room status',
          message: 'Please try refreshing again.',
        }}
        onIntent={onIntent}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Retry loading status' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'retry-waiting-status',
      roomId: 'room-seal',
    });
    expect(await axe(container)).toHaveNoViolations();
  });
});
