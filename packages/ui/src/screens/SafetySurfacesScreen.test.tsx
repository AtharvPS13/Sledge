import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U8_SAFETY_FIXTURES, U8_SAFETY_SCREEN_FIXTURES } from '../fixtures/u8Safety';
import { SafetySurfacesScreen } from './SafetySurfacesScreen';

describe('SafetySurfacesScreen', () => {
  it('renders all U8 fixtures with zero axe violations and zero forbidden secret/draw data', async () => {
    const forbiddenStrings = [
      'Frosty Cardamom',
      'Velvet Robin',
      'drawMap',
      'matchedRecipient',
      'peerWishes',
      'privateVetoes',
      'giverAlias',
      'candidateCount',
    ];

    for (const [id, view] of Object.entries(U8_SAFETY_SCREEN_FIXTURES)) {
      const serialized = JSON.stringify(view);
      for (const forbidden of forbiddenStrings) {
        expect(serialized, `${id} serialized check`).not.toContain(forbidden);
      }

      const { container, unmount } = render(<SafetySurfacesScreen view={view} />);
      for (const forbidden of forbiddenStrings) {
        expect(container.textContent, `${id} DOM check`).not.toContain(forbidden);
      }
      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('guards non-finite active room counts safely', () => {
    render(
      <SafetySurfacesScreen
        view={{
          ...U8_SAFETY_FIXTURES.safetyDeletionBlocked.view,
          account: {
            ...U8_SAFETY_FIXTURES.safetyDeletionBlocked.view.account,
            activeRoomCount: Number.NaN,
          },
          deletion: {
            ...U8_SAFETY_FIXTURES.safetyDeletionBlocked.view.deletion,
            activeRoomCount: Number.POSITIVE_INFINITY,
          },
        }}
      />,
    );

    expect(screen.getAllByText(/0 active rooms/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });

  it('gates account deletion behind ConfirmDialog with Escape focus restoration and unmounts account details when signed out', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <SafetySurfacesScreen
        view={U8_SAFETY_FIXTURES.safetyAccountEligible.view}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText('Cedar Sparrow')).toBeInTheDocument();
    expect(screen.getByText('sparrow@postbox.example')).toBeInTheDocument();

    const deleteTrigger = screen.getByRole('button', { name: 'Delete account' });
    await user.click(deleteTrigger);

    const dialog = screen.getByRole('dialog', { name: 'Delete your Sledge account?' });
    expect(dialog).toBeInTheDocument();
    expect(onIntent).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(deleteTrigger).toHaveFocus();

    await user.click(deleteTrigger);
    await user.click(screen.getByRole('button', { name: 'Confirm delete account' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'confirm-delete-account' });

    // Transition to signed-out deleted view immediately unmounts prior alias & inbox
    rerender(
      <SafetySurfacesScreen
        view={U8_SAFETY_FIXTURES.safetyDeletionSignedOut.view}
        onIntent={onIntent}
      />,
    );

    expect(screen.queryByText('Cedar Sparrow')).not.toBeInTheDocument();
    expect(screen.queryByText('sparrow@postbox.example')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Account deleted' })).toBeInTheDocument();
    expect(screen.getByText(/Signed out:/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Return to welcome' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'return-to-welcome' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('wires blocked-deletion and retry-deletion recovery actions cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { rerender } = render(
      <SafetySurfacesScreen
        view={U8_SAFETY_FIXTURES.safetyDeletionBlocked.view}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText(/Deletion blocked:/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete account' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View active rooms' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'open-active-rooms' });

    rerender(
      <SafetySurfacesScreen
        view={U8_SAFETY_FIXTURES.safetyDeletionRetryError.view}
        onIntent={onIntent}
      />,
    );
    expect(screen.getByText(/Could not delete account yet:/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry account deletion' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'retry-delete-account' });
  });
});
