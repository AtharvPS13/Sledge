import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { U7_THEMES_FIXTURES } from '../fixtures/u7Themes';
import { ThemePreviewCard } from './ThemePreviewCard';

describe('ThemePreviewCard', () => {
  it('renders visible non-joinable cues, example terms, wish ideas, and private-room CTA without axe violations', async () => {
    const user = userEvent.setup();
    const onUseAsTemplate = vi.fn();
    const handmadeCard = U7_THEMES_FIXTURES.themesBrowseAll.view.themes[2];

    const { container } = render(
      <ThemePreviewCard card={handmadeCard} onUseAsTemplate={onUseAsTemplate} />,
    );

    const article = screen.getByRole('article', { name: 'Handmade Post & Tea Craft' });
    expect(article).toHaveAttribute('data-preview-only', 'true');
    expect(article).toHaveAttribute('data-joinable', 'false');

    expect(screen.getByText('Preview only · Not joinable')).toBeInTheDocument();
    expect(screen.getByText('Handmade')).toBeInTheDocument();
    expect(screen.getByText('Example terms')).toBeInTheDocument();
    expect(screen.getByText('3–8 friends')).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.getByText('(zero-cost)')).toBeInTheDocument();
    expect(screen.getByText('Sample wish ideas')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\b(Join|Enroll|Claim seat)\b/i);

    await user.click(
      screen.getByRole('button', { name: 'Use style in a private room: Handmade Post & Tea Craft' }),
    );
    expect(onUseAsTemplate).toHaveBeenCalledWith(handmadeCard);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('guards non-finite budgets and clamps group bounds to >= 3', async () => {
    const booksCard = U7_THEMES_FIXTURES.themesBrowseAll.view.themes[0];
    const { container } = render(
      <ThemePreviewCard
        card={{
          ...booksCard,
          suggestedGroupMin: 1,
          suggestedGroupMax: Number.NaN,
          sampleTerms: {
            ...booksCard.sampleTerms,
            budgetInr: Number.POSITIVE_INFINITY,
          },
        }}
      />,
    );

    expect(screen.getByText('3–3 friends')).toBeInTheDocument();
    expect(screen.getByText('₹0')).toBeInTheDocument();
    expect(screen.queryByText(/NaN|Infinity/)).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
