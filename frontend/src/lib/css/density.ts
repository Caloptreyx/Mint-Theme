// The whole panel's spacing (`density`); the phone menu has its own (mobileMenuDensity, css/nav.ts).
import type { NebulaTheme } from '../theme.ts';

/** The dashboard, server and admin routers' content columns (not core's windows or the setup wizard). */
const ROOTS = 'html:root :is(#dashboard-root,#server-root,#admin-root)';
/** The desktop side menu beside them, as css/nav.ts scopes it. */
const SIDEBAR = 'html:root #sidebar-desktop:has(~ :is(#dashboard-root,#server-root,#admin-root))';
/** The content columns, the side menu and SidebarShell's bar across the content. */
const PANEL = [ROOTS, SIDEBAR, 'html:root .nebula-bar'];
const each = (inner: string) => PANEL.map((scope) => `${scope} ${inner}`).join(',');

/** Mantine's spacing scale in compact: xs 8px, sm 10px, md 12px, lg 16px, xl 24px (Mantine's 10, 12, 16, 20, 32). */
export const COMPACT_SPACING = { xs: 0.5, sm: 0.625, md: 0.75, lg: 1, xl: 1.5 } as const;
/** Small buttons and inputs (Mantine's `sm`, 36px; the side menu's links are small buttons) in compact: 30px. */
export const COMPACT_CONTROL = '1.875rem';

const scaled = (rem: number | string) => `calc(${typeof rem === 'number' ? `${rem}rem` : rem} * var(--mantine-scale))`;

/**
 * Spacing: where the panel shows its desktop layout, on any pointer. Touch tablets in landscape get the tighter
 * paddings too, since they leave every hit area as it is; phones (a coarse pointer below 64rem) keep theirs.
 */
export const SPACING_MEDIA = '@media (pointer:fine),(min-width:64rem)';
/** Sizes of what is clicked: fine pointers only, so app.css's touch layer keeps its 44px targets on coarse ones. */
export const SIZE_MEDIA = '@media (pointer:fine)';

/**
 * `density: 'compact'`; 'default' emits nothing. Mantine's own scales carry most of it: the spacing variables
 * redefined on the content columns and the side menu reach every card's `--card-padding`, Group and Stack gaps, tabs
 * and the inline `p`/`px`/`py` props core passes (TitleCard's header, the side menu card, its server block and
 * account card), which resolve `var(--mantine-spacing-*)` where they are used. Text sizes stay. Overlays (modals,
 * menus, the phone menu, Mint's editor) are portaled to body, outside every scope, and keep their sizes.
 */
export function densityCss(t: NebulaTheme): string[] {
  if (t.density !== 'compact') return [];
  const spacing = Object.entries(COMPACT_SPACING)
    .map(([size, rem]) => `--mantine-spacing-${size}:${scaled(rem)};`)
    .join('');
  // core's content wrapper (Server, Admin and Account content containers: `px-4 lg:px-6 mb-4 lg:mt-6 mt-2`)
  const content = `${ROOTS} .px-4.lg\\:px-6.lg\\:mt-6`;
  const spacingRules = [
    `${ROOTS},${SIDEBAR}{${spacing}}`,
    // core's page edges, 24px from lg, take its 16px from below lg: the content containers and their notices, the
    // file editor's header, announcements and the copyright line (core's `mr`, physical in both directions)
    `${ROOTS} .px-4.lg\\:px-6{padding-inline:1rem;}`,
    `${ROOTS} .mx-4.lg\\:mx-6{margin-inline:1rem;}`,
    `${ROOTS} .mr-4.lg\\:mr-6{margin-right:1rem;}`,
    // core's lg is a container query on the page from 1.2.2 (1.2.1 keeps its 24px top margin)
    `@container page (width >= 64rem){${content}{margin-top:0.75rem;}}`,
    // TitleCard's body (`p-4`, a utility, when the page passes no wrapperClassName of its own)
    `${ROOTS} #title-card-header + div[class='p-4 h-full']{padding:0.75rem;}`,
    // the menu's rules (core's dividers, GroupedNav's in the slim rail)
    `${SIDEBAR} .mantine-Divider-root{margin-block:0.25rem;}`,
    `${SIDEBAR} .nebula-sb-rule{margin-block:0.375rem;}`,
  ];
  const sizeRules = [
    `${each('.mantine-Button-root')}{--button-height-sm:${scaled(COMPACT_CONTROL)};}`,
    `${each('.mantine-Input-wrapper')}{--input-height-sm:${scaled(COMPACT_CONTROL)};}`,
    `${each('.mantine-ActionIcon-root')}{--ai-size-input-sm:${scaled(COMPACT_CONTROL)};}`,
    // core's Table passes Mantine's 7px default (or its own) inline; the side padding follows --mantine-spacing-xs
    `${ROOTS} .mantine-Table-table{--table-vertical-spacing:${scaled(0.25)}!important;}`,
    // GroupedNav's section toggles (app.css, 34px)
    `${SIDEBAR} .nebula-sb-toggle{height:${COMPACT_CONTROL};}`,
  ];
  return [`${SPACING_MEDIA}{${spacingRules.join('')}}`, `${SIZE_MEDIA}{${sizeRules.join('')}}`];
}
