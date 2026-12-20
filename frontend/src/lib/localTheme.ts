import type { NebulaTheme } from './theme.ts';
import { resolveUserTheme, type ThemeChoice } from './library.ts';
import { normalizeTheme } from './normalize.ts';
import { scheduledSite } from './schedule.ts';

/** Where 'Apply in this browser' keeps the editor's draft; only this browser paints it. */
export const LOCAL_THEME_KEY = 'nebula:local-theme';

/**
 * The theme this browser shows in place of the site theme, or null when there is none or it can't be read.
 * Anything on the origin can write localStorage, so the value goes through normalizeTheme() on every read.
 */
export function parseLocalTheme(json: string | null): NebulaTheme | null {
  if (json === null) return null;
  try {
    const raw: unknown = JSON.parse(json);
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? normalizeTheme(raw) : null;
  } catch {
    return null;
  }
}

/**
 * The theme a browser paints: the saved site theme with the active schedule's look over it (`scheduled`, null for
 * none or while the editor holds the saved one); the applied local theme stands in for both, so a draft tried in
 * this browser shows as it is; the user's pick (`pick`, '' for none or while the site theme is held) is laid over
 * whichever that is.
 */
export function paintedTheme(
  saved: NebulaTheme,
  local: NebulaTheme | null,
  choices: ThemeChoice[],
  pick: string,
  scheduled: Partial<NebulaTheme> | null = null,
): NebulaTheme {
  const site = local ?? scheduledSite(saved, scheduled);
  return resolveUserTheme(site, choices, pick) ?? site;
}
