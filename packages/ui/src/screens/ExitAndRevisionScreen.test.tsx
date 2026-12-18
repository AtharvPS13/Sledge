import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U6_EXIT_REVISION_FIXTURES } from '../fixtures/u6PurchaseExit';
import { ExitAndRevisionScreen } from './ExitAndRevisionScreen';

describe('ExitAndRevisionScreen', () => {
  it('gates voluntary exit behind ConfirmDialog with Escape focus restoration', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container } = render(
      <ExitAndRevisionScreen view={U6_EXIT_REVISION_FIXTURES.exitPrompt} onIntent={onIntent} />,
    );

    const exitBtn = screen.getByRole('button', { name: 'Leave exchange round' });
    await user.click(exitBtn);

    const dialog = screen.getByRole('dialog', { name: 'Leave this exchange round?' });
    expect(dialog).toBeInTheDocument();
    expect(onIntent).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(exitBtn).toHaveFocus();

    await user.click(exitBtn);
    await user.click(screen.getByRole('button', { name: 'Confirm exit' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'confirm-exit-round',
      roomId: 'room-kerala-books',
      roundVersion: 1,
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('blocks exit after sent and renders withdrawn confirmation cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <ExitAndRevisionScreen
        view={U6_EXIT_REVISION_FIXTURES.exitBlockedAlreadySent}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText(/Exit blocked:/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Leave exchange/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Return to purchase progress' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'open-purchase-progress',
      roomId: 'room-kerala-books',
      roundVersion: 1,
    });
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <ExitAndRevisionScreen view={U6_EXIT_REVISION_FIXTURES.exitWithdrawn} onIntent={onIntent} />,
    );
    expect(screen.getByText(/Withdrawn:/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Back to My letters' }));
    expect(onIntent).toHaveBeenLastCalledWith({ type: 'back-to-letters' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('mounts zero old recipient, leaker, locked-buyer, pair, or count text on revised-unchanged, revised-sealed, and protection-hold', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const forbiddenStrings = [
      'Frosty Cardamom',
      'Velvet Robin',
      'Amber Thistle',
      'Pine Lantern',
      'Filter coffee beans',
      'candidate',
    ];

    const revisionViews = [
      U6_EXIT_REVISION_FIXTURES.revisionProtectedUnchanged,
      U6_EXIT_REVISION_FIXTURES.revisionReassignedSealed,
      U6_EXIT_REVISION_FIXTURES.protectionHold,
    ];

    for (const view of revisionViews) {
      const serialized = JSON.stringify(view);
      for (const forbidden of forbiddenStrings) {
        expect(serialized).not.toContain(forbidden);
      }

      const { container, unmount } = render(
        <ExitAndRevisionScreen view={view} onIntent={onIntent} />,
      );
      for (const forbidden of forbiddenStrings) {
        expect(container.textContent).not.toContain(forbidden);
      }
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }

    render(
      <ExitAndRevisionScreen
        view={{
          ...U6_EXIT_REVISION_FIXTURES.revisionReassignedSealed,
          roundVersion: Number.POSITIVE_INFINITY,
          previousVersion: Number.NaN,
        }}
        onIntent={onIntent}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Open new sealed letter' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'open-revised-letter',
      roomId: 'room-kerala-books',
      roundVersion: 1,
    });
  });
});
