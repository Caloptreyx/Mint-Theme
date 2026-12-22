import type { MobileMenuWidth, NavHover, NebulaTheme, SidebarCollapse } from '../theme.ts';
import type { Motion } from './motion.ts';
// The menu link styles and the sidebar layouts.
import { customSidebarWidth, foldMode } from '../sidebarFold.ts';

const NAV_SOLID = 'background-color:var(--nebula-nav-accent);color:var(--mantine-primary-color-contrast);';
const NAV_TINT = 'background-color:var(--nebula-nav-tint);color:var(--mantine-color-text);';
const NAV_FILL = 'background-color:var(--nebula-nav-fill);';
const NAV_SOFT_FILL =
  'background-color:color-mix(in srgb,var(--nebula-nav-fill) 60%,transparent);color:var(--mantine-color-text);';

/** Each style's hovered and current link, and the icon in either state; `round` makes every link a pill. */
const NAV_STYLES: Record<
  Exclude<NavHover, 'default'>,
  { hover: string; current: string; hoverIcon?: string; currentIcon?: string; round?: boolean }
> = {
  filled: { hover: NAV_TINT, current: NAV_SOLID },
  filledSecondary: { hover: NAV_SOFT_FILL, current: `${NAV_FILL}color:var(--nebula-nav-ink);` },
  iconPill: {
    hover: 'background-color:transparent;',
    current: 'background-color:transparent;color:var(--mantine-color-text);',
    hoverIcon: 'background-color:var(--nebula-nav-tint);color:var(--nebula-nav-ink);',
    currentIcon: NAV_SOLID,
  },
  pill: { hover: NAV_TINT, current: NAV_SOLID, round: true },
  pillSecondary: {
    hover: NAV_SOFT_FILL,
    current: `${NAV_FILL}color:var(--mantine-color-text);`,
    currentIcon: 'color:var(--nebula-nav-ink);',
    round: true,
  },
};

/** Menu links (navHoverCss; 'default' is app.css's accent tint on the current link), then the sidebar layout. */
export function navCss(t: NebulaTheme, motion: Motion): string[] {
  return [
    ...(t.navHover === 'default' ? [] : navHoverCss(t.navHover, motion)),
    ...layoutCss(t, motion),
    ...desktopLogoCss(t),
    ...phoneMenuCss(t),
  ];
}

/**
 * Core's AppIcon at `height` px inside a sidebar `header` (the desktop card's or the drawer's): a banner image (core
 * fills the width at its own height, `w-full h-auto`) or the square icon beside the panel's name (an h1, `h-12 w-12`
 * in an `h-16` row). The image keeps its proportions and is capped at the header's width.
 */
function logoCss(header: string, height: number): string[] {
  const logo = `${header} a > div.select-none:has(> img)`;
  return [
    `${logo}{height:auto;}`,
    `${logo} > img{display:block;flex:none;height:${height}px;width:auto;max-width:100%;object-fit:contain;}`,
    `${logo}:has(> h1) > img{width:${height}px;}`,
    // the light/dark button (app.css: absolute over a 4rem row) keeps its row from overlapping what follows
    `${header} a:has(+ .nebula-scheme-toggle) > div.select-none{display:flex;align-items:center;min-height:2.75rem;}`,
    `${header} .nebula-scheme-toggle{height:max(${height}px,2.75rem);}`,
  ];
}

/**
 * Core's menu links are a NavLink around a subtle Button that gets `active` while current, the same in every
 * sidebar layout; the horizontal layout repeats them in `.nebula-topnav` and its portaled section dropdowns
 * (`.nebula-topnav-menu`). The accent is read on the link, not the button, so `buttonColor` (which repaints the
 * blue variables on buttons) leaves the menu on the accent.
 */
