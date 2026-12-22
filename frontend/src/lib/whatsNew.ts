// 'What's new': the options recent versions added, each linking to its setting in the theme editor, and who gets the
// card about them (elements/page/WhatsNewNotice.tsx). Pure, so tests/whatsNew.test.ts runs it.
import type { SetupStatus } from './setup.ts';
import type { NebulaTheme } from './theme.ts';

/** Core synced user setting: the newest version whose list this admin opened or dismissed. */
export const WHATS_NEW_KEY = 'nebula::whats_new';

/** The theme editor's admin route. */
export const EDITOR_PATH = '/admin/mint';

/** The editor's hash for a link to a setting: `/admin/mint#mint-setting=<target>`. */
export const SETTING_HASH = 'mint-setting=';

/** The target that opens the setup guide instead of a setting. */
export const SETUP_TARGET = 'setup';

/**
 * What an item opens (`settingFor()` in editorSearch.ts finds it): the setting editing a theme field, by its label key
 * a setting that edits none, or the setup guide.
 */
type Target = keyof NebulaTheme | 'editor.layoutPresets.label' | 'schedule.add' | typeof SETUP_TARGET;

interface Item {
  /** `whatsNew.items.<id>.title` and `.text`. */
  id: string;
  opens: Target;
}

interface Entry {
  /** The release this list came with; its card shows once per admin. */
  version: string;
  /** The items under the version that added them, newest first. */
  groups: readonly { version: string; items: readonly Item[] }[];
}

/** Newest first. */
export const WHATS_NEW = [
  {
    version: '2.5.2',
    groups: [
      {
        version: '2.5.2',
        items: [
          { id: 'setupGuide', opens: SETUP_TARGET },
          { id: 'sidebarWidth', opens: 'sidebarWidth' },
          { id: 'mobileTopBar', opens: 'mobileTopBar' },
          { id: 'statusBoard', opens: 'serverListView' },
          { id: 'detailedCards', opens: 'serverCardStyle' },
          { id: 'defaultGrouping', opens: 'serverListGroup' },
        ],
      },
      {
        version: '2.5.1',
        items: [
          { id: 'layoutPresets', opens: 'editor.layoutPresets.label' },
          { id: 'userLayout', opens: 'userLayout' },
          { id: 'sidebarFolding', opens: 'sidebarCollapse' },
          { id: 'topBarStyle', opens: 'topBarStyle' },
          { id: 'logoSizes', opens: 'logoHeight' },
          { id: 'phoneMenu', opens: 'mobileMenuHeader' },
          { id: 'lightLogos', opens: 'loginLogoLight' },
          { id: 'density', opens: 'density' },
          { id: 'hideRepeats', opens: 'homeHideRepeats' },
          { id: 'scheduledThemes', opens: 'schedule.add' },
          { id: 'browserBar', opens: 'browserBarSync' },
        ],
      },
    ],
  },
] as const satisfies readonly Entry[];

export const WHATS_NEW_VERSION = WHATS_NEW[0].version;

export type WhatsNewItem = (typeof WHATS_NEW)[number]['groups'][number]['items'][number];

/** Negative when `a` is the older version, 0 for the same; missing or odd parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const parts = (version: string) => version.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    const diff = (x[i] ?? 0) - (y[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Whether an admin gets the card. 'ask': unseen by someone who may open the editor, but whether the site is older than
 * the version takes the backend's answer (`status` undefined: not asked yet, null: the request failed). Never on a site
 * that never saved a theme (it gets the setup guide) or whose first theme was saved by this version or a newer one.
 */
export function whatsNewState({
  permitted,
  preview,
  seen,
  status,
}: {
  /** May open the theme editor. */
  permitted: boolean;
  /** Inside the editor's preview frame. */
  preview: boolean;
  /** `WHATS_NEW_KEY`, '' for none; undefined until core loaded the user's settings. */
  seen: string | undefined;
  status: SetupStatus | null | undefined;
}): 'none' | 'ask' | 'show' {
  if (!permitted || preview || seen === undefined || compareVersions(seen, WHATS_NEW_VERSION) >= 0) return 'none';
  if (status === undefined) return 'ask';
  if (!status?.saved) return 'none';
  return status.firstVersion !== null && compareVersions(status.firstVersion, WHATS_NEW_VERSION) >= 0 ? 'none' : 'show';
}

/** A link to what `target` names in the theme editor. */
export const settingLink = (target: string) => `${EDITOR_PATH}#${SETTING_HASH}${encodeURIComponent(target)}`;

/** The target a `#mint-setting=` hash names, null for any other hash; the caller looks it up, so it may be anything. */
export function parseSettingHash(hash: string): string | null {
  if (!hash.startsWith(`#${SETTING_HASH}`)) return null;
  try {
    return decodeURIComponent(hash.slice(SETTING_HASH.length + 1));
  } catch {
    return '';
  }
}
