// The security boundary: operator supplied JSON in, a theme whose every value is safe to put in a stylesheet out.
import { normalizeNavArrange, normalizeNavOrder } from './navOrder.ts';
import {
  ANIMATION_SPEEDS,
  type Article,
  AUTH_LAYOUTS,
  AUTH_POSITIONS,
  BOX_STYLES,
  BROWSER_BAR_COLORS,
  BUTTON_STYLES,
  CARD_ENTRANCES,
  CHART_ARRANGEMENTS,
  CHART_HEIGHTS,
  CHART_STYLES,
  CLICK_EFFECTS,
  CONSOLE_BANNERS,
  CONTENT_WIDTHS,
  CONSOLE_SLOTS,
  CONSOLE_WIDGETS,
  type ConsoleCommand,
  type ConsoleLayout,
  type ConsoleWidget,
  CORE_TERMINAL_COLORS,
  DEFAULT_LAYOUT,
  DEFAULT_THEME,
  DOCK_POSITIONS,
  EMAIL_THEMES,
  type EggImages,
  FONTS,
  HOME_CARDS,
  HOME_PHONE_ORDERS,
  type HomeCard,
  HOVER_EFFECTS,
  MAX_ARTICLES,
  MAX_COMMAND_LABEL,
  MAX_COMMAND_LENGTH,
  MAX_CONSOLE_COMMANDS,
  MAX_AUTH_TEXT,
  MAX_AUTH_TITLE,
  MAX_EMAIL_FOOTER,
  MAX_SUPPORT_LINK_LABEL,
  MAX_SUPPORT_LINKS,
  LOGO_HEIGHT,
  MOBILE_LOGO_HEIGHT,
  MOBILE_MENU_DENSITIES,
  MOBILE_MENU_HEADERS,
  MOBILE_MENU_WIDTHS,
  MOBILE_NAVS,
  DENSITIES,
  SIDEBAR_COLLAPSES,
  TOP_BAR_STYLES,
  MONO_FONTS,
  NAV_HOVERS,
  type NebulaTheme,
  type UserLayout,
  OVERLAY_MOTIONS,
  PAGE_TRANSITIONS,
  pickUserTheme,
  SEARCH_COMPONENTS,
  SERVER_CARD_STYLES,
  SERVER_LIST_GROUPS,
  SERVER_LIST_VIEWS,
  SIDEBAR_LAYOUTS,
  SIDEBAR_WIDTH,
  STAT_STYLES,
  SUPPORT_LINK_ICONS,
  type SupportLink,
  TAB_STYLES,
  TABLE_STYLES,
  TERMINAL_COLOR_COUNT,
  TERMINAL_CURSORS,
  TERMINAL_FRAMES,
  TERMINAL_HEIGHTS,
  TERMINAL_LINE_HEIGHT,
  TOAST_STYLES,
} from './theme.ts';

const MAX_EGGS = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The site theme with a preset's look laid over it; invalid preset values keep the site's. */
export function withUserTheme(site: NebulaTheme, preset: unknown): NebulaTheme {
  return normalizeTheme({ ...site, ...pickUserTheme(preset) }, site);
}