function navHoverCss(hover: Exclude<NavHover, 'default'>, motion: Motion): string[] {
  const style = NAV_STYLES[hover];
  const on = (suffix: string) =>
    ['#sidebar-content', '.nebula-topnav', '.nebula-topnav-menu']
      .map((scope) => `html:root ${scope} a${suffix}`)
      .join(',');
  const BUTTON = ' > .mantine-Button-root';
  const ICON = ' .mantine-Button-label > :is(svg,.svg-inline--fa)';

  const css = [
    `${on('')}{--nebula-nav-accent:var(--mantine-color-blue-filled);--nebula-nav-tint:var(--mantine-color-blue-light);--nebula-nav-ink:var(--mantine-color-blue-light-color);}`,
    // the neutral fill: the overlay colour in dark mode, a step of the gray scale on light mode's near white
    'html:root[data-mantine-color-scheme="dark"]{--nebula-nav-fill:var(--mantine-color-default-hover);}',
    'html:root[data-mantine-color-scheme="light"]{--nebula-nav-fill:var(--mantine-color-gray-2);}',
    `@media (hover:hover){${on(`${BUTTON}:not(.active):hover`)}{${style.hover}}}`,
    // light mode draws the current link as an outline button
    `${on(`${BUTTON}.active`)}{border-color:transparent;${style.current}}`,
    // GroupedNav's rail marker keeps pointing at the current link; its hover tick belongs to the default look
    'html:root .nebula-sb-items a:not(.active):hover::before{background:transparent;}',
  ];
  if (style.round) css.push(`${on(BUTTON)}{border-radius:999px;}`);
  // FontAwesome's svg is content-box, so the padding grows a tile around the glyph
  if (hover === 'iconPill') {
    const icon = on(`${BUTTON}${ICON}`);
    css.push(
      `${icon}{padding:0.375em 0.3em;border-radius:var(--mantine-radius-sm);transition:background-color ${motion.ms(120)}ms ease,color ${motion.ms(120)}ms ease;}`,
      motion.still(`${icon}{transition:none;}`),
    );
  }
  if (style.hoverIcon) {
    css.push(`@media (hover:hover){${on(`${BUTTON}:not(.active):hover${ICON}`)}{${style.hoverIcon}}}`);
  }
  if (style.currentIcon) css.push(`${on(`${BUTTON}.active${ICON}`)}{${style.currentIcon}}`);
  return css;
}

/**
 * The desktop sidebar is core's `#sidebar-desktop` card beside the content column of the dashboard, server and
 * admin routers (the setup wizard's keeps core's look); app.css makes it flush, which is the 'default' layout.
 * Its display, width and position are Tailwind `!` utilities, and a layered !important beats any unlayered one,
 * so the rail and the hidden sidebar cap its size with max-width/max-height instead. Below lg the card is hidden
 * and core's drawer shows, which only phoneMenuCss touches. The bars across the content, the rail's logo and tooltips
 * are elements/sidebar/*; their static styles live in app.css.
 */
const sidebarUnder = (root: string) => `${root} #sidebar-desktop:has(~ :is(#dashboard-root,#server-root,#admin-root))`;
const SIDEBAR = sidebarUnder('html:root');
// core's header (logo, Quick actions, the server block) and footer (server switcher, account) wrappers
const headerOf = (sidebar: string) => `${sidebar} #sidebar-content > .shrink-0:first-child`;
const SIDEBAR_HEADER = headerOf(SIDEBAR);
/**
 * `sidebarCollapse`: SidebarFold (elements/sidebar/SidebarFold.tsx) mirrors how the desktop card shows onto html as
 * `data-nebula-fold`, 'rail' while folded and 'open' at its full width.
 */
const FOLDED = sidebarUnder("html:root[data-nebula-fold='rail']");
const UNFOLDED = sidebarUnder("html:root[data-nebula-fold='open']");

