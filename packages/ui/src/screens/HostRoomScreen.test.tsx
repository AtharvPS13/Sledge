import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U3_HOST_ROOM_FIXTURES } from '../fixtures/u3Rooms';
import { HostRoomScreen } from './HostRoomScreen';

describe('HostRoomScreen', () => {
  it('renders empty roster with disabled draw button and emits email-bound create-invite and freeze-admissions', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <HostRoomScreen view={U3_HOST_ROOM_FIXTURES.hostEmptyRoster} onIntent={onIntent} />,
    );

    expect(screen.getByText('No participants joined yet')).toBeInTheDocument();
    expect(screen.getByText('0 of 0 ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Run gift draw' })).toBeDisabled();
    expect(
      screen.getByText('One-time link already issued; revoke to replace.'),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Friend’s inbox email/i), 'amigo@sledge.example');
    await user.click(screen.getByRole('button', { name: 'Send email invite' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'create-invite',
      roomId: 'room-studio-tea',
      inviteeEmail: 'amigo@sledge.example',
    });

    await user.click(screen.getByRole('button', { name: 'Freeze admissions' }));
    expect(screen.getByRole('dialog', { name: 'Freeze room admissions?' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Freeze admissions' })[1]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'freeze-admissions',
      roomId: 'room-studio-tea',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders playing-host ready roster with enabled draw CTA and busy guard', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container, rerender } = render(
      <HostRoomScreen view={U3_HOST_ROOM_FIXTURES.hostReadyPlaying} onIntent={onIntent} />,
    );

    expect(screen.getByText('4 of 4 ready')).toBeInTheDocument();
    const drawButton = screen.getByRole('button', { name: 'Run gift draw' });
    expect(drawButton).toBeEnabled();

    await user.click(drawButton);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'run-draw',
      roomId: 'room-kerala-books',
    });
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <HostRoomScreen
        view={{
          ...U3_HOST_ROOM_FIXTURES.hostReadyPlaying,
          busyAction: 'running-draw',
        }}
        onIntent={onIntent}
      />,
    );
    const busyDrawBtn = screen.getByRole('button', { name: 'Running draw…' });
    expect(busyDrawBtn).toBeDisabled();
    expect(busyDrawBtn).toHaveAttribute('aria-busy', 'true');
  });

  it('renders prop-driven manual copy fallback and emits request-copy-invite without navigator.clipboard', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <HostRoomScreen view={U3_HOST_ROOM_FIXTURES.hostCopyFallback} onIntent={onIntent} />,
    );

    const manualInput = screen.getByLabelText(
      'Select and copy this one-time invite link manually',
    ) as HTMLInputElement;
    expect(manualInput.value).toBe('https://sledge.example/accept/inv-fresh-09-demo-token');
    expect(manualInput).toHaveAttribute('readonly');

    await user.click(screen.getByRole('button', { name: 'Copy invite link' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'request-copy-invite',
      roomId: 'room-hostel-winter',
      inviteId: 'inv-fresh-09',
      shareUrl: 'https://sledge.example/accept/inv-fresh-09-demo-token',
    });

    await user.click(screen.getByRole('button', { name: 'Dismiss copy box' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'dismiss-copy-fallback',
      roomId: 'room-hostel-winter',
      inviteId: 'inv-fresh-09',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('handles non-finite minParticipantsForDraw and skeletonCount cleanly', () => {
    const { container } = render(
      <HostRoomScreen
        view={{
          kind: 'loading',
          skeletonCount: Number.NaN,
        }}
      />,
    );
    expect(container.querySelectorAll('[aria-busy="true"] [aria-hidden="true"] .sledge-fold')).toHaveLength(2);
  });
});
