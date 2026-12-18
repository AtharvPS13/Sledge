import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { PurchaseProgressView } from '../contracts/purchaseExit';
import { U6_PURCHASE_PROGRESS_FIXTURES } from '../fixtures/u6PurchaseExit';
import { PurchaseProgressScreen } from './PurchaseProgressScreen';

describe('PurchaseProgressScreen', () => {
  it('distinguishes unlocked, pending, and protected lock states with non-color cues and ConfirmDialog on bought/sent/received', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <PurchaseProgressScreen
        view={U6_PURCHASE_PROGRESS_FIXTURES.purchaseUnreserved}
        onIntent={onIntent}
      />,
    );

    expect(screen.getAllByText('Unlocked — reserve before buying').length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: 'Reserve gift to lock match' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'advance-fulfilment',
      roomId: 'room-kerala-books',
      roundVersion: 1,
      assignmentId: 'asgn-monsoon-v1-04',
      nextStage: 'reserved',
    });
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <PurchaseProgressScreen
        view={U6_PURCHASE_PROGRESS_FIXTURES.purchasePendingLock}
        onIntent={onIntent}
      />,
    );
    const pendingBadge = screen
      .getByText('Pending lock — wait before buying', { selector: 'p.font-semibold' })
      .closest('[role="status"]');
    expect(pendingBadge).not.toBeNull();
    expect(pendingBadge?.className).toContain('border-dashed');
    const pendingBtn = screen.getByRole('button', { name: 'Locking reservation…' });
    expect(pendingBtn).toBeDisabled();
    expect(pendingBtn).toHaveAttribute('aria-busy', 'true');
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <PurchaseProgressScreen
        view={U6_PURCHASE_PROGRESS_FIXTURES.purchaseReservedProtected}
        onIntent={onIntent}
      />,
    );
    const protectedBadge = screen
      .getByText('Protected — locked against repair', { selector: 'p.font-semibold' })
      .closest('[role="status"]');
    expect(protectedBadge).not.toBeNull();
    expect(protectedBadge?.className).toContain('border-solid');
    expect(protectedBadge).toHaveAttribute('data-surface', 'pine');

    const boughtBtn = screen.getByRole('button', { name: 'Confirm gift bought' });
    await user.click(boughtBtn);
    expect(screen.getByRole('dialog', { name: 'Lock gift as bought?' })).toBeInTheDocument();
    expect(onIntent).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Keep current stage' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(boughtBtn).toHaveFocus();

    await user.click(boughtBtn);
    await user.click(screen.getByRole('button', { name: 'Lock as bought' }));
    expect(onIntent).toHaveBeenLastCalledWith({
      type: 'advance-fulfilment',
      roomId: 'room-kerala-books',
      roundVersion: 1,
      assignmentId: 'asgn-monsoon-v1-04',
      nextStage: 'bought',
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports handmade reserved -> sent -> received path without Bought step', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const reservedHandmade: PurchaseProgressView = {
      ...U6_PURCHASE_PROGRESS_FIXTURES.purchaseHandmadeSent,
      stage: 'reserved',
    };

    const { rerender } = render(
      <PurchaseProgressScreen view={reservedHandmade} onIntent={onIntent} />,
    );

    expect(screen.queryByText(/\. Bought/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm gift sent' }));
    expect(screen.getByRole('dialog', { name: 'Lock gift as sent?' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lock as sent' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'advance-fulfilment',
      roomId: 'room-studio-tea',
      roundVersion: 1,
      assignmentId: 'asgn-chai-v1-01',
      nextStage: 'sent',
    });

    rerender(
      <PurchaseProgressScreen
        view={U6_PURCHASE_PROGRESS_FIXTURES.purchaseHandmadeSent}
        onIntent={onIntent}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Confirm gift received' }));
    await user.click(screen.getByRole('button', { name: 'Confirm received' }));
    expect(onIntent).toHaveBeenLastCalledWith({
      type: 'advance-fulfilment',
      roomId: 'room-studio-tea',
      roundVersion: 1,
      assignmentId: 'asgn-chai-v1-01',
      nextStage: 'received',
    });
  });

  it('disables spending controls on checking, unavailable, historical verification or pending ack, and hides recipient on runtime mismatch', () => {
    const base = U6_PURCHASE_PROGRESS_FIXTURES.purchaseUnreserved;
    const gatedVerifications = [
      { kind: 'checking', drawNumber: 4, networkLabel: 'Solana devnet' },
      { kind: 'unavailable', drawNumber: 4, reason: 'Ledger unreachable.' },
      { kind: 'historical', drawNumber: 3, supersededByVersion: 4, reason: 'Old version.' },
    ] as const;

    for (const verification of gatedVerifications) {
      const { unmount } = render(
        <PurchaseProgressScreen view={{ ...base, verification }} />,
      );
      expect(screen.getByRole('button', { name: 'Reserve gift to lock match' })).toBeDisabled();
      unmount();
    }

    const { rerender, container } = render(
      <PurchaseProgressScreen
        view={{ ...base, requiresAck: true, ackCompleted: false, roundVersion: Number.NaN }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Reserve gift to lock match' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Acknowledge version 1' })).toBeEnabled();

    // Runtime defense-in-depth if malformed mismatch verification reaches component
    const malformedMismatch = {
      ...base,
      verification: {
        kind: 'mismatch',
        drawNumber: 4,
        networkLabel: 'Solana devnet',
        reason: 'Root prefix mismatch.',
      } as unknown as PurchaseProgressView['verification'],
    };
    rerender(<PurchaseProgressScreen view={malformedMismatch} />);
    expect(container.textContent).not.toContain('Frosty Cardamom');
    expect(container.textContent).not.toContain('Filter coffee beans');
    expect(screen.getByText(/Root prefix mismatch\./)).toBeInTheDocument();
  });

  it('renders completed received state with zero axe violations', async () => {
    const { container } = render(
      <PurchaseProgressScreen view={U6_PURCHASE_PROGRESS_FIXTURES.purchaseReceivedComplete} />,
    );
    const notice = screen.getByText(/Delivery is confirmed/).closest('[role="status"]');
    expect(notice).toBeInTheDocument();
    expect(notice).not.toHaveTextContent(U6_PURCHASE_PROGRESS_FIXTURES.purchaseReceivedComplete.recipient.displayAlias);
    expect(screen.queryByRole('button', { name: /Confirm gift/i })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
