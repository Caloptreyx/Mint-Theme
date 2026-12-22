import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { BOOT_SCHEDULED_PROPERTY, BOOT_THEME_PROPERTY, readBootScheduled, readBootTheme } from './boot.ts';
import { axiosInstance, getUserSetting, useUserSettingsStore } from './core.ts';
import { buildCss } from './css/index.ts';
import {
  LAYOUT_CHOICE_KEY,
  type LayoutChoice,
  NO_LAYOUT_CHOICE,
  parseLayoutChoice,
  resolveLayoutChoice,
  sameLayoutChoice,
} from './layoutPresets.ts';
import { normalizeChoices, type PresetLibrary, THEME_CHOICE_KEY, type ThemeChoice } from './library.ts';
import { LOCAL_THEME_KEY, paintedTheme, parseLocalTheme } from './localTheme.ts';
import { normalizeTheme } from './normalize.ts';
import { needsPendingGuard, pickKey, schemeFor } from './paint.ts';
import { type ActiveSchedule, parseScheduled, scheduledSite } from './schedule.ts';
import { browserBarColor } from './sharing.ts';
import { DEFAULT_THEME, type NebulaTheme } from './theme.ts';
import {
  clearStaleThemeVariant,
  clearStoredThemeVariant,
  syncPanelThemeVariants,
  THEME_VARIANT_ATTR,
} from './themeVariant.ts';

const STYLE_ID = 'nebula-theme';
const CACHE_KEY = 'nebula:theme';
const CHOICES_CACHE_KEY = 'nebula:theme-choices';
const CHOICES_API = '/api/client/extensions/dev.caloptreyx.mint/theme-choices';
const PREVIEW_MSG = 'nebula:preview';
export const READY_MSG = 'nebula:ready';

let saved: NebulaTheme = DEFAULT_THEME;
/** 'Apply in this browser': stands in for `saved` in this browser only (lib/localTheme.ts). */
let local: NebulaTheme | null = null;
let current: NebulaTheme = DEFAULT_THEME;
let previewing = false;
const listeners = new Set<() => void>();
/** The presets users may pick, fetched while signed in and cached for the next load. */
let choices: ThemeChoice[] = [];
/** Set when core unloads the user's settings (sign out); the replica core hydrates at startup counts until then. */
let signedOut = false;
/** Pages that always show the site theme: auth pages, the editor, its preview frame. */
let siteHolds = 0;
/** Of those, the ones showing the saved theme without the active schedule: the editor and its preview frame. */
let savedHolds = 0;
/**
 * The scheduled theme showing now by the server's clock (backend/src/schedules.rs): its look from /mint/boot.css at
 * boot, then with its id, name and end from every loadTheme(). Laid over `saved` (lib/schedule.ts).
 */
let scheduledLook: Partial<NebulaTheme> | null = null;
let activeSchedule: Omit<ActiveSchedule, 'theme'> | null = null;
/** Open tabs re-check the schedule this often while shown, and on coming back after at least `RECHECK_MIN_MS`. */
const RECHECK_MS = 15 * 60_000;
const RECHECK_MIN_MS = 60_000;
/** How soon to ask again when the server still shows a run this browser's (fast) clock says has ended. */
const SCHEDULE_RETRY_MS = 15_000;
let checkedAt = 0;
/** The run end a timer waits for, so one end is only fetched once even when this browser's clock runs ahead. */
let timedUntil = 0;
let shownKey = '';
let shownLayout: LayoutChoice = NO_LAYOUT_CHOICE;
/**
 * A first visit with no theme from /mint/boot.css (the stylesheet failed) and none cached: the page stays hidden
 * (`data-nebula-pending`, app.css) until loadTheme() settles, and at most this long, so a slow or failing request
 * never leaves it blank.
 */
const PENDING_MS = 1500;
let pendingTimer: number | undefined;
/** Mint's frontend identifier, as index.html lists it among the inactive extensions (panel 1.2.9+). */
const IDENTIFIER = 'dev_caloptreyx_mint';
/** bootTheme() painted before core initialised the extensions. */
let booted = false;
/** Core initialised Mint (startTheme()). */
let started = false;
/** Core mounted without initialising Mint (disabled on a panel before 1.2.9): nothing paints any more. */
let dropped = false;

export const savedTheme = () => saved;

/** The site theme as this browser shows it: the applied local theme, else the saved one with the active schedule. */
export const siteTheme = () => local ?? scheduledSite(saved, scheduledLook);

