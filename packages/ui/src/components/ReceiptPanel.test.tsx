import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import type { Verification } from '../contracts/reveal';
import { ReceiptPanel } from './ReceiptPanel';

describe('ReceiptPanel', () => {
  it('renders included state with "Included in draw N" and never uses "fair" or "gift guaranteed"', async () => {
    const { container } = render(
      <ReceiptPanel
        roundVersion={2}
        verification={{
          kind: 'included',
          drawNumber: 7,
          networkLabel: 'Solana devnet',
        }}
      />,
    );

    expect(screen.getByText(/Included in draw 7\./)).toBeInTheDocument();
    expect(container.textContent?.toLowerCase()).not.toContain('fair');
    expect(container.textContent?.toLowerCase()).not.toContain('gift guaranteed');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders serverOnly state with "No public receipt for this exchange"', async () => {
    const { container } = render(
      <ReceiptPanel
        roundVersion={1}
        verification={{
          kind: 'serverOnly',
          note: 'Server record only.',
        }}
      />,
    );

    expect(screen.getByText(/No public receipt for this exchange\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry check' })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders checking, unavailable, historical, and mismatch states with zero buy controls and mismatch report action', async () => {
    const user = userEvent.setup();
    const onRetryCheck = vi.fn();
    const onReportMismatch = vi.fn();

    const states: Verification[] = [
      { kind: 'checking', drawNumber: 3, networkLabel: 'Solana devnet' },
      { kind: 'unavailable', drawNumber: 3, reason: 'Ledger offline.' },
      {
        kind: 'historical',
        drawNumber: 2,
        supersededByVersion: 3,
        reason: 'Replaced by newer draw.',
      },
      {
        kind: 'mismatch',
        drawNumber: 5,
        reason: 'Observed root prefix differs.',
        expectedRootPrefix: 'aaaa1111',
        observedRootPrefix: 'bbbb2222',
      },
    ];

    for (const verification of states) {
      const { container, unmount } = render(
        <ReceiptPanel
          roundVersion={2}
          verification={verification}
          onRetryCheck={onRetryCheck}
          onReportMismatch={onReportMismatch}
        />,
      );

      expect(screen.queryByRole('button', { name: /Acknowledge|Buy|Confirm/i })).not.toBeInTheDocument();
      expect(await axe(container)).toHaveNoViolations();

      if (verification.kind === 'mismatch') {
        await user.click(screen.getByRole('button', { name: 'Report mismatch' }));
        expect(onReportMismatch).toHaveBeenCalledWith(5);
      }
      unmount();
    }
  });

  it('guards non-finite draw and version numbers against NaN or Infinity output', () => {
    const { container } = render(
      <ReceiptPanel
        roundVersion={Number.NaN}
        verification={{
          kind: 'historical',
          drawNumber: Number.POSITIVE_INFINITY,
          supersededByVersion: Number.NaN,
          reason: 'Earlier draw.',
        }}
      />,
    );

    expect(container.textContent).not.toContain('NaN');
    expect(container.textContent).not.toContain('Infinity');
  });
});
