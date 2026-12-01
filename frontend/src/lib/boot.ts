// The site theme /mint/boot.css (backend/src/boot.rs) carries into the page, so bootTheme() can paint it without
// waiting for a fetch.
import type { NebulaTheme } from './theme.ts';
import { normalizeTheme } from './normalize.ts';

/**
 * Set on html until Mint paints (the rule is scoped to `html:not([data-nebula-layout])`): the stored theme's JSON,
 * base64 in a CSS string so no character in it needs a CSS escape; empty when nothing is stored.
 */
export const BOOT_THEME_PROPERTY = '--nebula-boot-theme';

const BOOT_VALUE = /^(["'])([A-Za-z0-9+/]*={0,2})\1$/;

/**
 * The site theme in the property's computed value (an empty string: the default look), or null when the stylesheet
 * did not load or the value is anything else. Operator supplied like the theme route's answer, hence normalizeTheme().
 */
export function readBootTheme(value: string): NebulaTheme | null {
  const match = BOOT_VALUE.exec(value.trim());
  if (!match) return null;
  try {
    const json = new TextDecoder().decode(Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0)));
    return normalizeTheme(json ? JSON.parse(json) : null);
  } catch {
    return null;
  }
}
