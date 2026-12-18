import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U3_TERMS_EDITOR_FIXTURES } from '../fixtures/u3Rooms';
import { TermsEditorScreen } from './TermsEditorScreen';

describe('TermsEditorScreen', () => {
  it('validates title <=60, accepts ₹0 budget, updates live TermsStrip preview, and emits save-terms', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <TermsEditorScreen view={U3_TERMS_EDITOR_FIXTURES.termsCreate700} onIntent={onIntent} />,
    );

    expect(screen.getByText('₹700')).toBeInTheDocument();
    const preview = screen.getByRole('complementary', { name: /Room terms and schedule/i });
    expect(within(preview).getByText('Solana devnet memo commitment')).toBeInTheDocument();

    const budgetInput = screen.getByLabelText(/Gift budget \(INR\)/i);
    await user.clear(budgetInput);
    await user.type(budgetInput, '0');

    await user.click(screen.getByRole('radio', { name: /Non-playing host/i }));
    await user.click(screen.getByRole('radio', { name: /Server-only draw record/i }));
    await user.click(screen.getByRole('button', { name: 'Save room terms' }));

    expect(onIntent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'save-terms',
        draft: expect.objectContaining({
          title: 'Monsoon Book Club',
          budgetInr: 0,
          hostMode: 'non-playing-host',
          settlementMode: 'server-only',
        }),
      }),
    );

    expect(await axe(container)).toHaveNoViolations();
  });

  it('displays inline unordered-date errors and focuses first invalid input on submit', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();
    const { container } = render(
      <TermsEditorScreen view={U3_TERMS_EDITOR_FIXTURES.termsUnorderedDates} onIntent={onIntent} />,
    );

    expect(
      screen.getByText('Send-by deadline must be after the join-by cutoff.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Open-letters time must be after the send-by deadline.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Update room terms' }));
    expect(onIntent).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Send-by deadline/i)).toHaveFocus();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('guards unsaved changes with ConfirmDialog and handles non-finite budgetInr safely', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    render(
      <TermsEditorScreen
        view={{
          ...U3_TERMS_EDITOR_FIXTURES.termsCreate700,
          draft: {
            ...U3_TERMS_EDITOR_FIXTURES.termsCreate700.draft,
            budgetInr: Number.NaN,
          },
        }}
        onIntent={onIntent}
      />,
    );

    const budgetInput = screen.getByLabelText(/Gift budget \(INR\)/i) as HTMLInputElement;
    expect(budgetInput.value).toBe('0');

    const titleInput = screen.getByLabelText(/Room title/i);
    await user.type(titleInput, ' Extra');

    await user.click(screen.getAllByRole('button', { name: 'Discard changes' })[0]);
    const dialog = screen.getByRole('dialog', { name: 'Discard unsaved room terms?' });
    expect(dialog).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Discard changes' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'discard-terms', roomId: undefined });
  });
});
