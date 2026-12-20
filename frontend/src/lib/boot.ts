import { normalizeTheme } from './normalize.ts';
// The site theme /mint/boot.css (backend/src/boot.rs) carries into the page, so bootTheme() can paint it without
// waiting for a fetch.
import { type NebulaTheme, pickUserTheme } from './theme.ts';

/**
 * Set on html until Mint paints (the rule is scoped to `html:not([data-nebula-layout])`): the stored theme's JSON,
 * base64 in a CSS string so no character in it needs a CSS escape; empty when nothing is stored.
 */
export const BOOT_THEME_PROPERTY = '--nebula-boot-theme';
/** The scheduled theme active when the stylesheet was served, the same way; absent while none is. */
export const BOOT_SCHEDULED_PROPERTY = '--nebula-boot-scheduled';

const BOOT_VALUE = /^(["'])([A-Za-z0-9+/]*={0,2})\1$/;

/** The JSON a property's computed value carries, undefined when it is not a value boot.css writes. */
function bootJson(value: string): unknown {
  const match = BOOT_VALUE.exec(value.trim());
  if (!match) return undefined;
  try {
    const json = new TextDecoder().decode(Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)));
    return json ? JSON.parse(json) : null;
  } catch {
    return undefined;
  }
}

/**
 * The site theme in the property's computed value (an empty string: the default look), or null when the stylesheet
 * did not load or the value is anything else. Operator supplied like the theme route's answer, hence normalizeTheme().
 */
export function readBootTheme(value: string): NebulaTheme | null {
  const raw = bootJson(value);
  return raw === undefined ? null : normalizeTheme(raw);
}

/**
 * The look of the scheduled theme in the property's computed value, or null when none is active (the property is
 * not set) or the value is anything else. Laid over the site theme with withUserTheme(), the security boundary.
 */
export function readBootScheduled(value: string): Partial<NebulaTheme> | null {
  const raw = bootJson(value);
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? pickUserTheme(raw) : null;
}
