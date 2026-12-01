// The decisions lib/apply.ts makes before it touches the page, kept free of the DOM so tests can run them.
import type { NebulaTheme } from './theme.ts';

export type Scheme = 'light' | 'dark';

/**
 * The scheme Mantine's localStorage manager picks when it mounts: the stored one, the OS's for 'auto' (asked only
 * then), else core's default, dark.
 */
export function schemeFor(stored: string | null, prefersLight: () => boolean): Scheme {
  return stored === 'light' || (stored === 'auto' && prefersLight()) ? 'light' : 'dark';
}

/**
 * Whether a first visit hides the page until the fetch settles: only without a cached site theme, since painting
 * the default would swap to the real look a moment later; a local theme is the look here already.
 */
export function needsPendingGuard(cached: string | null, local: NebulaTheme | null): boolean {
  return cached === null && !local;
}

/**
 * The user's pick that decides the painted theme: none while signed out or while a page holds the site theme
 * (`readPick` is not asked then), else the stored one.
 */
export function pickKey(signedOut: boolean, siteHolds: number, readPick: () => string): string {
  return signedOut || siteHolds > 0 ? '' : readPick();
}