/**
 * Whether the panel's theme variants (Pure Black) stay on at boot: as the site theme says, and while that is still on its
 * way (a first visit without the boot stylesheet), since core forgets the visitor's stored variant once they are off.
 */
export const allowsVariants = () => pendingTimer !== undefined || siteTheme().allowPureBlack;

// siteTheme() builds a new object while a schedule shows, so the hook's snapshot is kept until one of its parts moves
let siteParts: [NebulaTheme | null, NebulaTheme, Partial<NebulaTheme> | null] | null = null;
let siteSnapshot: NebulaTheme = saved;
function siteThemeSnapshot(): NebulaTheme {
  if (!siteParts || siteParts[0] !== local || siteParts[1] !== saved || siteParts[2] !== scheduledLook) {
    siteParts = [local, saved, scheduledLook];
    siteSnapshot = siteTheme();
  }
  return siteSnapshot;
}

/** siteTheme(), re-rendering when the saved theme, this browser's local one or the schedule showing changes. */
export const useSiteTheme = () => useSyncExternalStore(subscribeTheme, siteThemeSnapshot);

/** The scheduled theme showing now, as the last loadTheme() heard; re-renders when it changes. */
export const useActiveSchedule = () => useSyncExternalStore(subscribeTheme, () => activeSchedule);

/** The theme applied in this browser only, or null; re-renders when it changes. */
export const useLocalTheme = () => useSyncExternalStore(subscribeTheme, () => local);

/** The theme on screen right now, a draft included while the editor previews one. */
export const currentTheme = () => current;

/** True inside the theme editor's preview frame, once the editor has sent it a draft (the bridge below). */
export const inPreviewFrame = () => previewing;

export const subscribeTheme = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function notify() {
  for (const listener of listeners) listener();
}

/** So pages like Home re-render when the editor previews a draft. */
export const useNebulaTheme = () => useSyncExternalStore(subscribeTheme, currentTheme);

/** The presets the account page offers; re-renders with the theme. */
export const useThemeChoices = () => useSyncExternalStore(subscribeTheme, () => choices);

// one schema instance, core caches parsed settings per schema
const CHOICE_SCHEMA = z.string();

/** What decides between the site theme and the user's pick; a repaint is only needed when it changes. */
function userKey() {
  return pickKey(signedOut, siteHolds, () => getUserSetting(THEME_CHOICE_KEY, CHOICE_SCHEMA, ''));
}

/** `nebula::layout_choice` as this version reads it; the account page's card reads it with the same instance. */
export const LAYOUT_CHOICE_SCHEMA = z.unknown().transform(parseLayoutChoice);

/** The user's own navigation and density: none while signed out or while a page holds the site theme, as the pick. */
function userLayout(): LayoutChoice {
  return signedOut || siteHolds > 0
    ? NO_LAYOUT_CHOICE
    : getUserSetting(LAYOUT_CHOICE_KEY, LAYOUT_CHOICE_SCHEMA, NO_LAYOUT_CHOICE);
}

/**
 * The site theme (or this browser's local one), or the preset the user picked while it is still offered, then the
 * user's own layout where the site allows it.
 */
function repaint() {
  shownKey = userKey();
  shownLayout = userLayout();
  if (previewing || pendingTimer !== undefined) return;
  applyTheme(
    resolveLayoutChoice(
      paintedTheme(saved, local, choices, shownKey, savedHolds > 0 ? null : scheduledLook),
      shownLayout,
    ),
  );
}

/** Swaps this browser's local theme and repaints; listeners hear of it even when the look stays the same. */
function setLocal(theme: NebulaTheme | null) {
  if (theme === local) return;
  local = theme;
  repaint();
  notify();
}

/** 'Apply in this browser': paints `theme` as the site theme here (and in this browser's other tabs) only. */
export function applyLocalTheme(theme: NebulaTheme) {
  const normalized = normalizeTheme(theme);
  try {
    localStorage.setItem(LOCAL_THEME_KEY, JSON.stringify(normalized));
  } catch {
    // private mode or full storage: this tab still shows it until it reloads
  }
  setLocal(normalized);
}

/** Back to the saved site theme in this browser. */
export function clearLocalTheme() {
  try {
    localStorage.removeItem(LOCAL_THEME_KEY);
  } catch {
    // storage blocked: nothing was kept
  }
  setLocal(null);
}

/** Ends the first visit guard with whatever is known by then; applyTheme() shows the page. */
function reveal() {
  if (pendingTimer === undefined) return;
  window.clearTimeout(pendingTimer);
  pendingTimer = undefined;
  repaint();
}

