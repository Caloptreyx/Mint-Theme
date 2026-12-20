import type { NebulaTheme } from './theme.ts';
// What the browser and link previews take from the panel's Metadata settings, and what Mint lays over it. No DOM,
// React or core imports, so tests/sharing.test.ts can run it.
import { lightBase } from './color.ts';

/** Panel 1.2.11+'s `data-theme-variant` for its Pure Black dark variant. */
const PURE_BLACK = 'pure-black';

/**
 * The `theme-color` Mint shows for `theme` in `scheme` (`variant` is core's `data-theme-variant`), or null for the
 * panel's own (the Metadata setting). 'background' is the page colour buildCss paints there: the background, light
 * mode's own (`lightBase()`), or black for Pure Black when the theme allows it.
 */
export function browserBarColor(theme: NebulaTheme, scheme: 'light' | 'dark', variant: string | null): string | null {
  switch (theme.browserBarColor) {
    case 'panel':
      return null;
    case 'accent':
      return theme.accent;
    case 'background':
      if (scheme === 'light') return lightBase(theme).background;
      return theme.allowPureBlack && variant === PURE_BLACK ? '#000000' : theme.background;
  }
}

// the panel only saves `#rrggbb` for both colours (its Metadata form checks it)
const COLOR = /^#[0-9a-f]{6}$/i;
/** Absolute (http(s) or protocol relative) or root relative; anything else is not shown. */
const LINK = /^(https?:\/\/|\/)/i;

const color = (value: unknown) => (typeof value === 'string' && COLOR.test(value.trim()) ? value.trim() : '');
const link = (value: unknown) => (typeof value === 'string' && LINK.test(value.trim()) ? value.trim() : '');
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/**
 * `browserBarSync` as the backend reports it (`GET .../browser-bar`, backend/src/browser_bar.rs): whether Mint
 * writes its colour into the panel's Metadata settings now, and the panel's own values it puts back when it stops.
 */
export interface BrowserBarStatus {
  managed: boolean;
  /** The panel's own Theme colour while managed; '' otherwise. */
  panelThemeColor: string;
  /** The panel's own PWA background colour while managed; '' otherwise or on panels without one. */
  panelSplashColor: string;
  /** An admin changed the Theme colour in Metadata since Mint's write: it stays until the theme is saved again. */
  held: boolean;
}

/** Reads the backend's answer; anything unexpected is "not managed". */
export function readBrowserBarStatus(json: unknown): BrowserBarStatus {
  const r = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  const managed = r.managed === true;
  const panel = managed && r.panel && typeof r.panel === 'object' ? (r.panel as Record<string, unknown>) : {};
  return {
    managed,
    panelThemeColor: color(panel.theme_color),
    panelSplashColor: color(panel.pwa_background_color),
    held: managed && Array.isArray(r.held) && r.held.includes('theme_color'),
  };
}

/**
 * The panel's own Theme colour: the value remembered while Mint manages the setting (the served page carries Mint's
 * then), else the served page's, else `runtime` (this page's tag as the panel rendered it).
 */
export const panelOwnThemeColor = (status: BrowserBarStatus | null, served: string, runtime: string): string =>
  (status?.managed && status.panelThemeColor) || served || runtime;

/** A shared link as the panel's index.html describes it to crawlers (Open Graph and Twitter tags). */
export interface LinkPreview {
  siteName: string;
  title: string;
  description: string;
  /** '' when the page names none or it is not a link. */
  image: string;
  card: 'summary' | 'summary_large_image';
  /** The server rendered `theme-color` (Discord's embed edge); '' when not a colour. */
  themeColor: string;
  url: string;
  /** From `robots`; null when the page has none. */
  indexable: boolean | null;
}

/**
 * Reads the tags the panel renders from its Metadata settings. `meta(key)` returns the `content` of the meta tag
 * whose `property` or `name` is `key`, or null; `title` is the page's `<title>`. Every panel since 1.2.1 renders
 * these tags; missing ones fall back the way the big link unfurlers do (og, then twitter, then the title).
 */
export function readLinkPreview(meta: (key: string) => string | null, title: string): LinkPreview {
  const robots = meta('robots');
  const pageTitle = text(meta('og:title')) || text(meta('twitter:title')) || text(title);
  return {
    siteName: text(meta('og:site_name')) || pageTitle,
    title: pageTitle,
    description: text(meta('og:description')) || text(meta('twitter:description')) || text(meta('description')),
    image: link(meta('og:image')) || link(meta('twitter:image')),
    card: text(meta('twitter:card')) === 'summary' ? 'summary' : 'summary_large_image',
    themeColor: color(meta('theme-color')),
    url: link(meta('og:url')),
    indexable: robots === null ? null : !/noindex/i.test(robots),
  };
}

/** The installed app (PWA) as the panel's `/site.webmanifest` describes it. */
export interface AppManifest {
  name: string;
  shortName: string;
  display: string;
  /** The splash screen's colour; '' when not a colour. */
  backgroundColor: string;
  themeColor: string;
  /** The largest icon meant for any use; '' when none. */
  icon: string;
}

const iconSize = (sizes: unknown) =>
  typeof sizes === 'string'
    ? Math.max(0, ...sizes.split(/\s+/).map((size) => (size === 'any' ? 4096 : Number.parseInt(size, 10) || 0)))
    : 0;

/** The manifest's fields Mint shows, or null when `json` is not a manifest object. */
export function readManifest(json: unknown): AppManifest | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const m = json as Record<string, unknown>;
  const icons = (Array.isArray(m.icons) ? m.icons : [])
    .filter((icon): icon is Record<string, unknown> => !!icon && typeof icon === 'object' && !!link(icon.src))
    // maskable icons are cropped by the launcher, so a plain one shows the splash better
    .filter((icon) => icon.purpose === undefined || text(icon.purpose).split(/\s+/).includes('any'))
    .sort((a, b) => iconSize(b.sizes) - iconSize(a.sizes));
  const name = text(m.name);
  return {
    name,
    shortName: text(m.short_name) || name,
    display: text(m.display),
    backgroundColor: color(m.background_color),
    themeColor: color(m.theme_color),
    icon: icons.length ? link(icons[0].src) : '',
  };
}
