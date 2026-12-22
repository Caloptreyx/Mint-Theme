import type { Section } from '../elements/editor/Sections.tsx';
import type { ExtTranslationKey as Key } from '../translations.ts';
import type { NebulaTheme } from './theme.ts';

/** A translation key, or a prefix ending in `.` that stands for every key under it. */
type Term = Key | `editor.${string}.`;

export type ColorKey = keyof Pick<
  NebulaTheme,
  | 'accent'
  | 'highlight'
  | 'background'
  | 'surface'
  | 'text'
  | 'surfaceRaised'
  | 'surfaceOverlay'
  | 'textMuted'
  | 'textFaint'
  | 'textOnAccent'
  | 'line'
  | 'scrollbar'
  | 'buttonColor'
  | 'buttonText'
  | 'success'
  | 'warning'
  | 'danger'
  | 'offline'
  | 'chartOne'
  | 'chartTwo'
  | 'lightBackground'
  | 'lightSurface'
  | 'lightText'
>;

/** Groups shown in the Colours section; the optional ones fall back to a derived value when cleared. */
type ColorGroup =
  | 'accents'
  | 'surfaces'
  | 'surfacesExtra'
  | 'text'
  | 'textExtra'
  | 'lines'
  | 'buttons'
  | 'status'
  | 'charts'
  | 'light';

export const COLOR_GROUPS: { group: ColorGroup; keys: ColorKey[]; optional?: boolean }[] = [
  { group: 'accents', keys: ['accent', 'highlight'] },
  { group: 'surfaces', keys: ['background', 'surface'] },
  { group: 'surfacesExtra', keys: ['surfaceRaised', 'surfaceOverlay'], optional: true },
  { group: 'text', keys: ['text'] },
  { group: 'textExtra', keys: ['textMuted', 'textFaint', 'textOnAccent'], optional: true },
  { group: 'lines', keys: ['line', 'scrollbar'], optional: true },
  { group: 'buttons', keys: ['buttonColor', 'buttonText'], optional: true },
  { group: 'status', keys: ['success', 'warning', 'danger', 'offline'], optional: true },
  { group: 'charts', keys: ['chartOne', 'chartTwo'], optional: true },
  { group: 'light', keys: ['lightBackground', 'lightSurface', 'lightText'], optional: true },
];

/**
 * One setting the editor's search finds: its section, its label (the text the editor scrolls to, so it must be
 * rendered in that section exactly like this) and more text that also finds it: descriptions, headings, options.
 * `fields` names the theme fields it edits (tests/editorSearch.test.ts checks every field has a setting).
 */
export interface Setting {
  section: Section;
  label: Key;
  also?: Term[];
  fields?: (keyof NebulaTheme)[];
}