/**
 * Shows the site theme instead of the user's pick until the returned release runs; `withoutSchedule` shows the saved
 * theme without the active schedule's look (the editor edits that one).
 */
export function holdSiteTheme(withoutSchedule = false): () => void {
  siteHolds++;
  if (withoutSchedule) savedHolds++;
  repaint();
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    siteHolds--;
    if (withoutSchedule) savedHolds--;
    repaint();
  };
}

/** The schedule GET /mint/theme named; listeners hear of a change, and a run ending soon gets fetched again then. */
function setSchedule(next: ActiveSchedule | null) {
  scheduledLook = next?.theme ?? null;
  const info = next && { id: next.id, name: next.name, until: next.until };
  if (JSON.stringify(info) !== JSON.stringify(activeSchedule)) {
    activeSchedule = info;
    notify();
  }
  const wait = next ? next.until - Date.now() : Infinity;
  if (!next || wait >= RECHECK_MS) return;
  if (next.until !== timedUntil) {
    timedUntil = next.until;
    window.setTimeout(() => void loadTheme(), Math.max(0, wait) + 1000);
  } else if (wait <= 0) {
    // the run already ended by this browser's clock, but the server still shows it: the browser's clock runs fast,
    // so ask again shortly rather than at the next periodic check
    window.setTimeout(() => void loadTheme(), SCHEDULE_RETRY_MS);
  }
}

/** Fetches the theme again while the tab shows, unless that happened in the last minute; 304 while nothing moved. */
function recheckSchedule() {
  if (document.visibilityState !== 'visible' || Date.now() - checkedAt < RECHECK_MIN_MS) return;
  void loadTheme();
}

/** The presets a signed in user may pick; a failed request keeps the cached list. */
function loadChoices(user: string) {
  axiosInstance
    .get<{ choices?: unknown }>(CHOICES_API)
    .then(({ data }) => {
      // signed out or switched user meanwhile: the answer was for someone else
      if (useUserSettingsStore.getState().userUuid !== user) return;
      rememberChoices(normalizeChoices(data.choices));
      repaint();
    })
    .catch(() => undefined);
}

/**
 * Follows the user's pick live (the account page, other tabs through core's replica), sign in and out (the choices
 * are fetched on every sign in), and the site theme and choices other tabs fetched or saved.
 */
export function watchUserTheme() {
  useUserSettingsStore.subscribe((state, prev) => {
    if (state.userUuid) signedOut = false;
    else if (prev.userUuid) signedOut = true;
    if (state.userUuid && state.userUuid !== prev.userUuid) loadChoices(state.userUuid);
    if (userKey() !== shownKey || !sameLayoutChoice(userLayout(), shownLayout)) repaint();
  });
  const user = useUserSettingsStore.getState().userUuid;
  if (user) loadChoices(user);

  // localStorage only fires this in the other tabs, and only when the value changed
  window.addEventListener('storage', (event) => {
    if (event.storageArea !== localStorage) return;
    if (event.key === LOCAL_THEME_KEY) {
      // null: removed ('Stop' in another tab)
      setLocal(parseLocalTheme(event.newValue));
      return;
    }
    if (event.newValue === null) return;
    if (event.key === CACHE_KEY) {
      const theme = readTheme(event.newValue);
      if (!theme) return;
      saved = theme;
      repaint();
    } else if (event.key === CHOICES_CACHE_KEY) {
      setChoices(readChoices(event.newValue));
      repaint();
    }
  });
}

const FAVICON_CLASS = 'nebula-favicon';
/**
 * Core's icon links, which its App points at `settings.app.icon`. Panel 1.2.11+ renders the home screen icon
 * (`apple-touch-icon`) from its Metadata settings (the PWA icons) without the class instead; that one stays.
 */
const PANEL_ICONS = 'link.app-icon';
let favicon = '';

/**
 * `favicon`: core's own icon links are parked under another rel rather than edited, so core can keep updating them
 * and clearing the option restores them as they are. Mint adds a home screen icon only where core's was one of them.
 */
