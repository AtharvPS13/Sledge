import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { LocalPromptRoomScreen } from './LocalPromptRoomScreen';
import { U9_LOCAL_PROMPT_SCREEN_FIXTURES } from '../fixtures/u9LocalPrompt';
import type { LocalPromptIntent, LocalPromptRoomView } from '../contracts/localPrompt';

describe('LocalPromptRoomScreen', () => {
  it('renders every U9 fixture with zero axe violations, zero forbidden elements, and zero leaked reporter or pairing data', async () => {
    const forbiddenStrings = [
      'reporterId',
      'reporterAlias',
      'reporterEmail',
      'pairingGraph',
      'drawMap',
      'matchedRecipient',
      'Frosty Cardamom',
      'Velvet Robin',
    ];

    for (const [id, view] of Object.entries(U9_LOCAL_PROMPT_SCREEN_FIXTURES)) {
      const serialized = JSON.stringify(view);
      for (const forbidden of forbiddenStrings) {
        expect(serialized, `${id} serialized check`).not.toContain(forbidden);
      }

      const { container, unmount } = render(<LocalPromptRoomScreen view={view} />);
      const main = container.querySelector('main');
      expect(main, `${id} main landmark`).not.toBeNull();
      expect(main!.querySelectorAll('textarea')).toHaveLength(0);
      expect(main!.querySelectorAll('input[type="text"]')).toHaveLength(0);
      expect(main!.querySelectorAll('input[type="file"]')).toHaveLength(0);
      expect(main!.querySelectorAll('a[href]')).toHaveLength(0);

      for (const forbidden of forbiddenStrings) {
        expect(container.textContent, `${id} DOM check`).not.toContain(forbidden);
      }

      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('opens the private report dialog from a hidden entry, validates category, submits reportPrompt, and restores focus on Escape/Done', async () => {
    const user = userEvent.setup();
    const emitted: LocalPromptIntent[] = [];

    function Harness() {
      const [view, setView] = useState<LocalPromptRoomView>(
        U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptActive,
      );

      return (
        <LocalPromptRoomScreen
          view={view}
          onIntent={(intent) => {
            emitted.push(intent);
            if (intent.type === 'openReportPrompt') {
              setView((prev) => ({
                ...prev,
                reportSheet: {
                  kind: 'open',
                  presentation: 'dialog',
                  contentId: intent.contentId,
                  entryKind: 'hidden',
                  selectedCategory: '',
                },
              }));
            } else if (intent.type === 'closeReportPrompt') {
              setView((prev) => ({
                ...prev,
                reportSheet: { kind: 'closed' },
              }));
            } else if (intent.type === 'reportPrompt') {
              setView((prev) => ({
                ...prev,
                reportSheet: {
                  kind: 'submitted',
                  presentation: 'dialog',
                  contentId: intent.contentId,
                  category: intent.category,
                  redactedCaseRef: 'SLG-••••-9P4M',
                  confirmationMessage:
                    'Private case logged for independent reviewers. A report alone does not suspend anyone.',
                },
              }));
            }
          }}
        />
      );
    }

    const { container } = render(<Harness />);
    const hiddenReportBtn = screen.getByRole('button', {
      name: 'Report hidden answer 11111111-1111-4111-8111-111111111103',
    });

    await hiddenReportBtn.focus();
    await user.keyboard('{Enter}');

    const dialog = screen.getByRole('dialog', { name: 'Report preset prompt answer' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText(/A report alone does not suspend anyone/i)).toBeInTheDocument();
    expect(within(dialog).getByText('11111111-1111-4111-8111-111111111103')).toBeInTheDocument();
    expect(dialog.querySelectorAll('textarea')).toHaveLength(0);

    // Escape closes and restores focus to the hidden entry's Report button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hiddenReportBtn).toHaveFocus();

    // Reopen, test missing category validation, then submit Privacy
    await user.keyboard('{Enter}');
    const reopenedDialog = screen.getByRole('dialog', { name: 'Report preset prompt answer' });
    await user.click(within(reopenedDialog).getByRole('button', { name: 'Send private report' }));
    expect(
      within(reopenedDialog).getByText(/Choose a category before sending/i),
    ).toBeInTheDocument();

    await user.click(within(reopenedDialog).getByRole('radio', { name: /Privacy/i }));
    await user.click(within(reopenedDialog).getByRole('button', { name: 'Send private report' }));

    expect(emitted).toContainEqual({
      type: 'reportPrompt',
      contentId: '11111111-1111-4111-8111-111111111103',
      category: 'Privacy',
    });
    expect(screen.getByText('SLG-••••-9P4M')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(hiddenReportBtn).toHaveFocus();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('enforces explicit case review capability flags and preset reason validation without permission inference', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { rerender } = render(
      <LocalPromptRoomScreen
        view={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptForbiddenRole}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText(/Review restricted:/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record review decision' })).not.toBeInTheDocument();

    rerender(
      <LocalPromptRoomScreen
        view={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptMissingReason}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByText(/Reason required:/i)).toBeInTheDocument();
    expect(
      screen.getByText('Choose a preset review reason before submitting.'),
    ).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: 'Record review decision' });
    await user.click(submitBtn);
    expect(onIntent).not.toHaveBeenCalled();

    await user.click(screen.getByRole('radio', { name: 'Evidence reviewed' }));
    await user.click(submitBtn);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'reviewDecision',
      caseId: '22222222-2222-4222-8222-222222222202',
      action: 'Quarantine',
      reason: 'Evidence reviewed',
    });

    rerender(
      <LocalPromptRoomScreen
        view={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptRefreshConflict}
        onIntent={onIntent}
      />,
    );
    expect(screen.getByText(/Refresh needed:/i)).toBeInTheDocument();
    const refreshButtons = screen.getAllByRole('button', { name: 'Refresh room' });
    await user.click(refreshButtons[0]);
    expect(onIntent).toHaveBeenCalledWith({ type: 'refresh' });
  });

  it('guards non-finite counters safely', () => {
    const base = U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptCooldown;
    render(
      <LocalPromptRoomScreen
        view={{
          ...base,
          revision: Number.NaN,
          composer: {
            ...base.composer,
            postsUsed: Number.POSITIVE_INFINITY,
            maxPosts: Number.NaN,
            cooldownSecondsRemaining: Number.NaN,
          },
          board: {
            kind: 'cooldown',
            headline: base.board.headline,
            explanation: base.board.explanation,
            retryAfterSeconds: Number.NaN,
            prompts: base.board.kind === 'cooldown' ? base.board.prompts : [],
          },
        }}
      />,
    );

    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
  });
});