/**
 * `logoHeight`: the logo in the desktop card's header, in the bars across the content (the dock, also the horizontal
 * layout's, which app.css sizes at 2.5rem; at most 4rem there) and the slim rail's square icon (at most the rail's
 * 3rem). 0 emits nothing. The phone menu follows it unless `mobileLogoHeight` is set (phoneMenuCss).
 */
function desktopLogoCss(t: NebulaTheme): string[] {
  const height = t.logoHeight;
  if (height <= 0) return [];
  const railLogo = (sidebar: string) =>
    `${sidebar} .nebula-rail-logo{width:min(${height}px,3rem);height:min(${height}px,3rem);}`;
  return [
    // the rail hides core's AppIcon for its square icon (the header rules would outrank that)
    ...(t.sidebarLayout === 'slim' ? [railLogo(SIDEBAR)] : logoCss(SIDEBAR_HEADER, height)),
    // a sidebar that folds has both: the folded rail hides core's AppIcon again, over the header rules
    ...(foldMode(t)
      ? [railLogo(FOLDED), `${headerOf(FOLDED)} a:has(> .nebula-rail-logo) > :not(.nebula-rail-logo){display:none;}`]
      : []),
    `html:root .nebula-dock > a > div{height:min(${height}px,4rem);}`,
  ];
}

/**
 * 'slim': a fixed 64px icon rail; RailTip names the links in tooltips, GroupedNav shows every section's links. `sidebar`
 * is the desktop card's selector: the slim layout's, or a sidebar folded by `sidebarCollapse`.
 */