export const SETTINGS: Setting[] = [
  { section: 'presets', label: 'library.saveAsPreset', also: ['library.saveAsPresetDescription'] },
  {
    section: 'presets',
    label: 'library.custom',
    also: ['library.rename', 'library.delete', 'library.overwrite'],
  },
  {
    section: 'presets',
    label: 'library.builtin',
    also: ['library.offer', 'library.offered', 'library.includeLayout', 'library.includeLayoutDescription'],
  },
  {
    section: 'schedules',
    label: 'schedule.add',
    also: [
      'schedule.description',
      'schedule.yearly',
      'schedule.yearlyDescription',
      'schedule.timeZone',
      'schedule.activeNow',
    ],
  },

  ...COLOR_GROUPS.flatMap(({ group, keys, optional }) =>
    keys.map((key): Setting => ({
      section: 'colours',
      label: `editor.${key}`,
      also: optional ? [`editor.group.${group}`] : [`editor.group.${group}`, `editor.${key}Description` as Key],
      fields: [key],
    })),
  ),

  {
    section: 'style',
    label: 'editor.font',
    also: ['editor.fontExo', 'editor.fontMontserrat', 'editor.fontOutfit', 'editor.fontJakarta', 'editor.fontSpace'],
    fields: ['font'],
  },
  {
    section: 'style',
    label: 'editor.monoFont',
    also: ['editor.monoFontDescription', 'editor.monoFontJetbrains', 'editor.monoFontFira'],
    fields: ['monoFont'],
  },
  { section: 'style', label: 'editor.buttonStyle', also: ['editor.buttons.'], fields: ['buttonStyle'] },
  { section: 'style', label: 'editor.radius', also: ['editor.blocks.title'], fields: ['radius'] },
  {
    section: 'style',
    label: 'editor.blocks.opacity',
    also: ['editor.blocks.title', 'editor.blocks.opacityDescription'],
    fields: ['blockOpacity'],
  },
  {
    section: 'style',
    label: 'editor.blocks.glass',
    also: ['editor.blocks.glassHint', 'editor.blocks.glassOn'],
    fields: ['glass'],
  },
  { section: 'style', label: 'editor.blocks.border', also: ['editor.blocks.title'], fields: ['blockBorder'] },
  { section: 'style', label: 'editor.elementRadius', also: ['editor.elements.title'], fields: ['elementRadius'] },
  {
    section: 'style',
    label: 'editor.elements.inputBorder',
    also: ['editor.elements.title'],
    fields: ['inputBorder'],
  },

  {
    section: 'background',
    label: 'editor.backgroundImage',
    also: ['editor.backgroundImageDescription'],
    fields: ['backgroundImage'],
  },
  { section: 'background', label: 'editor.backgroundDim', fields: ['backgroundDim'] },
  {
    section: 'background',
    label: 'editor.favicon.label',
    also: ['editor.favicon.description'],
    fields: ['favicon'],
  },

  {
    section: 'sharing',
    label: 'editor.sharing.barColor',
    also: ['editor.sharing.barColorDescription', 'editor.sharing.barColors.'],
    fields: ['browserBarColor'],
  },
  {
    section: 'sharing',
    label: 'editor.sharing.sync',
    also: ['editor.sharing.syncDescription'],
    fields: ['browserBarSync'],
  },
  {
    section: 'sharing',
    label: 'editor.sharing.linkPreview',
    also: [
      'editor.sharing.linkPreviewDescription',
      'editor.sharing.editMetadata',
      'editor.sharing.chat',
      'editor.sharing.social',
      'editor.sharing.colorsHint',
    ],
  },
  {
    section: 'sharing',
    label: 'editor.sharing.app',
    also: ['editor.sharing.appDescription', 'editor.sharing.splashColor', 'editor.sharing.splashHint'],
  },

  {
    section: 'layouts',
    label: 'editor.layoutPresets.label',
    also: ['editor.layoutPresets.description', 'editor.layoutPresets.names.', 'editor.layoutPresets.details.'],
  },
  {
    section: 'layouts',
    label: 'editor.layoutPresets.userNavigation',
    also: ['editor.layoutPresets.usersTitle', 'editor.layoutPresets.userNavigationDescription'],
    // both switches are one field
    fields: ['userLayout'],
  },
  {
    section: 'layouts',
    label: 'editor.layoutPresets.userDensity',
    also: ['editor.layoutPresets.usersTitle', 'editor.layoutPresets.userDensityDescription'],
  },

  {
    section: 'sidebar',
    label: 'editor.navLayout.layout',
    also: ['editor.navLayout.layoutDescription', 'editor.navLayout.layouts.'],
    fields: ['sidebarLayout'],
  },
  {
    section: 'sidebar',
    label: 'editor.navLayout.dock',
    also: ['editor.navLayout.dockDescription', 'editor.navLayout.dockHorizontal', 'editor.navLayout.docks.'],
    fields: ['dockPosition'],
  },
  {
    section: 'sidebar',
    label: 'editor.navLayout.collapse',
    also: [
      'editor.navLayout.collapseDescription',
      'editor.navLayout.collapseUnavailable',
      'editor.navLayout.collapses.',
    ],
    fields: ['sidebarCollapse'],
  },
  {
    section: 'sidebar',
    label: 'editor.navLayout.width',
    also: ['editor.navLayout.widthDescription', 'editor.navLayout.widthUnavailable', 'editor.navLayout.widthAuto'],
    fields: ['sidebarWidth'],
  },
  {
    section: 'sidebar',
    label: 'editor.navLayout.topBar',
    also: [
      'editor.navLayout.topBarDescription',
      'editor.navLayout.topBarUnavailable',
      'editor.navLayout.topBarStyles.',
    ],
    fields: ['topBarStyle'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileNav.label',
    also: ['editor.mobileNav.description', 'editor.mobileNav.options.'],
    fields: ['mobileNav'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileTopBar.label',
    also: ['editor.mobileTopBar.description'],
    fields: ['mobileTopBar'],
  },
  {
    section: 'sidebar',
    label: 'editor.logo.height',
    also: ['editor.logo.heightDescription', 'editor.logo.auto', 'editor.logo.lightNote'],
    fields: ['logoHeight'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileMenu.logoHeight',
    also: ['editor.mobileMenu.logoHeightDescription', 'editor.mobileMenu.logoAuto', 'editor.mobileMenu.logoDesktop'],
    fields: ['mobileLogoHeight'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileMenu.width',
    also: ['editor.mobileMenu.widthDescription', 'editor.mobileMenu.widths.'],
    fields: ['mobileMenuWidth'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileMenu.density',
    also: ['editor.mobileMenu.densityDescription', 'editor.mobileMenu.densities.'],
    fields: ['mobileMenuDensity'],
  },
  {
    section: 'sidebar',
    label: 'editor.mobileMenu.header',
    also: ['editor.mobileMenu.headerDescription', 'editor.mobileMenu.headers.'],
    fields: ['mobileMenuHeader'],
  },

  {
    section: 'menu',
    label: 'editor.navStyle.linkStyle',
    also: ['editor.navStyle.hoverDescription', 'editor.navStyle.hovers.'],
    fields: ['navHover'],
  },
  {
    section: 'menu',
    label: 'editor.navStyle.search',
    also: ['editor.navStyle.searchDescription', 'editor.navStyle.searches.', 'editor.navStyle.searchHints.'],
    fields: ['searchComponent'],
  },
  {
    section: 'menu',
    label: 'editor.navStyle.schemeToggle',
    also: ['editor.navStyle.schemeToggleDescription'],
    fields: ['schemeToggle'],
  },
  {
    section: 'menu',
    label: 'editor.navStyle.menuSupportLinks',
    also: ['editor.navStyle.menuSupportLinksDescription'],
    fields: ['menuSupportLinks'],
  },

  {
    section: 'menuOrder',
    label: 'editor.sidebarGroups',
    also: ['editor.sidebarGroupsDescription'],
    fields: ['sidebarGroups'],
  },
  {
    section: 'menuOrder',
    label: 'editor.navOrder.userArrange',
    also: ['editor.navOrder.userArrangeDescription', 'editor.navOrder.menus.'],
    fields: ['userArrange'],
  },
  {
    section: 'menuOrder',
    label: 'editor.navOrder.label',
    also: ['editor.navOrder.description'],
    fields: ['adminNavOrder'],
  },

  { section: 'home', label: 'editor.serverHome', also: ['editor.serverHomeDescription'], fields: ['serverHome'] },
  {
    section: 'home',
    label: 'editor.column.left',
    also: ['editor.homeCards', 'editor.layoutDescription', 'editor.column.right', 'editor.card.', 'editor.hideCard'],
    fields: ['layout'],
  },
  {
    section: 'home',
    label: 'editor.homePhoneOrder',
    also: ['editor.homeCards', 'editor.homePhoneOrderDescription'],
    fields: ['homePhoneOrder'],
  },
  {
    section: 'home',
    label: 'editor.homeHideRepeats',
    also: ['editor.homeCards', 'editor.homeHideRepeatsDescription'],
    fields: ['homeHideRepeats'],
  },
  {
    section: 'home',
    label: 'editor.homeBanner',
    also: ['editor.homeImages', 'editor.homeBannerDescription'],
    fields: ['homeBanner'],
  },
  {
    section: 'home',
    label: 'editor.eggImages',
    also: ['editor.homeImages', 'editor.eggImagesDescription', 'editor.egg', 'editor.eggBanner', 'editor.eggIcon'],
    fields: ['eggs'],
  },
  {
    section: 'home',
    label: 'editor.articles',
    also: ['editor.articlesDescription', 'editor.addArticle'],
    fields: ['articles'],
  },

  {
    section: 'console',
    label: 'editor.consoleLayout.title',
    also: [
      'editor.consoleLayout.description',
      'editor.consoleLayout.terminal',
      'editor.consoleLayout.slot.',
      'editor.consoleLayout.widget.',
    ],
    fields: ['consoleLayout'],
  },
  {
    section: 'console',
    label: 'editor.consoleLayout.presets',
    also: ['editor.consoleLayout.presetsDescription', 'editor.consoleLayout.presetNames.'],
  },
  {
    section: 'console',
    label: 'editor.console.frame',
    also: ['editor.console.terminalTitle', 'editor.console.frameDescription', 'editor.console.frames.'],
    fields: ['terminalFrame'],
  },
  {
    section: 'console',
    label: 'editor.console.height',
    also: ['editor.console.terminalTitle', 'editor.console.heightDescription', 'editor.console.heights.'],
    fields: ['terminalHeight'],
  },
  {
    section: 'console',
    label: 'editor.console.cursor',
    also: ['editor.console.terminalTitle', 'editor.console.cursorDescription', 'editor.console.cursors.'],
    fields: ['terminalCursor'],
  },
  {
    section: 'console',
    label: 'editor.console.cursorBlink',
    also: ['editor.console.terminalTitle', 'editor.console.cursorBlinkDescription'],
    fields: ['terminalCursorBlink'],
  },
  {
    section: 'console',
    label: 'editor.console.lineHeight',
    also: ['editor.console.terminalTitle'],
    fields: ['terminalLineHeight'],
  },
  {
    section: 'console',
    label: 'editor.console.terminalColors',
    also: [
      'editor.console.terminalColorsDescription',
      'editor.console.terminalPalette',
      'editor.console.terminalPaletteCore',
      'editor.console.terminalNormal',
      'editor.console.terminalBright',
      'editor.console.terminalColorNames.',
    ],
    fields: ['terminalColors'],
  },
  {
    section: 'console',
    label: 'editor.console.banner',
    also: ['editor.console.bannerTitle', 'editor.console.bannerDescription', 'editor.console.banners.'],
    fields: ['consoleBanner'],
  },
  {
    section: 'console',
    label: 'editor.console.chartStyle',
    also: ['editor.console.chartsTitle', 'editor.console.chartStyles.'],
    fields: ['chartStyle'],
  },
  {
    section: 'console',
    label: 'editor.console.chartHeight',
    also: ['editor.console.chartsTitle', 'editor.console.chartHeights.'],
    fields: ['chartHeight'],
  },
  {
    section: 'console',
    label: 'editor.console.chartArrangement',
    also: [
      'editor.console.chartsTitle',
      'editor.console.chartArrangementDescription',
      'editor.console.chartArrangements.',
    ],
    fields: ['chartArrangement'],
  },
  {
    section: 'console',
    label: 'editor.console.commandsTitle',
    also: [
      'editor.console.commandsDescription',
      'editor.console.commandLabel',
      'editor.console.command',
      'editor.console.addCommand',
    ],
    fields: ['consoleCommands'],
  },

  {
    section: 'servers',
    label: 'editor.serverCards.cardStyle',
    also: ['editor.serverCards.cardStyleDescription', 'editor.serverCards.styles.'],
    fields: ['serverListView', 'serverCardStyle'],
  },
  {
    section: 'servers',
    label: 'editor.serverCards.listGroup',
    also: ['editor.serverCards.listGroupDescription'],
    fields: ['serverListGroup'],
  },

  {
    section: 'login',
    label: 'editor.authLayout.layout',
    also: ['editor.authLayout.layoutDescription', 'editor.authLayout.layouts.'],
    fields: ['authLayout'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.logoPosition',
    also: ['editor.authLayout.positions.'],
    fields: ['authLogoPosition'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.authTitle',
    also: ['editor.authLayout.textsTitle', 'editor.authLayout.authTitleDescription'],
    fields: ['authTitle'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.authSubtitle',
    also: ['editor.authLayout.authSubtitleDescription'],
    fields: ['authSubtitle'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.authFooter',
    also: ['editor.authLayout.authFooterDescription'],
    fields: ['authFooter'],
  },
  {
    section: 'login',
    label: 'editor.login.background',
    also: ['editor.authLayout.appearanceTitle', 'editor.login.backgroundDescription'],
    fields: ['loginBackground'],
  },
  {
    section: 'login',
    label: 'editor.login.backgroundLight',
    also: ['editor.login.backgroundLightDescription'],
    fields: ['loginBackgroundLight'],
  },
  { section: 'login', label: 'editor.login.dim', fields: ['loginDim'] },
  { section: 'login', label: 'editor.login.logo', also: ['editor.login.logoDescription'], fields: ['loginLogo'] },
  {
    section: 'login',
    label: 'editor.login.logoLight',
    also: ['editor.login.logoLightDescription'],
    fields: ['loginLogoLight'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.linksTitle',
    also: ['editor.authLayout.linksDescription', 'editor.authLayout.icons.', 'editor.authLayout.addLink'],
    fields: ['supportLinks'],
  },
  {
    section: 'login',
    label: 'editor.authLayout.linksPosition',
    also: ['editor.authLayout.positions.'],
    fields: ['supportLinksPosition'],
  },

  {
    section: 'emails',
    label: 'editor.email.enabled',
    also: ['editor.email.enabledDescription', 'editor.email.overridesReset'],
  },
  { section: 'emails', label: 'editor.email.sync', also: ['editor.email.syncDescription'], fields: ['emailSync'] },
  {
    section: 'emails',
    label: 'editor.email.theme',
    also: [
      'editor.email.themeDescription',
      'editor.email.themes.',
      'editor.email.customColorsTitle',
      'editor.email.colors.',
    ],
    fields: ['emailTheme', 'emailBackground', 'emailSurface', 'emailText', 'emailAccent', 'emailAccentText'],
  },
  {
    section: 'emails',
    label: 'editor.email.logo',
    also: ['editor.email.brandingTitle', 'editor.email.logoDescription'],
    fields: ['emailLogo'],
  },
  {
    section: 'emails',
    label: 'editor.email.logoLight',
    also: ['editor.email.brandingTitle', 'editor.email.logoLightDescription'],
    fields: ['emailLogoLight'],
  },
  {
    section: 'emails',
    label: 'editor.email.footer',
    also: ['editor.email.brandingTitle', 'editor.email.footerDescription'],
    fields: ['emailFooter'],
  },

  {
    section: 'interface',
    label: 'editor.interface.pageTitles',
    also: ['editor.interface.pageTitlesDescription'],
    fields: ['pageTitles'],
  },
  {
    section: 'interface',
    label: 'editor.interface.mobileEditor',
    also: ['editor.interface.mobileEditorDescription'],
    fields: ['mobileEditor'],
  },
  {
    section: 'interface',
    label: 'editor.interface.allowPureBlack',
    also: ['editor.interface.allowPureBlackDescription'],
    fields: ['allowPureBlack'],
  },
  {
    section: 'interface',
    label: 'editor.interface.contentWidth',
    also: ['editor.interface.contentWidthDescription', 'editor.interface.contentWidths.'],
    fields: ['contentWidth'],
  },
  {
    section: 'interface',
    label: 'editor.interface.density',
    also: ['editor.interface.densityDescription', 'editor.interface.densities.'],
    fields: ['density'],
  },
  {
    section: 'interface',
    label: 'editor.interface.skipLink',
    also: ['editor.interface.skipLinkDescription'],
    fields: ['skipLink'],
  },

  {
    section: 'motion',
    label: 'editor.interface.pageTransition',
    also: ['editor.interface.pageTransitionDescription', 'editor.interface.transitions.'],
    fields: ['pageTransition'],
  },
  {
    section: 'motion',
    label: 'editor.motion.cardEntrance',
    also: ['editor.motion.cardEntranceDescription', 'editor.motion.cardEntrances.'],
    fields: ['cardEntrance'],
  },
  {
    section: 'motion',
    label: 'editor.motion.hoverEffect',
    also: ['editor.motion.hoverEffectDescription', 'editor.motion.hovers.'],
    fields: ['hoverEffect'],
  },
  {
    section: 'motion',
    label: 'editor.elements.clickEffect',
    also: ['editor.elements.clickEffectDescription', 'editor.elements.click.'],
    fields: ['clickEffect'],
  },
  {
    section: 'motion',
    label: 'editor.motion.overlayMotion',
    also: ['editor.motion.overlayMotionDescription', 'editor.motion.overlays.'],
    fields: ['overlayMotion'],
  },
  {
    section: 'motion',
    label: 'editor.motion.animationSpeed',
    also: ['editor.motion.animationSpeedDescription', 'editor.motion.speeds.'],
    fields: ['animationSpeed'],
  },
  {
    section: 'motion',
    label: 'editor.motion.reduceMotion',
    also: ['editor.motion.reduceMotionDescription'],
    fields: ['reduceMotion'],
  },

  {
    section: 'components',
    label: 'editor.boxes.boxStyle',
    also: ['editor.boxes.title', 'editor.boxes.boxStyleDescription', 'editor.boxes.styles.'],
    fields: ['boxStyle'],
  },
  {
    section: 'components',
    label: 'editor.boxes.statStyle',
    also: ['editor.boxes.statsTitle', 'editor.boxes.statStyleDescription', 'editor.boxes.stats.'],
    fields: ['statStyle'],
  },
  {
    section: 'components',
    label: 'editor.serverCards.tableStyle',
    also: ['editor.serverCards.tablesTitle', 'editor.serverCards.tableStyleDescription', 'editor.serverCards.tables.'],
    fields: ['tableStyle'],
  },
  {
    section: 'components',
    label: 'editor.interface.tabStyle',
    also: ['editor.interface.tabStyleDescription', 'editor.interface.tabStyles.'],
    fields: ['tabStyle'],
  },
  {
    section: 'components',
    label: 'editor.interface.toastStyle',
    also: ['editor.interface.toastStyleDescription', 'editor.interface.toasts.'],
    fields: ['toastStyle'],
  },
];

/** The setting a link names: the one editing a theme field, or by its label key one that edits none (Layout presets). */
export const settingFor = (target: string): Setting | undefined =>
  SETTINGS.find(({ fields }) => fields?.some((field) => field === target)) ??
  SETTINGS.find(({ label }) => label === target);

/** The keys a setting's `also` stands for, prefixes expanded against every key there is. */
export function expandTerms(terms: readonly string[], keys: readonly string[]): string[] {
  return terms.flatMap((term) => (term.endsWith('.') ? keys.filter((key) => key.startsWith(term)) : [term]));
}

/** A setting with its text in the current language. */
export interface SearchDoc {
  label: string;
  section: string;
  also: string[];
}

export interface SearchHit<T extends SearchDoc> {
  doc: T;
  /** The text that matched, when the label and section alone did not. */
  hint: string | null;
}

/** Lower case, accents folded. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Other words a query word also finds (English: every setting's English text is searched too). A word of four
 * letters or more stands for the aliases of every key it starts, so 'mobi' already finds the Phone settings.
 */
export const SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = {
  mobile: ['phone'],
  smartphone: ['phone'],
  cellphone: ['phone'],
  touch: ['phone'],
  kanban: ['board'],
  phone: ['mobile'],
  holiday: ['schedule'],
  seasonal: ['schedule'],
  calendar: ['schedule'],
  drawer: ['phone menu'],
  banner: ['logo'],
  size: ['height', 'width'],
  density: ['spacing', 'compact'],
  color: ['colour'],
  colors: ['colours'],
  gray: ['grey'],
  grey: ['gray'],
  notification: ['toast'],
  popup: ['toast'],
  navigation: ['menu', 'nav'],
  navbar: ['menu'],
  collapse: ['fold'],
  minimize: ['fold'],
  sidebar: ['menu'],
  transparency: ['opacity'],
  transparent: ['opacity'],
  blur: ['glass'],
  rounded: ['radius', 'corner'],
  rounding: ['radius', 'corner'],
  typography: ['font'],
  typeface: ['font'],
  terminal: ['console'],
  animation: ['motion', 'transition'],
  icon: ['favicon'],
  help: ['support'],
  accessibility: ['skip', 'keyboard'],
  container: ['width'],
  pwa: ['installed app'],
  manifest: ['installed app'],
  og: ['link preview'],
  unfurl: ['link preview'],
};

/** The texts a query word finds: itself and its aliases. */
function variants(word: string, aliases: Readonly<Record<string, readonly string[]>>): string[] {
  const out = [word];
  for (const [key, targets] of Object.entries(aliases)) {
    if (key === word || (word.length >= 4 && key.startsWith(word))) out.push(...targets);
  }
  return out;
}

/**
 * Settings holding every word of the query (or one of its `aliases`) anywhere in their text, best first: label
 * starting with the query, every word in the label, every word in label and section, the rest. Ties keep the
 * editor's order.
 */
export function searchSettings<T extends SearchDoc>(
  docs: readonly T[],
  query: string,
  aliases: Readonly<Record<string, readonly string[]>> = SEARCH_ALIASES,
): SearchHit<T>[] {
  const phrase = fold(query).trim().replace(/\s+/g, ' ');
  const words = phrase
    .split(' ')
    .filter(Boolean)
    .map((word) => variants(word, aliases));
  if (words.length === 0) return [];
  const has = (text: string, word: string[]) => word.some((variant) => text.includes(variant));

  const scored: { hit: SearchHit<T>; score: number }[] = [];
  for (const doc of docs) {
    const label = fold(doc.label);
    const head = `${label} ${fold(doc.section)}`;
    const also = doc.also.map(fold);
    if (!words.every((word) => has(head, word) || also.some((text) => has(text, word)))) continue;

    const inLabel = words.every((word) => has(label, word));
    const inHead = words.every((word) => has(head, word));
    const score = label.startsWith(phrase) ? 0 : inLabel ? 1 : inHead ? 2 : 3;
    const missing = words.find((word) => !has(head, word));
    const hintIndex = missing === undefined ? -1 : also.findIndex((text) => has(text, missing));
    scored.push({ hit: { doc, hint: hintIndex < 0 ? null : doc.also[hintIndex] }, score });
  }

  return scored.sort((a, b) => a.score - b.score).map(({ hit }) => hit);
}
