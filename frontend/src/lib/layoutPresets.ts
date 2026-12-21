// Layout presets: one click lays a whole navigation and server page setup over the editor's draft, apart from the
// look presets (lib/presets.ts). Users may also pick a preset's navigation and a density for themselves when the
// site allows it (`userLayout`). Pure, so tests/layoutPresets.test.ts runs it.
import { normalizeTheme } from './normalize.ts';
import {
  type ConsoleLayout,
  DEFAULT_CONSOLE_LAYOUT,
  DEFAULT_THEME,
  DENSITIES,
  type Density,
  type NebulaTheme,
} from './theme.ts';

/** Starting points for the console page (the Console section's tiles); nothing about them is stored. */
export const CONSOLE_PRESETS = ['classic', 'sidebar', 'focus', 'dashboard'] as const;
export type ConsolePreset = (typeof CONSOLE_PRESETS)[number];

export const CONSOLE_PRESET_PATCHES: Record<ConsolePreset, Partial<NebulaTheme> & { consoleLayout: ConsoleLayout }> = {
  classic: { consoleLayout: DEFAULT_CONSOLE_LAYOUT },
  sidebar: {
    consoleLayout: {
      top: ['banner'],
      left: ['info', 'stats'],
      right: ['cpuChart', 'memoryChart', 'networkChart'],
      bottom: ['extensionCards'],
    },
  },
  focus: {
    consoleLayout: { top: ['banner'], left: [], right: [], bottom: [] },
    consoleBanner: 'compact',
    terminalHeight: 'fill',
  },
  dashboard: {
    consoleLayout: {
      top: ['banner', 'stats'],
      left: [],
      right: ['cpuChart', 'memoryChart', 'networkChart'],
      bottom: ['info', 'extensionCards'],
    },
  },
};

/** The navigation a layout preset sets, and all a user's own navigation choice takes from it. */
export const LAYOUT_NAV_FIELDS = [
  'sidebarLayout',
  'dockPosition',
  'sidebarCollapse',
  'topBarStyle',
  'mobileNav',
  'mobileTopBar',
  'searchComponent',
  'sidebarGroups',
] as const satisfies readonly (keyof NebulaTheme)[];

/** Every field a layout preset sets: each sets all of them, so applying one over another leaves nothing behind. */
export const LAYOUT_PRESET_FIELDS = [
  ...LAYOUT_NAV_FIELDS,
  'density',
  'serverHome',
  'consoleLayout',
  'consoleBanner',
  'terminalHeight',
] as const satisfies readonly (keyof NebulaTheme)[];

export type LayoutPresetField = (typeof LAYOUT_PRESET_FIELDS)[number];

export const LAYOUT_PRESET_IDS = ['classic', 'topBar', 'consoleFirst', 'compactAdmin', 'rail'] as const;
export type LayoutPresetId = (typeof LAYOUT_PRESET_IDS)[number];

export interface LayoutPreset {
  id: LayoutPresetId;
  /** `editor.layoutPresets.names.<id>`; `editor.layoutPresets.details.<id>` says what it sets. */
  name: `editor.layoutPresets.names.${LayoutPresetId}`;
  patch: Pick<NebulaTheme, LayoutPresetField>;
}

/** The server pages as a fresh install has them: Home at the root, the console's default widgets. */
const CLASSIC_SERVER_PAGES = {
  serverHome: true,
  consoleLayout: DEFAULT_CONSOLE_LAYOUT,
  consoleBanner: DEFAULT_THEME.consoleBanner,
  terminalHeight: DEFAULT_THEME.terminalHeight,
} satisfies Partial<NebulaTheme>;

const preset = (id: LayoutPresetId, patch: LayoutPreset['patch']): LayoutPreset => ({
  id,
  name: `editor.layoutPresets.names.${id}`,
  patch,
});