function applyFavicon(href: string) {
  if (href === favicon) return;
  favicon = href;
  for (const link of document.head.querySelectorAll(`link.${FAVICON_CLASS}`)) link.remove();

  if (!href) {
    for (const link of document.head.querySelectorAll<HTMLLinkElement>('link[data-nebula-rel]')) {
      link.rel = link.dataset.nebulaRel ?? 'icon';
      delete link.dataset.nebulaRel;
    }
    return;
  }
  let touchIcon = false;
  for (const link of document.head.querySelectorAll<HTMLLinkElement>(PANEL_ICONS)) {
    // parked already when the favicon changes from one URL to another
    if (link.dataset.nebulaRel === undefined) {
      link.dataset.nebulaRel = link.rel;
      link.rel = 'nebula-parked-icon';
    }
    if (link.dataset.nebulaRel === 'apple-touch-icon') touchIcon = true;
  }
  for (const rel of touchIcon ? ['icon', 'apple-touch-icon'] : ['icon']) {
    const link = document.createElement('link');
    link.className = FAVICON_CLASS;
    link.rel = rel;
    link.href = href;
    document.head.appendChild(link);
  }
}

let barWatch: MutationObserver | undefined;

/**
 * `browserBarColor`: writes the `theme-color` Mint picks for the scheme showing into core's tag, keeping the panel's
 * own (its Metadata setting, rendered into index.html; core never writes the tag) in `data-nebula-panel` to put back
 * for 'panel'. Follows Mantine's scheme and core's Pure Black variant while set.
 */
function applyBrowserBar(theme: NebulaTheme) {
  const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const root = document.documentElement;
  const scheme = root.getAttribute(SCHEME_ATTR) === 'light' ? 'light' : 'dark';
  const color = browserBarColor(theme, scheme, root.getAttribute(THEME_VARIANT_ATTR));
  if (color === null) {
    barWatch?.disconnect();
    barWatch = undefined;
    if (meta.dataset.nebulaPanel !== undefined) {
      meta.content = meta.dataset.nebulaPanel;
      delete meta.dataset.nebulaPanel;
    }
    return;
  }
  meta.dataset.nebulaPanel ??= meta.content;
  if (meta.content !== color) meta.content = color;
  if (!barWatch) {
    barWatch = new MutationObserver(() => applyBrowserBar(current));
    barWatch.observe(root, { attributes: true, attributeFilter: [SCHEME_ATTR, THEME_VARIANT_ATTR] });
  }
}

/** The panel's own `theme-color` (its Metadata setting), whatever Mint shows in its place. */
export function panelThemeColor(): string {
  const meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  return meta?.dataset.nebulaPanel ?? meta?.content ?? '';
}

/**
 * Writes only what changed: a new stylesheet makes the browser restyle the whole page, and a new `current` re-renders
 * every useNebulaTheme() reader, while most repaints (the fetch after the cached paint, holdSiteTheme() with no pick)
 * bring the same theme again.
 */
function applyTheme(theme: NebulaTheme) {
  if (dropped) return;
  syncPanelThemeVariants(
    (window as { extensionContext?: { extensionRegistry?: unknown } }).extensionContext?.extensionRegistry,
    theme.allowPureBlack,
  );
  if (!theme.allowPureBlack) {
    clearStaleThemeVariant(document.documentElement);
    // never wipe the admin's own stored variant from inside the editor's preview iframe
    if (!previewing) clearStoredThemeVariant();
  }
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  const css = buildCss(theme);
  if (el.textContent !== css) el.textContent = css;
  // the layout names for static CSS to key off (the menu styles' rail tweaks); buildCss scopes its own rules
  const data = document.documentElement.dataset;
  if (data.nebulaLayout !== theme.sidebarLayout) data.nebulaLayout = theme.sidebarLayout;
  if (data.nebulaDock !== theme.dockPosition) data.nebulaDock = theme.dockPosition;
  applyFavicon(theme.favicon);
  applyBrowserBar(theme);
  if ('nebulaPending' in data) delete data.nebulaPending;
  // normalizeTheme() builds a fresh object every time, so compare what it holds
  if (theme === current || JSON.stringify(theme) === JSON.stringify(current)) return;
  current = theme;
  notify();
}

function storeTheme(theme: NebulaTheme) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(theme));
  } catch {
    // private mode or full storage, the next load waits for the fetch again unless /mint/boot.css carries the theme
  }
}

export function rememberTheme(theme: NebulaTheme) {
  saved = theme;
  storeTheme(theme);
  repaint();
}

/** A cached site theme, or null when it can't be read. */
function readTheme(json: string): NebulaTheme | null {
  try {
    return normalizeTheme(JSON.parse(json));
  } catch {
    return null;
  }
}