function railCss(sidebar = SIDEBAR): string[] {
  // core's links, and 'Arrange menu' (elements/sidebar/ArrangeMenu.tsx), which copies their button
  const LINK = `${sidebar} :is(a > .mantine-Button-root,.nebula-arrange)`;
  const SEARCH = `${headerOf(sidebar)} > .mantine-Button-root`;
  // core's server block (in a link to the server from panel 1.2.5), inside RailServer's wrapper
  const SERVER = `${sidebar} .nebula-rail-server .mantine-Card-root`;
  const ACCOUNT = `${sidebar} #sidebar-account-card`;
  return [
    // core pads the card with an inline style (Mantine's `p`), as it does the server block and account cards below
    `${sidebar}{max-width:4rem;padding:0.5rem!important;}`,
    // app.css lets the scroller reach into the padding for its bar; the rail is too narrow for one
    `${sidebar} #sidebar-content > .overflow-y-auto{margin-inline-end:-0.5rem;padding-inline-end:0.5rem;scrollbar-width:none;}`,
    // the names shrink to nothing rather than going, so screen readers still read them
    `${LINK}{padding-inline:0;}`,
    `${LINK} .mantine-Button-label{justify-content:center;font-size:0;}`,
    `${LINK} .mantine-Button-label > :is(svg,.svg-inline--fa){margin:0;font-size:1rem;}`,
    // RailLogo's square icon stands in for the logo or banner
    `${sidebar} .nebula-rail-logo{display:block;}`,
    `${sidebar} a:has(> .nebula-rail-logo) > :not(.nebula-rail-logo){display:none;}`,
    // core's Quick actions button keeps its magnifier; its inner row is aligned by an inline style
    `${SEARCH}{padding-inline:0;}`,
    `${SEARCH} .mantine-Button-inner{justify-content:center!important;}`,
    `${SEARCH} .mantine-Button-label{font-size:0;}`,
    `${SEARCH} .mantine-Button-section{margin:0;}`,
    `${SEARCH} .mantine-Button-section[data-position="right"]{display:none;}`,
    // the server block: its name row becomes a tile with RailServer's initials, the status indicator sits on the
    // tile's corner without its label and uptime, and the power buttons stack below as icons
    `${SERVER}{display:grid;justify-items:center;row-gap:0.375rem;padding:0.375rem!important;}`,
    `${SERVER} > :first-child{grid-area:1/1;justify-content:center;width:2.25rem;height:2.25rem;border-radius:var(--mantine-radius-md);background-color:color-mix(in srgb,var(--mantine-color-blue-filled) 20%,transparent);}`,
    `${SERVER} > :first-child > *{display:none;}`,
    `${SERVER} > :first-child::before{content:var(--nebula-rail-initials);font-size:0.8125rem;font-weight:600;line-height:1;}`,
    `${SERVER} > :nth-child(2){grid-area:1/1;align-self:end;justify-content:flex-end;width:2.25rem;height:auto;transform:translate(0.25rem,0.25rem);}`,
    `${SERVER} > :nth-child(2):dir(rtl){transform:translate(-0.25rem,0.25rem);}`,
    `${SERVER} > :nth-child(2) > :not(:first-child){display:none;}`,
    `${SERVER} > :nth-child(2) > :first-child{box-sizing:content-box;padding:1px;border-radius:9999px;background-color:var(--mantine-color-body);}`,
    `${SERVER} > :nth-child(3){grid-area:2/1;flex-direction:column;justify-self:stretch;gap:0.25rem;margin:0;}`,
    `${SERVER} > :nth-child(3) > *,${SERVER} .mantine-Button-root{flex:none;width:100%;}`,
    `${SERVER} .mantine-Button-root{padding-inline:0;}`,
    `${SERVER} .mantine-Button-label{font-size:0;}`,
    `${SERVER} .mantine-Button-section{margin:0;}`,
    // the restart button's icon is its label, not a section
    `${SERVER} .mantine-Button-label > :is(svg,.svg-inline--fa){font-size:0.75rem;}`,
    // the footer keeps the account: its avatar at the menu icons' size over the menu button, turned to lie flat
    `${sidebar} #sidebar-content > .shrink-0:last-child > :not(#sidebar-account-card){display:none;}`,
    `${ACCOUNT}{flex-wrap:wrap;justify-content:center;row-gap:0.125rem;padding:0.375rem 0 0.125rem!important;}`,
    `${ACCOUNT} > :first-child{flex:0 0 100%;justify-content:center;}`,
    `${ACCOUNT} > :first-child > span{display:none;}`,
    `${ACCOUNT} .mantine-Avatar-root{--avatar-size:2.25rem!important;}`,
    `${ACCOUNT} > .mantine-ActionIcon-root{width:100%;height:1.25rem;min-height:0;}`,
    `${ACCOUNT} > .mantine-ActionIcon-root svg{transform:rotate(90deg);}`,
    // section toggles and labelled dividers become plain rules
    `${sidebar} .nebula-sb-toggle,${sidebar} .mantine-Divider-label{display:none;}`,
    `${sidebar} .nebula-sb-rule{display:block;}`,
    `${sidebar} .nebula-sb-items{display:block;margin:0;padding:0;border:0;}`,
    `${sidebar} .nebula-sb-items a::before{content:none;}`,
    `${sidebar} .mantine-Divider-root[data-with-label]{border-top:1px solid var(--mantine-color-default-border);}`,
  ];
}

/** The drawer's width per `mobileMenuWidth` (Mantine's `--drawer-size`, a share of the window at most). */
export const PHONE_MENU_WIDTH: Record<Exclude<MobileMenuWidth, 'default'>, string> = {
  wide: 'min(24rem,85%)',
  narrow: 'min(17rem,75%)',
};

/**
 * Core's phone menu: the Drawer its Sidebar opens below lg (also from the bottom bar's Menu), the only drawer holding a
 * `#sidebar-content`. Mantine unmounts it while closed. Its header and footer stay put while the links between them
 * scroll ('fixed'), so every px the logo and the paddings give back goes to the links.
 */
const PHONE_MENU = 'html:root .mantine-Drawer-content:has(#sidebar-content)';
const PHONE_SIDEBAR = `${PHONE_MENU} #sidebar-content`;
// core's header (logo, also inside the drawer's copy of a moved dock, Quick actions, the server block) and footer
const PHONE_HEADER = `${PHONE_SIDEBAR} > .shrink-0:first-child`;
const PHONE_FOOTER = `${PHONE_SIDEBAR} > .shrink-0:last-child:not(:first-child)`;

