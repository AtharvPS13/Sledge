import { publicThemeExamples } from '../../packages/ui/src/contracts/themeExamples.ts';
import { filterThemePreviews, type FestivalThemeFilter, type FestivalThemesIntent } from '../../packages/ui/src/contracts/themes.ts';

/** C10: local-only example catalog. The shell owns navigation and private-room drafts. */
export function createPublicPreviewController() {
  let category: FestivalThemeFilter = 'all';
  let query = '';
  const view = () => publicThemeExamples(category, query);

  return {
    view,
    results() {
      return filterThemePreviews(view().themes, category, query);
    },
    act(intent: FestivalThemesIntent) {
      if (intent.type === 'reset-theme-filters') {
        category = 'all';
        query = '';
      } else if (intent.type === 'filter-themes' &&
        ['all', 'books', 'indie', 'handmade'].includes(intent.category) &&
        typeof intent.query === 'string') {
        category = intent.category;
        query = intent.query;
      }
      // Retry is unnecessary for bundled examples. Back/template intents are
      // handled by the shell; never create a room or join an exchange here.
      return view();
    },
  };
}
