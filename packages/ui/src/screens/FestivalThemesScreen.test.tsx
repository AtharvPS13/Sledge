import { useState } from 'react';
import { createPublicPreviewController } from '../../../../apps/web/public-preview';
import type { FestivalThemesIntent } from '../contracts/themes';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U7_THEMES_FIXTURES, U7_THEMES_SCREEN_FIXTURES } from '../fixtures/u7Themes';
import { FestivalThemesScreen } from './FestivalThemesScreen';

describe('FestivalThemesScreen', () => {
  it('renders all U7 fixtures with zero forbidden live-room/PII data and zero axe violations', async () => {
    const forbiddenStrings = [
      'joinUrl',
      'inviteUrl',
      'inviteToken',
      'liveRoomId',
      'memberEmails',
      'rosterAliases',
      'matchedRecipients',
      'drawMap',
      'privateVetoes',
      'openSeats',
      'spotsLeft',
      'participantCount',
      'Frosty Cardamom',
    ];

    for (const [id, view] of Object.entries(U7_THEMES_SCREEN_FIXTURES)) {
      const serialized = JSON.stringify(view);
      for (const forbidden of forbiddenStrings) {
        expect(serialized, `${id} serialized check`).not.toContain(forbidden);
      }

      const { container, unmount } = render(<FestivalThemesScreen view={view} />);
      for (const forbidden of forbiddenStrings) {
        expect(container.textContent, `${id} DOM check`).not.toContain(forbidden);
      }

      for (const card of container.querySelectorAll('article[data-preview-only="true"]')) {
        expect(card.getAttribute('data-joinable')).toBe('false');
        expect(card.textContent).toContain('Preview only · Not joinable');
        expect(card.textContent).toContain('Example terms');
        expect(card.textContent).not.toMatch(/\b(Join|Enroll|Claim seat)\b/i);
      }

      expect(await axe(container)).toHaveNoViolations();
      unmount();
    }
  });

  it('supports keyboard filtering across Books -> Indie -> Handmade -> empty -> Reset filters with focus recovery to All', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const controller = createPublicPreviewController();
    function Harness() {
      const [view, setView] = useState(controller.view);
      function act(intent: FestivalThemesIntent) {
        onIntent(intent);
        setView(controller.act(intent));
      }
      return <FestivalThemesScreen view={view} onIntent={act} />;
    }
    render(<Harness />);

    const allButton = screen.getByRole('button', { name: 'All' });
    const booksButton = screen.getByRole('button', { name: 'Books' });
    const indieButton = screen.getByRole('button', { name: 'Indie' });
    const handmadeButton = screen.getByRole('button', { name: 'Handmade' });

    expect(allButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('Showing 3 of 3 theme previews.')).toHaveAttribute('role', 'status');

    // Keyboard Books -> Indie -> Handmade
    booksButton.focus();
    await user.keyboard('{Enter}');
    expect(booksButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3, name: 'Winter Paperbacks & Zines' })).toBeInTheDocument();

    indieButton.focus();
    await user.keyboard('{Enter}');
    expect(indieButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3, name: 'Indie Makers & Small Press' })).toBeInTheDocument();

    handmadeButton.focus();
    await user.keyboard('{Enter}');
    expect(handmadeButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 3, name: 'Handmade Post & Tea Craft' })).toBeInTheDocument();

    // Empty query -> empty state -> Reset filters -> focus returns to All and all 3 cards return
    const searchInput = screen.getByLabelText('Filter by keyword');
    await user.type(searchInput, 'ceramics');
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(controller.results()).toHaveLength(0);
    expect(screen.queryByRole('textbox', { name: /email|phone|address|contact/i })).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'No sample themes match these filters' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Showing 0 of 3 theme previews in Handmade matching “ceramics”.'),
    ).toHaveAttribute('role', 'status');

    const resetButton = screen.getByRole('button', { name: 'Reset filters' });
    resetButton.focus();
    await user.keyboard('{Enter}');

    expect(onIntent).toHaveBeenCalledWith({ type: 'reset-theme-filters' });
    expect(allButton).toHaveFocus();
    expect(allButton).toHaveAttribute('aria-pressed', 'true');
    expect(searchInput).toHaveValue('');
    expect(controller.results()).toHaveLength(3);
    expect(controller.view().searchQuery).toBe('');
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByText('Showing 3 of 3 theme previews.')).toHaveAttribute('role', 'status');

    await user.click(
      screen.getByRole('button', { name: 'Use style in a private room: Winter Paperbacks & Zines' }),
    );
    expect(onIntent).toHaveBeenCalledWith({
      type: 'use-theme-for-private-room',
      themeId: 'theme-books-paperbacks',
      category: 'books',
    });
  });

  it('guards non-finite skeletonCount in loading state and wires retry/back intents in error state', async () => {
    const user = userEvent.setup();
    const onIntent = vi.fn();

    const { container, rerender } = render(
      <FestivalThemesScreen
        view={{
          kind: 'loading',
          postmarkDateLabel: '22 DEC',
          skeletonCount: Number.NaN,
        }}
        onIntent={onIntent}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading theme previews…');
    expect(container.querySelectorAll('[aria-hidden="true"] > div.sledge-fold')).toHaveLength(3);
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <FestivalThemesScreen
        view={U7_THEMES_FIXTURES.themesLoadingOrError.view}
        onIntent={onIntent}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Retry loading themes' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'retry-themes-load' });

    await user.click(screen.getByRole('button', { name: 'Back to welcome' }));
    expect(onIntent).toHaveBeenCalledWith({ type: 'back-to-welcome' });
  });
});
