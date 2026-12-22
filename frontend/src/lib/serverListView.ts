import {
  type NebulaTheme,
  SERVER_CARD_STYLES,
  SERVER_LIST_VIEWS,
  type ServerCardStyle,
  type ServerListGroup,
  type ServerListView,
} from './theme.ts';

export const SERVER_VIEW_STORAGE_KEY = 'nebula:server-view';

export type ServerListChoice = 'table' | 'board' | ServerCardStyle;

export const SERVER_LIST_CHOICES: readonly ServerListChoice[] = ['table', 'board', ...SERVER_CARD_STYLES];

/** Parses a browser-stored server list view choice; anything else falls back to the theme's default. */
export function parseServerListView(raw: string | null | undefined): ServerListView | null {
  return SERVER_LIST_VIEWS.find((view) => view === raw) ?? null;
}

/** Value for the editor's unified servers list layout picker. */
export function serverListChoiceOf(theme: Pick<NebulaTheme, 'serverListView' | 'serverCardStyle'>): ServerListChoice {
  if (theme.serverListView === 'grid') return theme.serverCardStyle;
  return theme.serverListView === 'board' ? 'board' : 'table';
}

/**
 * Patch applied when the admin picks a layout in the unified servers list picker. Table and Board leave the card
 * style, which Grid view and the grouped servers page go on using.
 */
export function patchForServerListChoice(choice: ServerListChoice): Partial<NebulaTheme> {
  if (choice === 'table') return { serverListView: 'list' };
  if (choice === 'board') return { serverListView: 'board' };
  return { serverListView: 'grid', serverCardStyle: choice };
}

/** The views the toolbar's switch offers: the board only where it is the theme's own view. */
export function offeredViews(themeView: ServerListView): readonly ServerListView[] {
  return SERVER_LIST_VIEWS.filter((view) => view !== 'board' || themeView === 'board');
}

/**
 * Picks which view the servers list renders:
 * - Outside the Theme Editor preview: an explicit user choice stored in the browser wins, else `themeView`. A stored
 *   view the theme does not offer (the board) falls back to `themeView`.
 * - Inside the Theme Editor preview: ignores browser storage so `themeView` shows immediately, unless the admin
 *   temporarily toggled the view inside the iframe (`iframeOverride`).
 */
export function resolveServerListView(options: {
  themeView: ServerListView;
  inPreview: boolean;
  storedView: ServerListView | null;
  iframeOverride?: ServerListView | null;
}): ServerListView {
  const picked = options.inPreview ? options.iframeOverride : options.storedView;
  return picked && offeredViews(options.themeView).includes(picked) ? picked : options.themeView;
}

/** The same for the grouping: the user's pick, 'none' included, wins over the theme's; the preview shows the theme's. */
export function resolveServerListGroup(options: {
  themeGroup: ServerListGroup;
  inPreview: boolean;
  storedGroup: ServerListGroup | null;
  iframeOverride?: ServerListGroup | null;
}): ServerListGroup {
  return (options.inPreview ? options.iframeOverride : options.storedGroup) ?? options.themeGroup;
}
