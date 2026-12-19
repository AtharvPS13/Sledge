import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { PromptBoard } from './PromptBoard';
import { U9_LOCAL_PROMPT_SCREEN_FIXTURES } from '../fixtures/u9LocalPrompt';
import type { LocalPromptRoomView } from '../contracts/localPrompt';

function assertNoForbiddenControls(container: HTMLElement) {
  expect(container.querySelectorAll('textarea')).toHaveLength(0);
  expect(container.querySelectorAll('input[type="text"]')).toHaveLength(0);
  expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);
  expect(container.querySelectorAll('input[type="email"]')).toHaveLength(0);
  expect(container.querySelectorAll('input[type="tel"]')).toHaveLength(0);
  expect(container.querySelectorAll('input[type="url"]')).toHaveLength(0);
  expect(container.querySelectorAll('a[href]')).toHaveLength(0);
}

function renderBoard(view: LocalPromptRoomView, onIntent = vi.fn()) {
  return {
    onIntent,
    ...render(
      <PromptBoard
        viewerAlias={view.viewerAlias}
        revision={view.revision}
        canRefresh={view.canRefresh}
        consent={view.consent}
        composer={view.composer}
        board={view.board}
        onIntent={onIntent}
      />,
    ),
  };
}

describe('PromptBoard', () => {
  it('distinguishes missing-board from empty board and explains reversible consent rules', async () => {
    const user = userEvent.setup();
    const { container, rerender, onIntent } = renderBoard(
      U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptMissingBoard,
    );

    expect(screen.getByText('FrostFinch')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Prompt board unavailable' })).toBeInTheDocument();
    expect(screen.getAllByText(/Seat approval alone does not opt you in/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Withdrawing consent removes your prior answers/i)).toBeInTheDocument();
    assertNoForbiddenControls(container);
    expect(await axe(container)).toHaveNoViolations();

    const consentCheckbox = screen.getByRole('checkbox', {
      name: /Opt in to preset room prompts/i,
    });
    expect(consentCheckbox).not.toBeChecked();
    await user.click(consentCheckbox);
    expect(onIntent).toHaveBeenCalledWith({
      type: 'promptConsent',
      policyVersion: 1,
      accepted: true,
    });

    rerender(
      <PromptBoard
        viewerAlias={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.viewerAlias}
        revision={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.revision}
        canRefresh={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.canRefresh}
        consent={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.consent}
        composer={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.composer}
        board={U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptEmptyBoard.board}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'No preset answers yet' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Prompt board unavailable' })).not.toBeInTheDocument();
    assertNoForbiddenControls(container);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports keyboard choice selection, hide, and report on visible and hidden entries without exposing hidden details', async () => {
    const user = userEvent.setup();
    const { container, onIntent } = renderBoard(U9_LOCAL_PROMPT_SCREEN_FIXTURES.localPromptActive);

    // Preset Books/Cocoa choice selection
    const booksRadio = screen.getByRole('radio', { name: 'Books' });
    const cocoaRadio = screen.getByRole('radio', { name: 'Cocoa' });
    await booksRadio.focus();
    await user.click(cocoaRadio);
    expect(cocoaRadio).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Post preset answer' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'prompt',
      promptId: 'BooksOrCocoa',
      choice: 'Cocoa',
    });

    // Visible entries have Hide and Report
    expect(screen.getByText('CedarOwl')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide answer from CedarOwl' }));
    expect(onIntent).toHaveBeenCalledWith({
      type: 'hidePrompt',
      contentId: '11111111-1111-4111-8111-111111111101',
    });

    // Hidden entry has ONLY Report button (no choice, no alias, no Hide)
    const hiddenItem = screen.getByTestId('prompt-entry-11111111-1111-4111-8111-111111111103');
    expect(hiddenItem).toHaveTextContent('Hidden response');
    expect(hiddenItem).toHaveTextContent('11111111-1111-4111-8111-111111111103');
    expect(hiddenItem).not.toHaveTextContent('Books');
    expect(hiddenItem).not.toHaveTextContent('Cocoa');
    expect(hiddenItem.querySelectorAll('button')).toHaveLength(1);

    await user.click(
      screen.getByRole('button', {
        name: 'Report hidden answer 11111111-1111-4111-8111-111111111103',
      }),
    );
    expect(onIntent).toHaveBeenCalledWith({
      type: 'openReportPrompt',
      contentId: '11111111-1111-4111-8111-111111111103',
    });

    assertNoForbiddenControls(container);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders cooldown, limit-reached, stale-revision, blocked, paused, unavailable-reviewer, post-draw, and loading states cleanly', async () => {
    const user = userEvent.setup();
    const stateKeys = [
      'localPromptLoading',
      'localPromptCooldown',
      'localPromptLimitReached',
      'localPromptStaleRevision',
      'localPromptBlocked',
      'localPromptPaused',
      'localPromptUnavailableReviewer',
      'localPromptPostDraw',
    ] as const;

    for (const key of stateKeys) {
      const view = U9_LOCAL_PROMPT_SCREEN_FIXTURES[key];
      const onIntent = vi.fn();
      const { container, unmount } = renderBoard(view, onIntent);

      assertNoForbiddenControls(container);
      expect(await axe(container)).toHaveNoViolations();

      if (key === 'localPromptCooldown' || key === 'localPromptLimitReached') {
        expect(screen.getByRole('button', { name: 'Post preset answer' })).toBeDisabled();
      }
      if (key === 'localPromptStaleRevision') {
        await user.click(screen.getByRole('button', { name: 'Refresh room' }));
        expect(onIntent).toHaveBeenCalledWith({ type: 'refresh' });
      }
      if (key === 'localPromptBlocked') {
        expect(screen.getByText(/Hide an answer before blocking/i)).toBeInTheDocument();
      }
      if (key === 'localPromptPostDraw') {
        expect(screen.getAllByText(/never influence matching/i).length).toBeGreaterThanOrEqual(1);
      }
      unmount();
    }
  });
});