export const LAYOUT_PRESETS: readonly LayoutPreset[] = [
  // 2.5.1's defaults for every field
  preset(
    'classic',
    Object.fromEntries(LAYOUT_PRESET_FIELDS.map((key) => [key, DEFAULT_THEME[key]])) as LayoutPreset['patch'],
  ),
  preset('topBar', {
    sidebarLayout: 'horizontal',
    dockPosition: 'sidebar',
    sidebarCollapse: 'off',
    // tabs keep every link of a server page in view at 1440px; 'row' shares its one row with the dock and moves most
    // of them into More there
    topBarStyle: 'tabs',
    mobileNav: 'bottomBar',
    mobileTopBar: false,
    searchComponent: 'searchBar',
    sidebarGroups: true,
    density: 'default',
    ...CLASSIC_SERVER_PAGES,
  }),
  // no Home: the server root is the console, with the stats and charts Home would have shown around it
  preset('consoleFirst', {
    sidebarLayout: 'default',
    dockPosition: 'sidebar',
    sidebarCollapse: 'off',
    topBarStyle: 'stacked',
    mobileNav: 'bottomBar',
    mobileTopBar: false,
    searchComponent: 'serverSelector',
    sidebarGroups: true,
    density: 'default',
    serverHome: false,
    consoleLayout: CONSOLE_PRESET_PATCHES.dashboard.consoleLayout,
    consoleBanner: 'full',
    terminalHeight: 'auto',
  }),
  // more on screen: tighter spacing, a sidebar that folds to the rail, search over servers and users, a full height
  // terminal under a slim banner
  preset('compactAdmin', {
    sidebarLayout: 'default',
    dockPosition: 'sidebar',
    sidebarCollapse: 'toggle',
    topBarStyle: 'stacked',
    mobileNav: 'drawer',
    mobileTopBar: false,
    searchComponent: 'searchBar',
    sidebarGroups: true,
    density: 'compact',
    serverHome: true,
    consoleLayout: CONSOLE_PRESET_PATCHES.focus.consoleLayout,
    consoleBanner: 'compact',
    terminalHeight: 'fill',
  }),
  // the icon rail with the dock across the top; the width it frees holds console columns
  preset('rail', {
    sidebarLayout: 'slim',
    dockPosition: 'top',
    sidebarCollapse: 'off',
    topBarStyle: 'stacked',
    mobileNav: 'floatingBar',
    mobileTopBar: false,
    searchComponent: 'palette',
    sidebarGroups: true,
    density: 'default',
    serverHome: true,
    consoleLayout: CONSOLE_PRESET_PATCHES.sidebar.consoleLayout,
    consoleBanner: 'full',
    terminalHeight: 'auto',
  }),
];

/** The preset whose fields `theme` has exactly (compared as JSON, like the console tiles), or undefined. */
export function matchingLayoutPreset(theme: NebulaTheme): LayoutPreset | undefined {
  return LAYOUT_PRESETS.find((p) =>
    LAYOUT_PRESET_FIELDS.every((key) => JSON.stringify(theme[key]) === JSON.stringify(p.patch[key])),
  );
}

/** Core synced user setting holding a user's own layout; a missing part (or the whole value) is the site's. */
export const LAYOUT_CHOICE_KEY = 'nebula::layout_choice';

export interface LayoutChoice {
  /** A layout preset's id: its navigation fields only. */
  navigation?: LayoutPresetId;
  density?: Density;
}

export const NO_LAYOUT_CHOICE: LayoutChoice = {};

/** The stored value as far as this version knows it: unknown preset ids and densities are dropped. */
export function parseLayoutChoice(raw: unknown): LayoutChoice {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}) as Record<string, unknown>;
  const navigation = LAYOUT_PRESET_IDS.find((id) => id === r.navigation);
  const density = DENSITIES.find((d) => d === r.density);
  return { ...(navigation && { navigation }), ...(density && { density }) };
}

/** Whether two parsed choices paint the same. */
export const sameLayoutChoice = (a: LayoutChoice, b: LayoutChoice) =>
  a.navigation === b.navigation && a.density === b.density;

/** The value to store for `choice`: null when it holds nothing (the setting is removed then). */
export function storedLayoutChoice(choice: LayoutChoice): Record<string, string> | null {
  const out: Record<string, string> = {};
  if (choice.navigation) out.navigation = choice.navigation;
  if (choice.density) out.density = choice.density;
  return Object.keys(out).length > 0 ? out : null;
}

/**
 * The painted theme with the user's own layout over it, only for what the site's `userLayout` allows: a navigation
 * choice lays that preset's `LAYOUT_NAV_FIELDS` (never the look, the density or the server pages), a density choice
 * the density. Stale or unknown values are ignored. The result goes through normalizeTheme, the security boundary.
 */
export function resolveLayoutChoice(theme: NebulaTheme, raw: unknown): NebulaTheme {
  const choice = parseLayoutChoice(raw);
  const patch: Record<string, unknown> = {};
  const navigation = theme.userLayout.navigation && LAYOUT_PRESETS.find((p) => p.id === choice.navigation);
  if (navigation) for (const key of LAYOUT_NAV_FIELDS) patch[key] = navigation.patch[key];
  if (theme.userLayout.density && choice.density) patch.density = choice.density;
  return Object.keys(patch).length > 0 ? normalizeTheme({ ...theme, ...patch }, theme) : theme;
}
