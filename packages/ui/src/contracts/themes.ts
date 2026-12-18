import type { RoomTerms } from './roomTerms.js';

export type FestivalThemeCategory = 'books' | 'indie' | 'handmade';

export type FestivalThemeFilter = 'all' | FestivalThemeCategory;

/**
 * Compile-time public-safety guard (§19):
 * Structurally forbids live room admission, invite links, roster aliases,
 * emails, draws, vetoes, seat counts, and participant counts on theme previews.
 */
export interface ThemePreviewSafetyForbidden {
  readonly joinUrl?: never;
  readonly inviteUrl?: never;
  readonly inviteToken?: never;
  readonly liveRoomId?: never;
  readonly memberEmails?: never;
  readonly rosterAliases?: never;
  readonly matchedRecipients?: never;
  readonly drawMap?: never;
  readonly privateVetoes?: never;
  readonly openSeats?: never;
  readonly spotsLeft?: never;
  readonly participantCount?: never;
}

export interface ThemePreviewCard extends ThemePreviewSafetyForbidden {
  readonly id: string;
  readonly category: FestivalThemeCategory;
  readonly title: string;
  readonly subtitle: string;
  /** Public-safety invariant (§19): theme cards are strictly read-only previews. */
  readonly isPreviewOnly: true;
  /** Public-safety invariant (§19): public previews can never be joined directly. */
  readonly joinable: false;
  /** Visible non-color status text (e.g. "Preview only · Not joinable"). */
  readonly previewBadgeLabel: string;
  /** Plain-language explanation that no live room or public seats exist here. */
  readonly nonJoinableNote: string;
  readonly postmarkDateLabel: string;
  /** Suggested minimum group size (>= 3; guarded with Number.isFinite). */
  readonly suggestedGroupMin: number;
  /** Suggested maximum group size (>= suggestedGroupMin; guarded with Number.isFinite). */
  readonly suggestedGroupMax: number;
  /** Single source of truth for example budget, gift mode, dates, and settlement mode. */
  readonly sampleTerms: RoomTerms;
  readonly sampleWishIdeas: readonly string[];
  /** Non-admission CTA label (e.g. "Use style in a private room"). */
  readonly templateActionLabel: string;
}

export interface FestivalThemesBrowseView extends ThemePreviewSafetyForbidden {
  readonly kind: 'browse';
  readonly postmarkDateLabel: string;
  readonly safetyBannerVerb: string;
  readonly safetyBannerText: string;
  readonly activeCategory: FestivalThemeFilter;
  readonly searchQuery: string;
  readonly themes: readonly ThemePreviewCard[];
}

export interface FestivalThemesLoadingView extends ThemePreviewSafetyForbidden {
  readonly kind: 'loading';
  readonly postmarkDateLabel: string;
  /** Number of skeleton cards to render (1..4; guarded with Number.isFinite, default 3). */
  readonly skeletonCount?: number;
}

export interface FestivalThemesErrorView extends ThemePreviewSafetyForbidden {
  readonly kind: 'error';
  readonly postmarkDateLabel: string;
  readonly headline: string;
  readonly message: string;
  readonly retryLabel?: string;
  readonly busy?: boolean;
}

export type FestivalThemesView =
  | FestivalThemesBrowseView
  | FestivalThemesLoadingView
  | FestivalThemesErrorView;

export type U7ThemesView = {
  readonly screen: 'festival-themes';
  readonly view: FestivalThemesView;
};

export type FestivalThemesIntent =
  | {
      readonly type: 'use-theme-for-private-room';
      readonly themeId: string;
      readonly category: FestivalThemeCategory;
    }
  | {
      readonly type: 'filter-themes';
      readonly category: FestivalThemeFilter;
      readonly query: string;
    }
  | { readonly type: 'reset-theme-filters' }
  | { readonly type: 'retry-themes-load' }
  | { readonly type: 'back-to-welcome' };

/**
 * Returns a finite INR budget clamped to [0, 100000], falling back to `fallback`.
 */
export function toFiniteBudgetInr(value: number | undefined, fallback = 0): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? Math.min(100000, Math.max(0, Math.round(fallback)))
      : 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return safeFallback;
  }
  return Math.min(100000, Math.max(0, Math.round(value)));
}

/**
 * Returns a finite group bound clamped to >= 3 (a 2-person exchange cannot hide matches).
 */
export function toFiniteGroupBound(value: number | undefined, fallback = 3): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback) && fallback >= 3
      ? Math.floor(fallback)
      : 3;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 3) {
    return safeFallback;
  }
  return Math.floor(value);
}

/**
 * Returns a sanitized [min, max] group size range with min >= 3 and max >= min.
 */
export function normalizeGroupRange(
  min: number | undefined,
  max: number | undefined,
): { readonly min: number; readonly max: number } {
  const safeMin = toFiniteGroupBound(min, 3);
  const safeMax = toFiniteGroupBound(max, safeMin);
  return {
    min: safeMin,
    max: Math.max(safeMin, safeMax),
  };
}

/**
 * Returns a finite skeleton card count clamped to [1, 4], defaulting to 3.
 */
export function toFiniteSkeletonCount(value: number | undefined, fallback = 3): number {
  const safeFallback =
    typeof fallback === 'number' && Number.isFinite(fallback)
      ? Math.min(4, Math.max(1, Math.floor(fallback)))
      : 3;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return safeFallback;
  }
  return Math.min(4, Math.max(1, Math.floor(value)));
}

/** Match only the explicitly public example metadata; category and keyword are ANDed. */
export function filterThemePreviews(
  themes: readonly ThemePreviewCard[],
  category: FestivalThemeFilter,
  query: string,
): readonly ThemePreviewCard[] {
  const normalized = query.trim().toLowerCase();
  return themes.filter(card =>
    (category === 'all' || card.category === category) &&
    (!normalized || [
      card.title,
      card.subtitle,
      card.category,
      card.nonJoinableNote,
      card.sampleTerms.title,
      card.sampleTerms.giftMode,
      ...card.sampleWishIdeas,
    ].join(' ').toLowerCase().includes(normalized)),
  );
}
