import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { TermsStrip } from './TermsStrip';

describe('TermsStrip', () => {
  it('renders ₹0 budget, IST join/send/open dates, gift mode, and settlement mode label without axe violations', async () => {
    const { container } = render(
      <TermsStrip
        terms={{
          title: 'Studio Chai Circle',
          budgetInr: 0,
          joinByIso: '2026-12-20T14:30:00Z',
          sendByIso: '2026-12-24T15:00:00Z',
          openAtIso: '2026-12-26T04:30:00Z',
          giftMode: 'handmade',
          settlementMode: 'server-only',
        }}
      />,
    );

    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('(zero-cost)')).toBeInTheDocument();
    expect(screen.getAllByText(/IST$/)).toHaveLength(3);
    expect(screen.getByText('Handmade gift (no address stored)')).toBeInTheDocument();
    expect(screen.getByText('Server-only draw record')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('guards non-finite budgetInr and displays Solana devnet memo commitment label', async () => {
    const { container } = render(
      <TermsStrip
        terms={{
          title: 'Monsoon Book Club',
          budgetInr: Number.NaN,
          joinByIso: '2026-12-19T14:30:00Z',
          sendByIso: '2026-12-22T12:30:00Z',
          openAtIso: '2026-12-25T04:30:00Z',
          giftMode: 'bought',
          settlementMode: 'solana-devnet-memo',
        }}
      />,
    );

    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('Solana devnet memo commitment')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
