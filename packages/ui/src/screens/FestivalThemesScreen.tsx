import { useEffect, useRef, useState } from 'react';
import { Button } from '../components/Button';
import { TextField } from '../components/Fields';
import { LetterShell } from '../components/LetterShell';
import { Notice } from '../components/Notice';
import { Stamp } from '../components/Stamp';
import { ThemePreviewCard } from '../components/ThemePreviewCard';
import { Body, Display, Heading, Secondary } from '../components/Typography';
import {
  toFiniteSkeletonCount,
  type FestivalThemeFilter,
  type FestivalThemesIntent,
  type FestivalThemesView,
  type ThemePreviewCard as ThemePreviewCardContract,
} from '../contracts/themes';

export interface FestivalThemesScreenProps {
  view: FestivalThemesView;
  onIntent?: (intent: FestivalThemesIntent) => void;
}

const CATEGORY_FILTERS: ReadonlyArray<{ id: FestivalThemeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'books', label: 'Books' },
  { id: 'indie', label: 'Indie' },
  { id: 'handmade', label: 'Handmade' },
];

const CATEGORY_FILTER_LABELS: Record<FestivalThemeFilter, string> = {
  all: 'All',
  books: 'Books',
  indie: 'Indie',
  handmade: 'Handmade',
};

function matchesThemeQuery(card: ThemePreviewCardContract, normalizedQuery: string): boolean {
  if (!normalizedQuery) return true;
  const haystack = [
    card.title,
    card.subtitle,
    card.category,
    card.nonJoinableNote,
    card.sampleTerms.title,
    card.sampleTerms.giftMode,
    ...card.sampleWishIdeas,
  ]
    .join(' ')
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

function ThemesAside({ postmarkDateLabel }: { postmarkDateLabel: string }) {
  return (
    <section aria-labelledby="themes-aside-heading" className="sledge-fold flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Heading as="h2" id="themes-aside-heading">
            How private rooms work
          </Heading>
          <Secondary className="mt-1 text-pine/85">Read-only templates</Secondary>
        </div>
        <Stamp dateLabel={postmarkDateLabel} officeLabel="SAMPLE POST" decorative />
      </div>

      <ul className="sledge-perforated flex list-disc flex-col gap-2.5 pt-4 pl-5 text-sm leading-5 text-pine/90">
        <li>Theme cards are inspiration templates only—there are no public rooms or open seats.</li>
        <li>Picking a style starts a new private room where only people with your invite link can enter.</li>
        <li>You can change the budget, deadlines, and gift mode before sending invites.</li>
        <li>Mailing addresses, phone numbers, and wallet keys are never collected here.</li>
      </ul>
    </section>
  );
}

function ThemesLoadingSkeleton({
  postmarkDateLabel,
  skeletonCount,
}: {
  postmarkDateLabel: string;
  skeletonCount?: number;
}) {
  const cardCount = toFiniteSkeletonCount(skeletonCount, 3);

  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div role="status" aria-live="polite" className="sledge-fold flex flex-col gap-4 p-6">
        <Display>Festival gift themes</Display>
        <Secondary className="text-pine/85">Loading theme previews…</Secondary>
        <div aria-hidden="true" className="flex flex-wrap gap-2 pt-1">
          <div className="h-12 w-20 rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
          <div className="h-12 w-24 rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
          <div className="h-12 w-24 rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
          <div className="h-12 w-28 rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
        </div>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-4">
        {Array.from({ length: cardCount }, (_, index) => (
          <div
            key={index}
            className="sledge-fold flex min-h-[16rem] flex-col justify-between gap-4 p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="h-6 w-44 max-w-full rounded-[8px] bg-mist/80 motion-safe:animate-pulse" />
                <div className="h-6 w-60 max-w-full rounded-[8px] bg-mist/75 motion-safe:animate-pulse" />
                <div className="h-4 w-72 max-w-full rounded-[8px] bg-mist/60 motion-safe:animate-pulse" />
              </div>
              <div className="h-[104px] w-[104px] shrink-0 rounded-full bg-mist/60 motion-safe:animate-pulse" />
            </div>
            <div className="h-12 w-full rounded-[12px] bg-mist/70 motion-safe:animate-pulse" />
            <div className="h-12 w-56 max-w-full rounded-[12px] bg-mist/80 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
      <span className="sr-only">Postmark preview {postmarkDateLabel}</span>
    </div>
  );
}

/**
 * Screen 12 — Festival themes preview & private-room template picker (§7, §19, #38).
 * - Public-safety invariant: read-only previews only; never implies live joinable rooms or open seats
 * - Accessible filtering across All / Books / Indie / Handmade + keyword search
 * - Polite live region result count and focus recovery to "All" when resetting empty filters
 */
export function FestivalThemesScreen({ view, onIntent }: FestivalThemesScreenProps) {
  const initialCategory = view.kind === 'browse' ? view.activeCategory : 'all';
  const initialQuery = view.kind === 'browse' ? view.searchQuery : '';

  const [activeCategory, setActiveCategory] = useState<FestivalThemeFilter>(initialCategory);
  const [searchQuery, setSearchQuery] = useState<string>(initialQuery);
  const [resetTick, setResetTick] = useState(0);

  const allFilterButtonRef = useRef<HTMLButtonElement>(null);
  const pendingResetFocusRef = useRef(false);

  const browseCategory = view.kind === 'browse' ? view.activeCategory : undefined;
  const browseQuery = view.kind === 'browse' ? view.searchQuery : undefined;

  useEffect(() => {
    if (browseCategory !== undefined && browseQuery !== undefined) {
      setActiveCategory(browseCategory);
      setSearchQuery(browseQuery);
    }
  }, [browseCategory, browseQuery]);

  useEffect(() => {
    if (pendingResetFocusRef.current) {
      pendingResetFocusRef.current = false;
      allFilterButtonRef.current?.focus();
    }
  }, [activeCategory, searchQuery, resetTick]);

  const headerActions = (
    <Button variant="ghost" onClick={() => onIntent?.({ type: 'back-to-welcome' })}>
      Back to welcome
    </Button>
  );

  if (view.kind === 'loading') {
    return (
      <LetterShell
        brandSubtitle="Festival themes"
        headerActions={headerActions}
        aside={<ThemesAside postmarkDateLabel={view.postmarkDateLabel} />}
      >
        <ThemesLoadingSkeleton
          postmarkDateLabel={view.postmarkDateLabel}
          skeletonCount={view.skeletonCount}
        />
      </LetterShell>
    );
  }

  if (view.kind === 'error') {
    return (
      <LetterShell
        brandSubtitle="Festival themes"
        headerActions={headerActions}
        aside={<ThemesAside postmarkDateLabel={view.postmarkDateLabel} />}
      >
        <section aria-labelledby="themes-error-heading" className="sledge-fold flex flex-col gap-5 p-6">
          <Display id="themes-error-heading">{view.headline}</Display>
          <Notice tone="warning" verb="Check">
            {view.message}
          </Notice>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              busy={view.busy}
              busyLabel="Retrying…"
              onClick={() => onIntent?.({ type: 'retry-themes-load' })}
            >
              {view.retryLabel ?? 'Retry loading themes'}
            </Button>
          </div>
        </section>
      </LetterShell>
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredThemes = view.themes.filter((card) => {
    if (activeCategory !== 'all' && card.category !== activeCategory) {
      return false;
    }
    return matchesThemeQuery(card, normalizedQuery);
  });

  const totalCount = view.themes.length;
  const shownCount = filteredThemes.length;
  const previewNoun = totalCount === 1 ? 'preview' : 'previews';
  const countAnnouncement = [
    `Showing ${shownCount} of ${totalCount} theme ${previewNoun}`,
    activeCategory !== 'all' ? `in ${CATEGORY_FILTER_LABELS[activeCategory]}` : '',
    searchQuery.trim() ? `matching “${searchQuery.trim()}”` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .concat('.');

  const handleCategorySelect = (category: FestivalThemeFilter) => {
    setActiveCategory(category);
    onIntent?.({ type: 'filter-themes', category, query: searchQuery });
  };

  const handleQueryChange = (nextQuery: string) => {
    setSearchQuery(nextQuery);
    onIntent?.({ type: 'filter-themes', category: activeCategory, query: nextQuery });
  };

  const handleResetFilters = () => {
    pendingResetFocusRef.current = true;
    setActiveCategory('all');
    setSearchQuery('');
    setResetTick((prev) => prev + 1);
    onIntent?.({ type: 'reset-theme-filters' });
  };

  return (
    <LetterShell
      brandSubtitle="Festival themes"
      headerActions={headerActions}
      aside={<ThemesAside postmarkDateLabel={view.postmarkDateLabel} />}
    >
      <div className="flex flex-col gap-6">
        <section aria-labelledby="themes-heading" className="sledge-fold flex flex-col gap-4 p-6">
          <Display id="themes-heading">Festival gift themes</Display>
          <Body measure>
            Preview sample exchange styles for Books, Indie makers, and Handmade gifts. Pick any
            style as a starting template for your own invite-only private room.
          </Body>
          <Notice tone="info" verb={view.safetyBannerVerb}>
            {view.safetyBannerText}
          </Notice>
        </section>

        <section
          aria-labelledby="themes-filter-heading"
          className="sledge-fold flex flex-col gap-4 p-5 sm:p-6"
        >
          <Heading as="h2" id="themes-filter-heading">
            Filter sample themes
          </Heading>

          <div
            ref={(node) => {
              allFilterButtonRef.current = node?.querySelector('button') ?? null;
            }}
            role="group"
            aria-label="Theme categories"
            className="flex flex-wrap gap-2"
          >
            {CATEGORY_FILTERS.map((item) => {
              const isSelected = activeCategory === item.id;
              return (
                <Button
                  key={item.id}
                  variant={isSelected ? 'primary' : 'secondary'}
                  aria-pressed={isSelected}
                  onClick={() => handleCategorySelect(item.id)}
                >
                  {item.label}
                </Button>
              );
            })}
          </div>

          <TextField
            name="theme-search"
            label="Filter by keyword"
            value={searchQuery}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="Search books, indie, handmade…"
            hint="Matches theme titles, gift modes, and sample wish ideas."
            autoComplete="off"
          />

          <p
            role="status"
            aria-live="polite"
            className="tabular-nums text-sm leading-5 font-medium text-pine"
          >
            {countAnnouncement}
          </p>
        </section>

        {filteredThemes.length === 0 ? (
          <section
            aria-labelledby="themes-empty-heading"
            className="sledge-fold flex flex-col gap-4 p-6"
          >
            <Heading as="h2" id="themes-empty-heading">
              No sample themes match these filters
            </Heading>
            <Body measure>
              Reset your category and keyword filters to bring back all Books, Indie, and Handmade
              preview templates.
            </Body>
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={handleResetFilters}>
                Reset filters
              </Button>
            </div>
          </section>
        ) : (
          <ul aria-label="Festival theme previews" className="flex flex-col gap-5">
            {filteredThemes.map((card) => (
              <li key={card.id}>
                <ThemePreviewCard
                  card={card}
                  onUseAsTemplate={(selected) =>
                    onIntent?.({
                      type: 'use-theme-for-private-room',
                      themeId: selected.id,
                      category: selected.category,
                    })
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </LetterShell>
  );
}
