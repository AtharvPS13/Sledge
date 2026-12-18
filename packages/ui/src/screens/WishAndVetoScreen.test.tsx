import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { WishVetoEditorView } from '../contracts/wishWait';
import { WishAndVetoScreen } from './WishAndVetoScreen';

const BASE_VIEW: WishVetoEditorView = {
  kind: 'wish-editor',
  roomId: 'room-kerala-books',
  rosterEpoch: 3,
  terms: {
    title: 'Monsoon Book Club',
    budgetInr: 700,
    joinByIso: '2026-12-19T14:30:00Z',
    sendByIso: '2026-12-22T12:30:00Z',
    openAtIso: '2026-12-25T04:30:00Z',
    giftMode: 'bought',
    settlementMode: 'solana-devnet-memo',
  },
  postmarkDateLabel: '22 DEC',
  viewerMemberId: 'mem-2',
  viewerAlias: 'Cedar Sparrow',
  viewerRole: 'participant',
  isReady: false,
  draft: {
    wish: {
      surpriseMe: false,
      likes: ['Filter coffee', 'Mystery novel'],
      avoid: 'Candles',
    },
    excludedMemberIds: ['mem-3'],
  },
  rosterSeats: [
    { memberId: 'mem-1', displayAlias: 'Pine Lantern', role: 'playing-host' },
    { memberId: 'mem-2', displayAlias: 'Cedar Sparrow', role: 'participant' },
    { memberId: 'mem-3', displayAlias: 'Velvet Robin', role: 'participant' },
  ],
};

describe('WishAndVetoScreen', () => {
  it('renders wish fields, PairPicker (excluding self), AudienceHint on every section, and emits rosterEpoch on save & confirm', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(<WishAndVetoScreen view={BASE_VIEW} onIntent={onIntent} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Cedar Sparrow/i })).not.toBeInTheDocument();
    expect(screen.getByText('Neither of you will draw the other; we won’t show who asked.')).toBeInTheDocument();

    const like1 = screen.getByLabelText(/First like/i) as HTMLInputElement;
    await user.clear(like1);
    await user.type(like1, 'Masala chai tin');

    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'save-wish-draft',
      roomId: 'room-kerala-books',
      rosterEpoch: 3,
      draft: {
        wish: {
          surpriseMe: false,
          likes: ['Masala chai tin', 'Mystery novel'],
          avoid: 'Candles',
        },
        excludedMemberIds: ['mem-3'],
      },
    });

    await user.click(screen.getByRole('checkbox', { name: /Pine Lantern/i }));
    await user.click(screen.getByRole('button', { name: 'Confirm ready' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'confirm-wish-ready',
      roomId: 'room-kerala-books',
      rosterEpoch: 3,
      draft: {
        wish: {
          surpriseMe: false,
          likes: ['Masala chai tin', 'Mystery novel'],
          avoid: 'Candles',
        },
        excludedMemberIds: ['mem-3', 'mem-1'],
      },
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('preserves typed wish inputs and PairPicker checkboxes across busyAction, errors, and statusNotice updates on the same roomId and rosterEpoch', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { rerender } = render(<WishAndVetoScreen view={BASE_VIEW} onIntent={onIntent} />);

    const like1 = screen.getByLabelText(/First like/i) as HTMLInputElement;
    await user.clear(like1);
    await user.type(like1, 'Handknit scarf');
    await user.click(screen.getByRole('checkbox', { name: /Pine Lantern/i }));

    // Rerender with busyAction and fresh draft object on same roomId + rosterEpoch
    rerender(
      <WishAndVetoScreen
        view={{
          ...BASE_VIEW,
          draft: {
            wish: { surpriseMe: false, likes: ['Server stale', ''], avoid: '' },
            excludedMemberIds: [],
          },
          busyAction: 'confirming-ready',
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByRole('button', { name: 'Confirming ready…' })).toBeDisabled();
    expect((screen.getByLabelText(/First like/i) as HTMLInputElement).value).toBe('Handknit scarf');
    expect(screen.getByRole('checkbox', { name: /Pine Lantern/i })).toBeChecked();

    // Rerender with server error / statusNotice on same roomId + rosterEpoch
    rerender(
      <WishAndVetoScreen
        view={{
          ...BASE_VIEW,
          errors: { form: 'Could not save just now. Retry below.' },
          statusNotice: { tone: 'warning', verb: 'Check', text: 'Temporary hiccup.' },
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText('Could not save just now. Retry below.')).toBeInTheDocument();
    expect((screen.getByLabelText(/First like/i) as HTMLInputElement).value).toBe('Handknit scarf');
    expect(screen.getByRole('checkbox', { name: /Pine Lantern/i })).toBeChecked();

    // Rerender with incremented rosterEpoch -> syncs to updated server draft
    rerender(
      <WishAndVetoScreen
        view={{
          ...BASE_VIEW,
          rosterEpoch: 4,
          rosterChanged: {
            headline: 'Roster updated since your last confirmation.',
            message: 'Review your exclusions and confirm ready again.',
          },
          draft: {
            wish: { surpriseMe: false, likes: ['Synced draft', ''], avoid: '' },
            excludedMemberIds: [],
          },
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText('Roster updated since your last confirmation.')).toBeInTheDocument();
    expect((screen.getByLabelText(/First like/i) as HTMLInputElement).value).toBe('Synced draft');
    expect(screen.getByRole('checkbox', { name: /Pine Lantern/i })).not.toBeChecked();
  });

  it('guards non-finite rosterEpoch and supports Surprise me validation', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    render(
      <WishAndVetoScreen
        view={{
          ...BASE_VIEW,
          rosterEpoch: Number.NaN,
          draft: {
            wish: { surpriseMe: false, likes: ['', ''], avoid: '' },
            excludedMemberIds: [],
          },
        }}
        onIntent={onIntent}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Confirm ready' }));
    expect(
      screen.getByText('Add at least one gift like, or select Surprise me instead.'),
    ).toBeInTheDocument();
    expect(onIntent).not.toHaveBeenCalled();

    await user.click(screen.getByRole('checkbox', { name: /Surprise me instead/i }));
    await user.click(screen.getByRole('button', { name: 'Confirm ready' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'confirm-wish-ready',
      roomId: 'room-kerala-books',
      rosterEpoch: 0,
      draft: {
        wish: { surpriseMe: true, likes: ['', ''], avoid: '' },
        excludedMemberIds: [],
      },
    });
  });
});