/** The cached choices, stored as normalizeChoices() returned them, which only keeps what it can read back. */
function readChoices(json: string): ThemeChoice[] {
  try {
    const cached = JSON.parse(json) as ThemeChoice[];
    return Array.isArray(cached)
      ? cached.filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      : [];
  } catch {
    return [];
  }
}

/** Swaps the list (the account page re-renders) unless it holds the same choices. */
function setChoices(list: ThemeChoice[]) {
  if (JSON.stringify(list) === JSON.stringify(choices)) return;
  choices = list;
  // also while previewing, which paints drafts only: the frame's account page still lists the choices
  notify();
}

function rememberChoices(list: ThemeChoice[]) {
  setChoices(list);
  try {
    localStorage.setItem(CHOICES_CACHE_KEY, JSON.stringify(list));
  } catch {
    // as above
  }
}

/** After the editor changed the presets library: the choices it offers users now, and the admin's own pick. */
export function setChoicesFromLibrary(lib: PresetLibrary) {
  rememberChoices(normalizeChoices({ builtin: lib.builtin, custom: lib.custom.filter((preset) => preset.users) }));
  repaint();
}

/**
 * Paints the site theme /mint/boot.css carried (`boot`), else the last known one, or the user's pick, right away so a
 * custom look doesn't flash in after the fetch. The boot theme is cached too, for a load whose stylesheet fails.
 */
function applyCachedTheme(boot: NebulaTheme | null, bootScheduled: Partial<NebulaTheme> | null) {
  let cachedTheme: string | null = null;
  try {
    cachedTheme = localStorage.getItem(CACHE_KEY);
    choices = readChoices(localStorage.getItem(CHOICES_CACHE_KEY) ?? '[]');
    local = parseLocalTheme(localStorage.getItem(LOCAL_THEME_KEY));
  } catch {
    // storage blocked: nothing cached
  }
  saved = boot ?? ((cachedTheme !== null && readTheme(cachedTheme)) || DEFAULT_THEME);
  scheduledLook = bootScheduled;
  if (boot) {
    storeTheme(boot);
  } else if (needsPendingGuard(cachedTheme, local)) {
    document.documentElement.dataset.nebulaPending = '';
    pendingTimer = window.setTimeout(reveal, PENDING_MS);
  }
  repaint();
}

// Mantine's localStorage colour scheme manager keeps the admin's choice under this key
const SCHEME_KEY = 'mantine-color-scheme-value';
const SCHEME_ATTR = 'data-mantine-color-scheme';

/**
 * The scheme core's MantineProvider will set when it mounts (core's default is dark), set now so the scheme blocks of
 * the cached theme apply to the boot spinner too, as Mantine's own ColorSchemeScript would.
 */
function seedScheme() {
  const root = document.documentElement;
  if (root.hasAttribute(SCHEME_ATTR)) return;
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(SCHEME_KEY);
  } catch {
    // storage blocked: Mantine falls back to the default too
  }
  const light = () => window.matchMedia('(prefers-color-scheme: light)').matches;
  root.setAttribute(SCHEME_ATTR, schemeFor(stored, light));
}

/** Takes back what bootTheme() painted, for a Mint core never initialised. */
function dropTheme() {
  window.clearTimeout(pendingTimer);
  pendingTimer = undefined;
  applyFavicon('');
  applyBrowserBar(DEFAULT_THEME);
  dropped = true;
  document.getElementById(STYLE_ID)?.remove();
  const data = document.documentElement.dataset;
  for (const key of Object.keys(data)) if (key.startsWith('nebula')) delete data[key];
}

/**
 * Runs while core's entry imports the extensions, before its startup requests, which core awaits before initialising
 * extensions and mounting, its boot spinner meanwhile. Stylesheets load before core's script runs, so the site theme
 * /mint/boot.css carries is there (absent only when that request failed): it paints that (or the user's pick, from
 * core's settings replica) in the scheme Mantine will pick, without a fetch. Without it, it paints the cached theme and
 * fetches, so a stale cache is usually corrected before the page mounts. A disabled Mint paints nothing: from panel
 * 1.2.9 index.html says so; before, core mounts without calling initialize(), and its first render into `#root` takes
 * the paint back.
 */