/**
 * `mobileLogoHeight` (else `logoHeight`), `mobileMenuWidth`, `mobileMenuDensity` and `mobileMenuHeader`; the defaults
 * emit nothing.
 */
function phoneMenuCss(t: NebulaTheme): string[] {
  const css: string[] = [];
  const logo = t.mobileLogoHeight || t.logoHeight;
  if (logo > 0) css.push(...logoCss(PHONE_HEADER, logo));
  // the top app bar (`mobileTopBar`, app.css) follows it as far as its 56px row allows
  if (logo > 0 && t.mobileTopBar) css.push(`html:root .nebula-app-bar{--nebula-app-bar-logo:min(${logo}px,2.5rem);}`);
  if (t.mobileMenuWidth !== 'default') css.push(`${PHONE_MENU}{--drawer-size:${PHONE_MENU_WIDTH[t.mobileMenuWidth]};}`);
  if (t.mobileMenuHeader === 'scroll') {
    css.push(
      // the whole menu scrolls instead of the links alone; the links' scroller (flex-1 overflow-y-auto min-h-0) grows
      // to its content, at least filling the room so a short menu keeps the footer at the bottom
      `${PHONE_SIDEBAR}{overflow-y:auto;overscroll-behavior:contain;}`,
      `${PHONE_SIDEBAR} > .overflow-y-auto{flex:1 0 auto;overflow:visible;}`,
      // the account and server switcher stay in reach, over the links scrolling under them (drawers are never translucent)
      `${PHONE_FOOTER}{position:sticky;bottom:0;z-index:1;background-color:var(--mantine-color-body);}`,
    );
  }
  if (t.mobileMenuDensity === 'compact') {
    css.push(
      // the drawer's padding (Mantine's ModalBase body)
      `${PHONE_MENU}{--mb-padding:0.625rem;}`,
      // links, Quick actions and the server block's buttons: 36px rows, over the touch layer's 44px (app.css)
      `${PHONE_SIDEBAR} .mantine-Button-root{--button-height-sm:2.25rem;}`,
      // the footer's server switcher and Mint's search bar
      `${PHONE_SIDEBAR} .mantine-Input-wrapper{--input-height-sm:2.25rem;}`,
      `${PHONE_SIDEBAR} .mantine-Divider-root{margin-block:0.25rem;}`,
      // the routers' spacers under Quick actions and at the top of the links, and the footer's gap
      `${PHONE_SIDEBAR} > * > .mt-2:empty{margin-top:0.375rem;}`,
      `${PHONE_FOOTER}{padding-top:0.375rem;}`,
      // the server block and the account card; core pads them with Mantine's `p`, an inline style
      `${PHONE_SIDEBAR} .mantine-Card-root{padding:0.5rem!important;}`,
    );
  }
  return css;
}

/**
 * `sidebarCollapse` (the 'default' and 'floating' layouts): folded, the card is the slim rail; open, it is core's 16rem
 * again (or `sidebarWidth`), a number so the width can move between the two. 'toggle' moves the content column with it.
 * 'hover' opens over the page: the margin gives back what the card grew by, so the column stays put, and the card rises
 * over the bars. A custom width moves min-width and max-width together, so the card is exactly as wide as both.
 */
function foldCss(mode: Exclude<SidebarCollapse, 'off'>, width: number | null, motion: Motion): string[] {
  const moves = [...(width ? ['min-width'] : []), 'max-width', 'margin-inline-end', 'box-shadow'];
  const css = [
    ...railCss(FOLDED),
    ...(width ? [`${FOLDED}{min-width:4rem;}`] : [`${UNFOLDED}{max-width:16rem;}`]),
    motion.moving(`${SIDEBAR}{transition:${moves.map((name) => `${name} ${motion.ms(200)}ms ease`).join(',')};}`),
  ];
  if (mode === 'hover') {
    const margin = width ? `calc(4rem - ${width}px)` : '-12rem';
    css.push(`${UNFOLDED}{z-index:40;margin-inline-end:${margin};box-shadow:var(--mantine-shadow-xl);}`);
  }
  return css;
}