const HEX = /^#[0-9a-f]{6}$/i;
// anything that could close the url("...") or the rule it sits in is refused outright; `//host` is
// protocol relative (another origin), not root relative, so a leading `/` must not be followed by another
export const SAFE_URL = /^(https?:\/\/|\/(?!\/))[^\s"'()\\<>;{}]+$/i;

const clamp = (n: unknown, min: number, max: number, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;

/** '' keeps the derived default; anything else must be a hex colour. */
const optional = (v: unknown, fallback: string) => (v === '' ? '' : color(v, fallback));

const color = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);

const url = (v: unknown, fallback: string) => (typeof v === 'string' && (v === '' || SAFE_URL.test(v)) ? v : fallback);

const text = (v: unknown, max: number, fallback: string) => (typeof v === 'string' ? v.slice(0, max) : fallback);

/** `userLayout`: both switches, each a boolean or the fallback's. */
function userLayout(v: unknown, fallback: UserLayout): UserLayout {
  const r = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  return {
    navigation: typeof r.navigation === 'boolean' ? r.navigation : fallback.navigation,
    density: typeof r.density === 'boolean' ? r.density : fallback.density,
  };
}

function articles(v: unknown, fallback: Article[]): Article[] {
  if (!Array.isArray(v)) return fallback;
  return v.slice(0, MAX_ARTICLES).map((a) => {
    const r = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>;
    return { title: text(r.title, 80, ''), description: text(r.description, 140, ''), url: url(r.url, '') };
  });
}

/** Links without a label or a safe URL are dropped; the icon is optional and allow listed. */
function supportLinks(v: unknown, fallback: SupportLink[]): SupportLink[] {
  if (!Array.isArray(v)) return fallback;
  const out: SupportLink[] = [];
  for (const raw of v.slice(0, MAX_SUPPORT_LINKS)) {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    // by code points, so a cut never splits an emoji into a lone surrogate
    const label = typeof r.label === 'string' ? [...r.label.trim()].slice(0, MAX_SUPPORT_LINK_LABEL).join('') : '';
    const href = url(r.url, '');
    if (!label || !href) continue;
    const icon = SUPPORT_LINK_ICONS.find((name) => name === r.icon);
    out.push(icon ? { label, url: href, icon } : { label, url: href });
  }
  return out;
}

/**
 * Every value ends up inside a stylesheet served to all visitors, so nothing unchecked gets through.
 * Invalid fields fall back one by one, which also keeps half-typed colours from flashing in the editor.
 */
function eggs(v: unknown, fallback: Record<string, EggImages>): Record<string, EggImages> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return fallback;
  const out: Record<string, EggImages> = {};
  for (const [uuid, raw] of Object.entries(v).slice(0, MAX_EGGS)) {
    if (!UUID.test(uuid) || !raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const images = { banner: url(r.banner, ''), icon: url(r.icon, '') };
    if (images.banner || images.icon) out[uuid] = images;
  }
  return out;
}

/** Keeps the saved order, drops anything unknown and appends cards added in a later version. */
function layout(v: unknown): HomeCard[] {
  const saved = Array.isArray(v) ? v : [];
  const out: HomeCard[] = [];

  for (const raw of saved) {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const id = HOME_CARDS.find((card) => card === r.id);
    if (!id || out.some((card) => card.id === id)) continue;
    out.push({ id, column: r.column === 'right' ? 'right' : 'left', enabled: r.enabled !== false });
  }

  for (const card of DEFAULT_LAYOUT) {
    if (!out.some((existing) => existing.id === card.id)) out.push(card);
  }

  return out;
}

/** Each widget at most once (first slot wins), unknown ids dropped; anything but four arrays is the fallback. */
function consoleLayout(v: unknown, fallback: ConsoleLayout): ConsoleLayout {
  const r = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  const valid = CONSOLE_SLOTS.every((slot) => Array.isArray(r[slot]));
  const out: ConsoleLayout = { top: [], left: [], right: [], bottom: [] };
  const seen = new Set<ConsoleWidget>();

  for (const slot of CONSOLE_SLOTS) {
    const saved = valid ? (r[slot] as unknown[]) : fallback[slot];
    for (const raw of saved) {
      if (seen.size === CONSOLE_WIDGETS.length) break;
      const id = CONSOLE_WIDGETS.find((widget) => widget === raw);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out[slot].push(id);
    }
  }

  return out;
}

/** xterm's line height, clamped and kept to two decimals. */
function lineHeight(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.round(Math.min(TERMINAL_LINE_HEIGHT.max, Math.max(TERMINAL_LINE_HEIGHT.min, v)) * 100) / 100;
}

/**
 * [] is core's palette; 16 entries are each a colour, an invalid one falling back to the fallback's colour there
 * (core's when the fallback is core's palette); any other array or value is the fallback.
 */
function terminalColors(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return fallback;
  if (v.length === 0) return [];
  if (v.length !== TERMINAL_COLOR_COUNT) return fallback;
  const base = fallback.length === TERMINAL_COLOR_COUNT ? fallback : CORE_TERMINAL_COLORS;
  return Array.from(v, (c, i) => color(c, base[i]));
}

// a command is one console line: control characters (a newline would be a second command) are dropped
// oxlint-disable-next-line no-control-regex -- matching them is the point
const CONTROL = /[\u0000-\u001f\u007f]/g;

/** At most 8 buttons; both texts are cut to their limit and a button missing either is dropped. */
function consoleCommands(v: unknown, fallback: ConsoleCommand[]): ConsoleCommand[] {
  if (!Array.isArray(v)) return fallback;
  const out: ConsoleCommand[] = [];
  for (const raw of v.slice(0, MAX_CONSOLE_COMMANDS)) {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    if (typeof r.label !== 'string' || typeof r.command !== 'string') continue;
    const label = r.label.replace(CONTROL, '').trim().slice(0, MAX_COMMAND_LABEL);
    const command = r.command.replace(CONTROL, '').trim().slice(0, MAX_COMMAND_LENGTH);
    if (label && command) out.push({ label, command });
  }
  return out;
}

/** One line of plain text (React renders it, never CSS): control characters dropped, cut to `max` characters. */
const line = (v: unknown, max: number, fallback: string) =>
  typeof v === 'string' ? [...v.replace(CONTROL, '')].slice(0, max).join('').trim() : fallback;

export function normalizeTheme(raw: unknown, d: NebulaTheme = DEFAULT_THEME): NebulaTheme {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

  return {
    accent: color(r.accent, d.accent),
    highlight: color(r.highlight, d.highlight),
    background: color(r.background, d.background),
    surface: color(r.surface, d.surface),
    text: color(r.text, d.text),
    font: FONTS.find((font) => font === r.font) ?? d.font,
    buttonStyle: BUTTON_STYLES.find((style) => style === r.buttonStyle) ?? d.buttonStyle,
    buttonColor: optional(r.buttonColor, d.buttonColor),
    buttonText: optional(r.buttonText, d.buttonText),
    surfaceRaised: optional(r.surfaceRaised, d.surfaceRaised),
    surfaceOverlay: optional(r.surfaceOverlay, d.surfaceOverlay),
    textMuted: optional(r.textMuted, d.textMuted),
    textFaint: optional(r.textFaint, d.textFaint),
    textOnAccent: optional(r.textOnAccent, d.textOnAccent),
    line: optional(r.line, d.line),
    scrollbar: optional(r.scrollbar, d.scrollbar),
    success: optional(r.success, d.success),
    warning: optional(r.warning, d.warning),
    danger: optional(r.danger, d.danger),
    offline: optional(r.offline, d.offline),
    chartOne: optional(r.chartOne, d.chartOne),
    chartTwo: optional(r.chartTwo, d.chartTwo),
    sidebarGroups: typeof r.sidebarGroups === 'boolean' ? r.sidebarGroups : d.sidebarGroups,
    radius: clamp(r.radius, 0, 24, d.radius),
    elementRadius: clamp(r.elementRadius, 0, 20, d.elementRadius),
    backgroundImage: url(r.backgroundImage, d.backgroundImage),
    backgroundDim: clamp(r.backgroundDim, 0, 100, d.backgroundDim),
    homeBanner: url(r.homeBanner, d.homeBanner),
    articles: articles(r.articles, d.articles),
    eggs: eggs(r.eggs, d.eggs),
    serverHome: typeof r.serverHome === 'boolean' ? r.serverHome : d.serverHome,
    layout: layout(r.layout),
    homePhoneOrder: HOME_PHONE_ORDERS.find((order) => order === r.homePhoneOrder) ?? d.homePhoneOrder,
    homeHideRepeats: typeof r.homeHideRepeats === 'boolean' ? r.homeHideRepeats : d.homeHideRepeats,
    loginBackground: url(r.loginBackground, d.loginBackground),
    loginDim: clamp(r.loginDim, 0, 100, d.loginDim),
    loginLogo: url(r.loginLogo, d.loginLogo),
    loginLogoLight: url(r.loginLogoLight, d.loginLogoLight),
    monoFont: MONO_FONTS.find((font) => font === r.monoFont) ?? d.monoFont,
    lightBackground: optional(r.lightBackground, d.lightBackground),
    lightSurface: optional(r.lightSurface, d.lightSurface),
    lightText: optional(r.lightText, d.lightText),
    blockOpacity: clamp(r.blockOpacity, 0, 100, d.blockOpacity),
    glass: typeof r.glass === 'boolean' ? r.glass : d.glass,
    blockBorder: typeof r.blockBorder === 'boolean' ? r.blockBorder : d.blockBorder,
    inputBorder: typeof r.inputBorder === 'boolean' ? r.inputBorder : d.inputBorder,
    clickEffect: CLICK_EFFECTS.find((effect) => effect === r.clickEffect) ?? d.clickEffect,
    toastStyle: TOAST_STYLES.find((style) => style === r.toastStyle) ?? d.toastStyle,
    pageTransition: PAGE_TRANSITIONS.find((transition) => transition === r.pageTransition) ?? d.pageTransition,
    cardEntrance: CARD_ENTRANCES.find((entrance) => entrance === r.cardEntrance) ?? d.cardEntrance,
    hoverEffect: HOVER_EFFECTS.find((effect) => effect === r.hoverEffect) ?? d.hoverEffect,
    overlayMotion: OVERLAY_MOTIONS.find((motion) => motion === r.overlayMotion) ?? d.overlayMotion,
    animationSpeed: ANIMATION_SPEEDS.find((speed) => speed === r.animationSpeed) ?? d.animationSpeed,
    reduceMotion: typeof r.reduceMotion === 'boolean' ? r.reduceMotion : d.reduceMotion,
    pageTitles: typeof r.pageTitles === 'boolean' ? r.pageTitles : d.pageTitles,
    boxStyle: BOX_STYLES.find((style) => style === r.boxStyle) ?? d.boxStyle,
    statStyle: STAT_STYLES.find((style) => style === r.statStyle) ?? d.statStyle,
    consoleLayout: consoleLayout(r.consoleLayout, d.consoleLayout),
    terminalFrame: TERMINAL_FRAMES.find((frame) => frame === r.terminalFrame) ?? d.terminalFrame,
    terminalHeight: TERMINAL_HEIGHTS.find((height) => height === r.terminalHeight) ?? d.terminalHeight,
    terminalCursor: TERMINAL_CURSORS.find((cursor) => cursor === r.terminalCursor) ?? d.terminalCursor,
    terminalCursorBlink: typeof r.terminalCursorBlink === 'boolean' ? r.terminalCursorBlink : d.terminalCursorBlink,
    terminalLineHeight: lineHeight(r.terminalLineHeight, d.terminalLineHeight),
    terminalColors: terminalColors(r.terminalColors, d.terminalColors),
    consoleBanner: CONSOLE_BANNERS.find((banner) => banner === r.consoleBanner) ?? d.consoleBanner,
    chartStyle: CHART_STYLES.find((style) => style === r.chartStyle) ?? d.chartStyle,
    chartHeight: CHART_HEIGHTS.find((height) => height === r.chartHeight) ?? d.chartHeight,
    chartArrangement: CHART_ARRANGEMENTS.find((value) => value === r.chartArrangement) ?? d.chartArrangement,
    consoleCommands: consoleCommands(r.consoleCommands, d.consoleCommands),
    authLayout: AUTH_LAYOUTS.find((layout) => layout === r.authLayout) ?? d.authLayout,
    authLogoPosition: AUTH_POSITIONS.find((position) => position === r.authLogoPosition) ?? d.authLogoPosition,
    supportLinks: supportLinks(r.supportLinks, d.supportLinks),
    supportLinksPosition:
      AUTH_POSITIONS.find((position) => position === r.supportLinksPosition) ?? d.supportLinksPosition,
    authTitle: line(r.authTitle, MAX_AUTH_TITLE, d.authTitle),
    authSubtitle: line(r.authSubtitle, MAX_AUTH_TEXT, d.authSubtitle),
    authFooter: line(r.authFooter, MAX_AUTH_TEXT, d.authFooter),
    loginBackgroundLight: url(r.loginBackgroundLight, d.loginBackgroundLight),
    menuSupportLinks: typeof r.menuSupportLinks === 'boolean' ? r.menuSupportLinks : d.menuSupportLinks,
    schemeToggle: typeof r.schemeToggle === 'boolean' ? r.schemeToggle : d.schemeToggle,
    tabStyle: TAB_STYLES.find((style) => style === r.tabStyle) ?? d.tabStyle,
    contentWidth: CONTENT_WIDTHS.find((width) => width === r.contentWidth) ?? d.contentWidth,
    skipLink: typeof r.skipLink === 'boolean' ? r.skipLink : d.skipLink,
    serverListView: SERVER_LIST_VIEWS.find((view) => view === r.serverListView) ?? d.serverListView,
    serverListGroup: SERVER_LIST_GROUPS.find((group) => group === r.serverListGroup) ?? d.serverListGroup,
    serverCardStyle: SERVER_CARD_STYLES.find((style) => style === r.serverCardStyle) ?? d.serverCardStyle,
    tableStyle: TABLE_STYLES.find((style) => style === r.tableStyle) ?? d.tableStyle,
    navHover: NAV_HOVERS.find((hover) => hover === r.navHover) ?? d.navHover,
    searchComponent: SEARCH_COMPONENTS.find((search) => search === r.searchComponent) ?? d.searchComponent,
    sidebarLayout: SIDEBAR_LAYOUTS.find((layout) => layout === r.sidebarLayout) ?? d.sidebarLayout,
    dockPosition: DOCK_POSITIONS.find((position) => position === r.dockPosition) ?? d.dockPosition,
    sidebarCollapse: SIDEBAR_COLLAPSES.find((collapse) => collapse === r.sidebarCollapse) ?? d.sidebarCollapse,
    sidebarWidth: clamp(r.sidebarWidth, SIDEBAR_WIDTH.min, SIDEBAR_WIDTH.max, d.sidebarWidth),
    topBarStyle: TOP_BAR_STYLES.find((style) => style === r.topBarStyle) ?? d.topBarStyle,
    density: DENSITIES.find((density) => density === r.density) ?? d.density,
    userLayout: userLayout(r.userLayout, d.userLayout),
    browserBarSync: typeof r.browserBarSync === 'boolean' ? r.browserBarSync : d.browserBarSync,
    favicon: url(r.favicon, d.favicon),
    browserBarColor: BROWSER_BAR_COLORS.find((mode) => mode === r.browserBarColor) ?? d.browserBarColor,
    mobileNav: MOBILE_NAVS.find((nav) => nav === r.mobileNav) ?? d.mobileNav,
    mobileTopBar: typeof r.mobileTopBar === 'boolean' ? r.mobileTopBar : d.mobileTopBar,
    logoHeight: clamp(r.logoHeight, LOGO_HEIGHT.min, LOGO_HEIGHT.max, d.logoHeight),
    mobileLogoHeight: clamp(r.mobileLogoHeight, MOBILE_LOGO_HEIGHT.min, MOBILE_LOGO_HEIGHT.max, d.mobileLogoHeight),
    mobileMenuWidth: MOBILE_MENU_WIDTHS.find((width) => width === r.mobileMenuWidth) ?? d.mobileMenuWidth,
    mobileMenuDensity: MOBILE_MENU_DENSITIES.find((density) => density === r.mobileMenuDensity) ?? d.mobileMenuDensity,
    mobileMenuHeader: MOBILE_MENU_HEADERS.find((header) => header === r.mobileMenuHeader) ?? d.mobileMenuHeader,
    mobileEditor: typeof r.mobileEditor === 'boolean' ? r.mobileEditor : d.mobileEditor,
    allowPureBlack: typeof r.allowPureBlack === 'boolean' ? r.allowPureBlack : d.allowPureBlack,
    adminNavOrder:
      r.adminNavOrder && typeof r.adminNavOrder === 'object' && !Array.isArray(r.adminNavOrder)
        ? normalizeNavOrder(r.adminNavOrder)
        : d.adminNavOrder,
    userArrange: normalizeNavArrange(r.userArrange, d.userArrange),
    emailSync: typeof r.emailSync === 'boolean' ? r.emailSync : d.emailSync,
    emailTheme: EMAIL_THEMES.find((mode) => mode === r.emailTheme) ?? d.emailTheme,
    emailBackground: optional(r.emailBackground, d.emailBackground),
    emailSurface: optional(r.emailSurface, d.emailSurface),
    emailText: optional(r.emailText, d.emailText),
    emailAccent: optional(r.emailAccent, d.emailAccent),
    emailAccentText: optional(r.emailAccentText, d.emailAccentText),
    emailLogo: url(r.emailLogo, d.emailLogo),
    emailLogoLight: url(r.emailLogoLight, d.emailLogoLight),
    emailFooter:
      typeof r.emailFooter === 'string'
        ? [...r.emailFooter.replace(CONTROL, '').replace(/[{}]/g, '')].slice(0, MAX_EMAIL_FOOTER).join('')
        : d.emailFooter,
  };
}
