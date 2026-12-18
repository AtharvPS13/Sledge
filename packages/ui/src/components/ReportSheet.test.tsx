import { useRef, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ReportSheet } from './ReportSheet';
import type { ReportSheetState } from '../contracts/safety';

const BASE_OPEN_STATE: Extract<ReportSheetState, { kind: 'open' }> = {
  kind: 'open',
  presentation: 'panel',
  headline: 'Send a safety report',
  audience: 'private',
  audienceHintText: 'Sent only to Sledge safety moderators.',
  maxSummaryChars: 500,
  draft: {
    category: '',
    summary: '',
  },
};

describe('ReportSheet', () => {
  it('validates required category and summary, preserves validation errors across busy updates, and guards non-finite limits', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    const { container, rerender } = render(
      <ReportSheet
        state={{ ...BASE_OPEN_STATE, maxSummaryChars: Number.NaN }}
        onSubmit={onSubmit}
      />,
    );

    expect(screen.getByText(/500 of 500 characters remaining\./)).toBeInTheDocument();
    expect(screen.getByText(/Sent only to Sledge safety moderators\./)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send report' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(
      screen.getByText('Choose the category that best fits this report.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Write a brief plain-text summary before sending.'),
    ).toBeInTheDocument();

    // Validation errors remain visible if parent toggles busy state
    rerender(
      <ReportSheet
        state={{ ...BASE_OPEN_STATE, maxSummaryChars: Number.POSITIVE_INFINITY, busy: true }}
        onSubmit={onSubmit}
      />,
    );
    expect(
      screen.getByText('Choose the category that best fits this report.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Write a brief plain-text summary before sending.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sending report…' })).toBeDisabled();

    rerender(
      <ReportSheet
        state={{ ...BASE_OPEN_STATE, maxSummaryChars: 500, busy: false }}
        onSubmit={onSubmit}
      />,
    );
    expect(
      screen.getByText('Choose the category that best fits this report.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /Unwanted invite/i }));
    await user.type(
      screen.getByLabelText(/Plain-text summary/i),
      'Repeated invite from an unfamiliar room.',
    );
    await user.click(screen.getByRole('button', { name: 'Send report' }));

    expect(onSubmit).toHaveBeenCalledWith({
      category: 'unwanted-invite',
      summary: 'Repeated invite from an unfamiliar room.',
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('shows retry error notice while preserving user draft across busy updates', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    const retryState: Extract<ReportSheetState, { kind: 'open' }> = {
      ...BASE_OPEN_STATE,
      draft: {
        category: 'receipt-mismatch',
        summary: 'Prefix mismatch on round v1.',
        roomContextLabel: 'Monsoon Book Club',
      },
      retryError: {
        headline: 'Report not sent',
        message: 'Network timeout while contacting the safety desk. Try again.',
        retryLabel: 'Retry report',
      },
    };

    const { container, rerender } = render(
      <ReportSheet state={retryState} onSubmit={onSubmit} />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Report not sent:');
    expect(screen.getByRole('radio', { name: /Receipt mismatch/i })).toBeChecked();
    expect(screen.getByLabelText(/Plain-text summary/i)).toHaveValue(
      'Prefix mismatch on round v1.',
    );

    rerender(<ReportSheet state={{ ...retryState, busy: true }} onSubmit={onSubmit} />);
    expect(screen.getByLabelText(/Plain-text summary/i)).toHaveValue(
      'Prefix mismatch on round v1.',
    );

    rerender(<ReportSheet state={{ ...retryState, busy: false }} onSubmit={onSubmit} />);
    await user.click(screen.getByRole('button', { name: 'Retry report' }));
    expect(onSubmit).toHaveBeenCalledWith({
      category: 'receipt-mismatch',
      summary: 'Prefix mismatch on round v1.',
      roomContextLabel: 'Monsoon Book Club',
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports modal dialog presentation with Escape focus restoration and submitted confirmation', async () => {
    const user = userEvent.setup();

    function DialogHarness() {
      const triggerRef = useRef<HTMLButtonElement>(null);
      const [sheetState, setSheetState] = useState<ReportSheetState>({ kind: 'closed' });

      return (
        <div>
          <button
            ref={triggerRef}
            type="button"
            onClick={() =>
              setSheetState({
                ...BASE_OPEN_STATE,
                presentation: 'dialog',
                draft: { category: 'privacy-concern', summary: 'Unexpected alias shown.' },
              })
            }
          >
            Open report dialog
          </button>
          <ReportSheet
            state={sheetState}
            returnFocusRef={triggerRef}
            onClose={() => setSheetState({ kind: 'closed' })}
            onSubmit={({ category }) =>
              setSheetState({
                kind: 'submitted',
                presentation: 'dialog',
                headline: 'Safety report received',
                confirmationMessage: 'Logged safely with no draw secrets.',
                category,
                redactedCaseRef: 'SLG-••••-7K2P',
                submittedAtIso: '2026-12-22T10:15:00Z',
              })
            }
          />
        </div>
      );
    }

    const { container } = render(<DialogHarness />);
    const trigger = screen.getByRole('button', { name: 'Open report dialog' });
    expect(trigger).not.toHaveFocus();
    await user.click(trigger);

    expect(screen.getByRole('dialog', { name: 'Send a safety report' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Send report' }));
    expect(screen.getByRole('dialog', { name: 'Safety report received' })).toBeInTheDocument();
    expect(screen.getAllByText('SLG-••••-7K2P').length).toBeGreaterThanOrEqual(1);
    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
