import type {
  FestivalThemesLoadingView,
  FestivalThemesView,
  U7ThemesView,
} from '../contracts/themes';
import { publicThemeExamples } from '../contracts/themeExamples';

export const U7_THEMES_FIXTURES = {
  themesBrowseAll: {
    screen: 'festival-themes',
    view: publicThemeExamples(),
  },
  themesFilteredHandmade: {
    screen: 'festival-themes',
    view: publicThemeExamples('handmade'),
  },
  themesEmptyResult: {
    screen: 'festival-themes',
    view: publicThemeExamples('books', 'ceramics'),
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
