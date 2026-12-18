import { useId } from 'react';
import { Button } from './Button';
import { Stamp } from './Stamp';
import { TermsStrip } from './TermsStrip';
import { Body, Heading, Secondary } from './Typography';
import {
  normalizeGroupRange,
  toFiniteBudgetInr,
  type FestivalThemeCategory,
  type ThemePreviewCard as ThemePreviewCardContract,
} from '../contracts/themes';

const CATEGORY_LABELS: Record<FestivalThemeCategory, string> = {
  books: 'Books',
  indie: 'Indie',
  handmade: 'Handmade',
};

export interface ThemePreviewCardProps {
  card: ThemePreviewCardContract;
  onUseAsTemplate?: (card: ThemePreviewCardContract) => void;
  className?: string;
}

/**
 * Read-only festival theme preview card (§7, §19, #38):
 * - Always exposes a visible, non-color "Preview only · Not joinable" badge and plain-language note
 * - Labels example terms explicitly so sample IST dates never imply a live joinable room
 * - Emits only a non-admission "Use style in a private room" template intent
 */
export function ThemePreviewCard({ card, onUseAsTemplate, className = '' }: ThemePreviewCardProps) {
  const headingId = useId();
  const groupRange = normalizeGroupRange(card.suggestedGroupMin, card.suggestedGroupMax);
  const safeSampleTerms = {
    ...card.sampleTerms,
    budgetInr: toFiniteBudgetInr(card.sampleTerms.budgetInr),
  };

  return (
    <article
      aria-labelledby={headingId}
      data-theme-category={card.category}
      data-preview-only={String(card.isPreviewOnly)}
      data-joinable={String(card.joinable)}
      className={['sledge-fold flex flex-col gap-5 p-5 sm:p-6', className].filter(Boolean).join(' ')}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-[8px] border border-pine/30 bg-mist px-2.5 py-1 text-sm leading-5 font-semibold text-pine">
              <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" className="shrink-0">
                <rect x="3" y="7" width="10" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
                <path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <span>{card.previewBadgeLabel}</span>
            </span>
            <span className="inline-flex items-center rounded-[8px] border border-pine/25 bg-paper px-2.5 py-1 text-sm leading-5 font-medium text-pine">
              {CATEGORY_LABELS[card.category]}
            </span>
          </div>

          <Heading as="h3" id={headingId} className="break-words text-pine">
            {card.title}
          </Heading>
          <Secondary className="break-words text-pine/85">{card.subtitle}</Secondary>
        </div>

        <Stamp dateLabel={card.postmarkDateLabel} officeLabel="SAMPLE POST" decorative />
      </div>

      <div className="rounded-[12px] border border-pine/20 bg-mist/45 px-4 py-3">
        <Body className="text-sm leading-5 text-pine">{card.nonJoinableNote}</Body>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm leading-5 text-pine">
        <span className="text-pine/85">Example group size</span>
        <span className="tabular-nums font-semibold">
          {groupRange.min}–{groupRange.max} friends
        </span>
      </div>

      <section aria-label={`${card.title} example terms`} className="sledge-perforated flex flex-col gap-3 pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h4 className="text-base leading-6 font-semibold text-pine">Example terms</h4>
          <Secondary className="text-pine/85">Sample dates only, not a live deadline</Secondary>
        </div>
        <TermsStrip terms={safeSampleTerms} isExample />
      </section>

      {card.sampleWishIdeas.length > 0 ? (
        <section aria-label={`${card.title} sample wish ideas`} className="sledge-perforated flex flex-col gap-2 pt-4">
          <h4 className="text-base leading-6 font-semibold text-pine">Sample wish ideas</h4>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-5 text-pine/90">
            {card.sampleWishIdeas.map((idea) => (
              <li key={idea} className="break-words">
                {idea}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="sledge-perforated flex flex-wrap items-center justify-between gap-3 pt-4">
        <Secondary className="text-pine/85">Starts a new invite-only room with you as host.</Secondary>
        <Button
          variant="primary"
          aria-label={`${card.templateActionLabel}: ${card.title}`}
          onClick={() => onUseAsTemplate?.(card)}
        >
          {card.templateActionLabel}
        </Button>
      </div>
    </article>
  );
}