export function bootTheme() {
  const inactive = document.querySelector<HTMLMetaElement>('meta[name="inactive-extensions"]')?.content.split(',');
  if (inactive?.includes(IDENTIFIER)) return;
  booted = true;
  // read before applyTheme() sets `data-nebula-layout`, which ends the boot stylesheet's rules
  const style = getComputedStyle(document.documentElement);
  const boot = readBootTheme(style.getPropertyValue(BOOT_THEME_PROPERTY));
  seedScheme();
  applyCachedTheme(boot, boot && readBootScheduled(style.getPropertyValue(BOOT_SCHEDULED_PROPERTY)));
  if (!allowsVariants()) clearStaleThemeVariant(document.documentElement);
  if (!boot) void loadTheme();

  const root = document.getElementById('root');
  if (!root) return;
  const mount = new MutationObserver(() => {
    mount.disconnect();
    if (!started) dropTheme();
  });
  mount.observe(root, { childList: true });
}

/**
 * Core initialised Mint: keeps what bootTheme() painted, or paints now if index.html had listed it as inactive (its
 * stylesheet, the boot one included, was disabled then), and starts following the schedule.
 */
export function startTheme() {
  started = true;
  // a schedule starts and ends by the server's clock while tabs stay open: they ask again every RECHECK_MS while
  // shown and when shown again (setSchedule() adds the end of the run showing)
  window.setInterval(recheckSchedule, RECHECK_MS);
  document.addEventListener('visibilitychange', recheckSchedule);
  if (booted) {
    // boot.css carries a schedule's look only: its end (and name, for the editor) come from the route
    if (scheduledLook) void loadTheme();
    return;
  }
  applyCachedTheme(null, null);
  void loadTheme();
}

/**
 * Fetches the site theme, never a user's pick or the scheduled one (that comes beside it and only paints), and the
 * version of it the server holds (the editor's save sends it back so a save over someone else's is refused). The
 * route answers 304 to the browser's revalidation.
 */
export async function loadTheme(): Promise<{ theme: NebulaTheme; version: string } | null> {
  checkedAt = Date.now();
  try {
    const res = await fetch('/mint/theme', { credentials: 'same-origin' });
    if (!res.ok) return null;
    const data = (await res.json()) as { theme?: unknown; version?: unknown; scheduled?: unknown };
    const theme = normalizeTheme(data.theme);
    setSchedule(parseScheduled(data.scheduled));
    rememberTheme(theme);
    return { theme, version: typeof data.version === 'string' ? data.version : '' };
  } catch {
    return null;
  } finally {
    reveal();
  }
}

export type PreviewScheme = 'light' | 'dark';

let previewScheme: PreviewScheme | null = null;

/** The editor renders the panel in an iframe and streams drafts into it, with the scheme to show them in. */
export function sendPreview(frame: HTMLIFrameElement | null, theme: NebulaTheme, scheme: PreviewScheme) {
  frame?.contentWindow?.postMessage({ type: PREVIEW_MSG, theme, scheme }, window.location.origin);
}

/**
 * Keeps the preview frame in the scheme the editor asked for. The attribute repaints the CSS; the storage
 * event is Mantine's own cross-tab sync, which moves its React state too (terminal colours, logos).
 */
function holdScheme() {
  const root = document.documentElement;
  if (!previewScheme || root.getAttribute(SCHEME_ATTR) === previewScheme) return;
  root.setAttribute(SCHEME_ATTR, previewScheme);
  window.dispatchEvent(
    new StorageEvent('storage', { key: SCHEME_KEY, newValue: previewScheme, storageArea: localStorage }),
  );
}

export function listenForPreview() {
  if (window.parent === window) return;
  // the editor's preview shows the saved theme until its draft arrives, never the admin's own pick or a schedule
  holdSiteTheme(true);

  window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin || event.source !== window.parent) return;
    const msg = event.data as { type?: string; theme?: unknown; scheme?: unknown } | null;
    if (msg?.type !== PREVIEW_MSG) return;

    previewing = true;
    applyTheme(normalizeTheme(msg.theme));
    if (msg.scheme === 'light' || msg.scheme === 'dark') {
      previewScheme = msg.scheme;
      holdScheme();
    }
  });

  // the frame shares localStorage with the editor: Mantine persists every scheme change, and a preview's
  // scheme must never become the admin's own
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
    if (previewScheme && key === SCHEME_KEY) return;
    setItem.call(this, key, value);
  };
  // Mantine sets the attribute again when it mounts, when the OS scheme flips on 'auto' and from other tabs
  new MutationObserver(holdScheme).observe(document.documentElement, { attributeFilter: [SCHEME_ATTR] });

  // the panel initialises extensions after its settings request, so the editor waits for this before sending
  window.parent.postMessage({ type: READY_MSG }, window.location.origin);
}
