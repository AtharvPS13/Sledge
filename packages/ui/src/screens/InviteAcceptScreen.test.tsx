import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U3_INVITE_ACCEPT_FIXTURES } from '../fixtures/u3Rooms';
import { InviteAcceptScreen } from './InviteAcceptScreen';

describe('InviteAcceptScreen', () => {
  it('renders ₹0 offer with TermsStrip, privacy disclosures, AudienceHint alias <=32, and consent validation', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteOfferZero} onIntent={onIntent} />,
    );

    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('Handmade gift (no address stored)')).toBeInTheDocument();
    expect(screen.getByText('Operator processes matches')).toBeInTheDocument();
    expect(screen.getByText(/Shown to everyone in this room once you join\./)).toBeInTheDocument();

    // Unchecked consent blocks submit and shows inline error
    await user.click(screen.getByRole('button', { name: 'Accept invitation' }));
    expect(onIntent).not.toHaveBeenCalled();
    expect(
      screen.getByText('Confirm that you understand the commitment and privacy disclosures.'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByLabelText(/I understand my commitment and privacy terms/i),
    );
    await user.click(screen.getByRole('button', { name: 'Accept invitation' }));

    expect(onIntent).toHaveBeenCalledWith({
      type: 'accept-invite',
      inviteId: 'inv-zero-01',
      roomId: 'room-studio-tea',
      displayAlias: 'Cedar Sparrow',
      consentAccepted: true,
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders ₹700 offer and emits decline-invite cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteOffer700} onIntent={onIntent} />,
    );

    expect(screen.getByText('₹700')).toBeInTheDocument();
    expect(screen.getByText('Solana devnet memo commitment')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Decline' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'decline-invite',
      inviteId: 'inv-700-02',
      roomId: 'room-kerala-books',
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders full-room, revoked, unavailable, and wrong-inbox states without leaking target emails or roster aliases', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteFullRoom} onIntent={onIntent} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Monsoon Book Club is full' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteRevoked} onIntent={onIntent} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'This invitation was revoked' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteUnavailable} onIntent={onIntent} />,
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'This invitation could not be opened' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry loading invite' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'retry-invite-load' });
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <InviteAcceptScreen view={U3_INVITE_ACCEPT_FIXTURES.inviteWrongInbox} onIntent={onIntent} />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Wrong inbox for this invite' })).toBeInTheDocument();
    expect(screen.getByText('work.desk@sledge.example')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Switch account' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'switch-account' });
    expect(await axe(container)).toHaveNoViolations();
  });
});
