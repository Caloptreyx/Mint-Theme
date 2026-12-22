// The setup guide's decisions (elements/editor/SetupGuide.tsx) and the backend's answer it and 'What's new' ask for.
// Pure, so tests/setup.test.ts runs it.

import { PRESETS, presetMatchesTheme } from './presets.ts';
import { LAYOUT_FIELDS, type NebulaTheme, presetLook } from './theme.ts';

/** Core synced user setting: true once this admin finished or skipped the setup guide. */
export const SETUP_DONE_KEY = 'nebula::setup_done';

/** The guide's steps in order. */
export const SETUP_STEPS = ['look', 'layout', 'logo', 'save'] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** `GET .../setup` (backend/src/setup.rs). */
export interface SetupStatus {
  /** False only while the site never saved a theme. */
  saved: boolean;
  /** The Mint version that saved the site's first theme; null if none was, or by a version before 2.5.2. */
  firstVersion: string | null;
}

/** Reads the backend's answer; null when it is not one (nothing is shown then). */
export function readSetupStatus(json: unknown): SetupStatus | null {
  const r = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  if (typeof r.saved !== 'boolean') return null;
  return { saved: r.saved, firstVersion: typeof r.first_version === 'string' ? r.first_version : null };
}

/**
 * Whether the editor asks the backend if it should open the guide by itself: only once the theme loaded and there is
 * none (`version` is ''), for an admin who may save it and has not finished or skipped the guide (`done`, undefined
 * until core loaded the user's settings), and not when a link opened the editor.
 */
export const asksForSetup = (editor: {
  loaded: boolean;
  version: string;
  canSave: boolean;
  done: boolean | undefined;
  byLink: boolean;
}): boolean => editor.loaded && editor.version === '' && editor.canSave && editor.done === false && !editor.byLink;

/** Whether the guide opens by itself: the site never saved a theme and the admin has not started on anything yet. */
export const opensSetup = (status: SetupStatus | null, busy: boolean): boolean => status?.saved === false && !busy;

/** Every look field some built-in preset sets, the navigation layout left out as `presetLook()` does. */
const PRESET_FIELDS = [...new Set(PRESETS.flatMap(({ theme }) => Object.keys(theme) as (keyof NebulaTheme)[]))].filter(
  (key) => !LAYOUT_FIELDS.includes(key),
);

/**
 * The draft whose style the next look goes over: still `start` while `draft` shows its style or a look applied to it
 * (undo included), else the draft itself, which got its style from the history, a share code or a file meanwhile.
 */
export function lookStart(start: NebulaTheme, draft: NebulaTheme): NebulaTheme {
  const looks = [{}, ...PRESETS.map(({ theme }) => presetLook(theme, false))];
  return looks.some((look) => presetMatchesTheme(setupLook(start, look), draft)) ? start : draft;
}

/**
 * `look` as the guide applies it: over the preset fields the draft had before the guide's first look (`start`), so
 * trying a full style preset and then a colours only one shows the second as it is, not with the first one's fonts and
 * corners.
 */
export function setupLook(start: NebulaTheme, look: Partial<NebulaTheme>): Partial<NebulaTheme> {
  return { ...Object.fromEntries(PRESET_FIELDS.map((key) => [key, start[key]])), ...look };
}
