import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U5_RECEIPT_DETAILS_FIXTURES } from '../fixtures/u5Reveal';
import { ReceiptDetailsScreen } from './ReceiptDetailsScreen';

describe('ReceiptDetailsScreen', () => {
  it('gates receipt metadata behind an opened assignment via locked view', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container } = render(
      <ReceiptDetailsScreen
        view={{
          kind: 'locked',
          roomId: 'room-kerala-books',
          roomTitle: 'Monsoon Book Club',
          postmarkDateLabel: '22 DEC',
          viewerAlias: 'Cedar Sparrow',
          assignmentStatus: 'sealed',
          reason: 'Open your letter first before inspecting draw receipt details.',
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText(/Open your letter first/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Commitment metadata' })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getAllByRole('button', { name: 'Back to letter' })[0]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'back-to-letter',
      roomId: 'room-kerala-books',
    });
  });

  it('renders metadata, public record intent, and ConfirmDialog warning before local receipt export', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container } = render(
      <ReceiptDetailsScreen
        view={U5_RECEIPT_DETAILS_FIXTURES.receiptIncluded}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText('91c4e208b6a1')).toBeInTheDocument();
    expect(screen.getByText('memo-tx-5K9mP2xQ8vRt7nW3')).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('fair');
    expect(container.textContent?.toLowerCase()).not.toContain('gift guaranteed');

    await user.click(screen.getByRole('button', { name: 'Inspect public record' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'open-public-record',
      roomId: 'room-kerala-books',
      roundVersion: 2,
      publicRecordRef: 'memo-tx-5K9mP2xQ8vRt7nW3',
    });

    const exportBtn = screen.getByRole('button', { name: 'Export local receipt' });
    await user.click(exportBtn);

    const dialog = screen.getByRole('dialog', { name: 'Export local receipt?' });
    expect(dialog).toBeInTheDocument();
    expect(dialog.textContent).toMatch(/Never paste your local receipt or salt into public block explorers/i);

    await user.click(screen.getByRole('button', { name: 'Cancel export' }));
    expect(exportBtn).toHaveFocus();
    expect(onIntent).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'export-local-receipt' }),
    );

    await user.click(exportBtn);
    await user.click(screen.getAllByRole('button', { name: 'Export local receipt' })[1]);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'export-local-receipt',
      roomId: 'room-kerala-books',
      roundVersion: 2,
    });

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders serverOnly, checking, historical, unavailable, and mismatch receipt views cleanly', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const views = [
      U5_RECEIPT_DETAILS_FIXTURES.receiptChecking,
      U5_RECEIPT_DETAILS_FIXTURES.receiptHistorical,
      U5_RECEIPT_DETAILS_FIXTURES.receiptUnavailable,
      U5_RECEIPT_DETAILS_FIXTURES.receiptMismatch,
      U5_RECEIPT_DETAILS_FIXTURES.receiptServerOnly,
    ];

    for (const view of views) {
      const { container, unmount } = render(
        <ReceiptDetailsScreen view={view} onIntent={onIntent} />,
      );
      expect(await axe(container)).toHaveNoViolations();
      if (view.verification.kind === 'mismatch') {
        await user.click(screen.getByRole('button', { name: 'Report mismatch' }));
        expect(onIntent).toHaveBeenCalledWith({
          type: 'report-mismatch',
          roomId: 'room-kerala-books',
          roundVersion: 2,
          drawNumber: 7,
        });
      }
      unmount();
    }
  });
});
