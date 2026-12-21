// `sidebarCollapse`: when the desktop sidebar folds to the slim rail and how it shows meanwhile, and which layouts take
// `sidebarWidth`. No React or DOM here, so tests/navLayout.test.ts runs it; elements/sidebar/SidebarFold.tsx binds it to
// the stored fold and the pointer.
import { type NebulaTheme, SIDEBAR_WIDTH, type SidebarCollapse, type SidebarLayout } from './theme.ts';

/** Where a folded sidebar's choice is kept per browser ('1' while folded), like `nebula:sidebar-closed`. */
export const FOLDED_KEY = 'nebula:sidebar-folded';
/** How long the 'hover' card stays open after the pointer left it. */
export const FOLD_LEAVE_MS = 280;

/** The layouts whose sidebar folds; pill, slim and horizontal ignore `sidebarCollapse`. */
export const FOLDING_LAYOUTS: readonly SidebarLayout[] = ['default', 'floating'];

/** The layouts with a full sidebar, which `sidebarWidth` sizes; slim and horizontal ignore it. */
export const FULL_SIDEBAR_LAYOUTS: readonly SidebarLayout[] = ['default', 'floating', 'pill'];

/** The full sidebar's width in px, null where it stays core's (the default width, or a layout without a full one). */
export function customSidebarWidth(t: Pick<NebulaTheme, 'sidebarLayout' | 'sidebarWidth'>): number | null {
  return FULL_SIDEBAR_LAYOUTS.includes(t.sidebarLayout) && t.sidebarWidth !== SIDEBAR_WIDTH.default
    ? t.sidebarWidth
    : null;
}

/** 'toggle' or 'hover' while the theme folds the sidebar. */
export function foldMode(
  t: Pick<NebulaTheme, 'sidebarLayout' | 'sidebarCollapse'>,
): Exclude<SidebarCollapse, 'off'> | null {
  if (t.sidebarCollapse === 'off') return null;
  return FOLDING_LAYOUTS.includes(t.sidebarLayout) ? t.sidebarCollapse : null;
}

/** How a sidebar that folds shows now: 'rail', or 'open' at its full width. */
export type FoldView = 'rail' | 'open';

/** 'toggle' follows the stored fold, 'hover' rests as the rail and opens while `open` (pointer or keyboard inside). */
export function foldView(
  mode: Exclude<SidebarCollapse, 'off'> | null,
  folded: boolean,
  open: boolean,
): FoldView | null {
  if (mode === 'toggle') return folded ? 'rail' : 'open';
  if (mode === 'hover') return open ? 'open' : 'rail';
  return null;
}

/**
 * What the rail's pieces (RailTip, RailLogo, RailServer, GroupedNav's rules) do: `railable` while the desktop card can
 * show as the rail, so they render the same tree whether it is folded or not (folding never remounts core's links);
 * `tips` while it shows as the rail now and names its icons in tooltips. A 'hover' card opens under the pointer and on
 * keyboard focus, so it never needs them.
 */
export function railState(
  layout: NebulaTheme['sidebarLayout'],
  mode: Exclude<SidebarCollapse, 'off'> | null,
  view: FoldView | null,
): { railable: boolean; tips: boolean } {
  if (layout === 'slim') return { railable: true, tips: true };
  return { railable: mode !== null, tips: mode === 'toggle' && view === 'rail' };
}

/** The stored fold: only '1' is folded, anything else (nothing stored) is open. */
export const parseFolded = (stored: string | null) => stored === '1';