/**
 * `sidebarWidth` on the full sidebar, or on a folding one while it is open. Core pins the card with a layered
 * `w-64!`, which nothing unlayered beats, but min-width and max-width still bound it.
 */
function widthCss(sidebar: string, width: number): string[] {
  const search = `${headerOf(sidebar)} .nebula-nav-search .mantine-Input-wrapper:has(kbd)`;
  return [
    `${sidebar}{min-width:${width}px;max-width:${width}px;}`,
    // core's link label is a flex row that clips a long name; as a block it ends in an ellipsis
    `${sidebar} :is(a > .mantine-Button-root,.nebula-arrange) .mantine-Button-label{display:block;line-height:calc(var(--button-height) - 2px);text-align:start;text-box:normal;text-overflow:ellipsis;}`,
    // the icon, however tall its menu style makes it, on the middle of the text
    `${sidebar} :is(a > .mantine-Button-root,.nebula-arrange) .mantine-Button-label > *{position:relative;top:-0.1em;vertical-align:middle;}`,
    // core's Quick actions button and the search bar: their text needs the room the shortcut takes
    ...(width < 240
      ? [
          `${headerOf(sidebar)} > .mantine-Button-root .mantine-Button-section[data-position="right"],${search} > .mantine-Input-section[data-position="right"]{display:none;}`,
          `${search} > .mantine-Input-input{padding-inline-end:0.5rem;text-overflow:ellipsis;}`,
        ]
      : []),
  ];
}

/**
 * `sidebarLayout`, `dockPosition`, `sidebarCollapse` and `sidebarWidth`; the defaults (flush sidebar at core's width,
 * dock in it) emit nothing.
 */
function layoutCss(t: NebulaTheme, motion: Motion): string[] {
  const css: string[] = [];
  // core's own inset card, which app.css flattens
  if (t.sidebarLayout === 'floating') {
    css.push(
      `${SIDEBAR}{margin:0.5rem 0;margin-inline-start:0.5rem;top:0.5rem;height:calc(100vh - 1rem);border-radius:var(--paper-radius);border-width:1px;}`,
    );
  }
  // the account moves to the slim bar SidebarShell draws across the content
  if (t.sidebarLayout === 'pill') {
    css.push(
      `${SIDEBAR}{margin:0.75rem 0;margin-inline-start:0.75rem;top:0.75rem;height:calc(100vh - 1.5rem);border-radius:1.75rem;border-width:1px;padding:1rem 0.75rem;}`,
      `${SIDEBAR} #sidebar-account-card{display:none;}`,
    );
  }
  if (t.sidebarLayout === 'slim') css.push(...railCss());
  const fold = foldMode(t);
  const width = customSidebarWidth(t);
  if (fold) css.push(...foldCss(fold, width, motion));
  if (width) css.push(...widthCss(fold ? UNFOLDED : SIDEBAR, width));
  // SidebarShell's top bar takes over; the card stays mounted for core but takes no room
  if (t.sidebarLayout === 'horizontal') {
    css.push(`${SIDEBAR}{max-width:0;max-height:0;margin:0;padding:0;border:0;visibility:hidden;}`);
  }
  // SidebarShell wraps the dock in the header as `.nebula-dock-origin` (the drawer keeps showing it)
  if (t.dockPosition !== 'sidebar' && t.sidebarLayout !== 'horizontal') {
    css.push(`${SIDEBAR} .nebula-dock-origin{display:none;}`);
  }
  return css;
}
