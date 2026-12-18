import type {
  FestivalThemesLoadingView,
  FestivalThemesView,
  ThemePreviewCard,
  U7ThemesView,
} from '../contracts/themes';

const SAMPLE_THEME_CARDS: readonly ThemePreviewCard[] = [
  {
    id: 'theme-books-paperbacks',
    category: 'books',
    title: 'Winter Paperbacks & Zines',
    subtitle: 'Quiet reading exchange for book clubs, reading circles, and study friends.',
    isPreviewOnly: true,
    joinable: false,
    previewBadgeLabel: 'Preview only · Not joinable',
    nonJoinableNote:
      'Read-only style preview. No public seats exist here—start your own invite-only room to invite friends.',
    postmarkDateLabel: '18 DEC',
    suggestedGroupMin: 4,
    suggestedGroupMax: 12,
    sampleTerms: {
      title: 'Sample Book Exchange',
      budgetInr: 700,
      joinByIso: '2026-12-14T14:30:00Z',
      sendByIso: '2026-12-21T12:30:00Z',
      openAtIso: '2026-12-25T04:30:00Z',
      giftMode: 'bought',
      settlementMode: 'server-only',
    },
    sampleWishIdeas: [
      'A favourite pocket mystery or translated short-story collection under ₹700',
      'An independent literary zine with a handwritten reading note',
      'A cloth bookmark and a recommended winter essay print',
    ],
    templateActionLabel: 'Use style in a private room',
  },
  {
    id: 'theme-indie-makers',
    category: 'indie',
    title: 'Indie Makers & Small Press',
    subtitle: 'Support neighbourhood studios, small-batch printers, and independent artists.',
    isPreviewOnly: true,
    joinable: false,
    previewBadgeLabel: 'Preview only · Not joinable',
    nonJoinableNote:
      'Read-only style preview. You cannot enter a live exchange from this card; it only prefills a new private room.',
    postmarkDateLabel: '20 DEC',
    suggestedGroupMin: 5,
    suggestedGroupMax: 10,
    sampleTerms: {
      title: 'Sample Indie Studio Circle',
      budgetInr: 1200,
      joinByIso: '2026-12-15T14:30:00Z',
      sendByIso: '2026-12-22T12:30:00Z',
      openAtIso: '2026-12-26T04:30:00Z',
      giftMode: 'either',
      settlementMode: 'solana-devnet-memo',
    },
    sampleWishIdeas: [
      'A two-colour risograph print or postcard set from a local studio',
      'An independent album download code with liner notes',
      'Small-batch filter coffee or artisanal loose-leaf tea tin',
    ],
    templateActionLabel: 'Use style in a private room',
  },
  {
    id: 'theme-handmade-craft',
    category: 'handmade',
    title: 'Handmade Post & Tea Craft',
    subtitle: 'Zero-cost or low-material keepsakes made by hand for close-knit circles.',
    isPreviewOnly: true,
    joinable: false,
    previewBadgeLabel: 'Preview only · Not joinable',
    nonJoinableNote:
      'Read-only style preview. There is no public directory or live room here—use this style only to host friends privately.',
    postmarkDateLabel: '22 DEC',
    suggestedGroupMin: 3,
    suggestedGroupMax: 8,
    sampleTerms: {
      title: 'Sample Handmade Post',
      budgetInr: 0,
      joinByIso: '2026-12-16T14:30:00Z',
      sendByIso: '2026-12-23T12:30:00Z',
      openAtIso: '2026-12-27T04:30:00Z',
      giftMode: 'handmade',
      settlementMode: 'server-only',
    },
    sampleWishIdeas: [
      'A hand-stitched felt coaster or knitted mug sleeve',
      'A handwritten winter recipe booklet on folded paper',
      'Pressed leaves or watercolour postmark card for a desk',
    ],
    templateActionLabel: 'Use style in a private room',
  },
] as const;

const SAFETY_BANNER_VERB = 'Preview only';
const SAFETY_BANNER_TEXT =
  'These festival themes are read-only templates, never live or public rooms. You cannot enter an exchange here—choose a style only to prefill your own private invite-only room.';

export const U7_THEMES_FIXTURES = {
  themesBrowseAll: {
    screen: 'festival-themes',
    view: {
      kind: 'browse',
      postmarkDateLabel: '22 DEC',
      safetyBannerVerb: SAFETY_BANNER_VERB,
      safetyBannerText: SAFETY_BANNER_TEXT,
      activeCategory: 'all',
      searchQuery: '',
      themes: SAMPLE_THEME_CARDS,
    },
  },
  themesFilteredHandmade: {
    screen: 'festival-themes',
    view: {
      kind: 'browse',
      postmarkDateLabel: '22 DEC',
      safetyBannerVerb: SAFETY_BANNER_VERB,
      safetyBannerText: SAFETY_BANNER_TEXT,
      activeCategory: 'handmade',
      searchQuery: '',
      themes: SAMPLE_THEME_CARDS,
    },
  },
  themesEmptyResult: {
    screen: 'festival-themes',
    view: {
      kind: 'browse',
      postmarkDateLabel: '22 DEC',
      safetyBannerVerb: SAFETY_BANNER_VERB,
      safetyBannerText: SAFETY_BANNER_TEXT,
      activeCategory: 'books',
      searchQuery: 'ceramics',
      themes: SAMPLE_THEME_CARDS,
    },
  },
  themesLoadingOrError: {
    screen: 'festival-themes',
    view: {
      kind: 'error',
      postmarkDateLabel: '22 DEC',
      headline: 'Could not load festival theme previews',
      message:
        'The sample style catalog did not finish loading. No rooms were affected—retry loading previews or return to welcome.',
      retryLabel: 'Retry loading themes',
    },
  },
} satisfies Record<string, U7ThemesView>;

export type U7FixtureId = keyof typeof U7_THEMES_FIXTURES;

export const U7_THEMES_LOADING_VIEW: FestivalThemesLoadingView = {
  kind: 'loading',
  postmarkDateLabel: '22 DEC',
  skeletonCount: 3,
};

export const U7_THEMES_SCREEN_FIXTURES: Record<U7FixtureId | 'themesLoading', FestivalThemesView> = {
  themesBrowseAll: U7_THEMES_FIXTURES.themesBrowseAll.view,
  themesFilteredHandmade: U7_THEMES_FIXTURES.themesFilteredHandmade.view,
  themesEmptyResult: U7_THEMES_FIXTURES.themesEmptyResult.view,
  themesLoadingOrError: U7_THEMES_FIXTURES.themesLoadingOrError.view,
  themesLoading: U7_THEMES_LOADING_VIEW,
};
