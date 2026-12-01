// Core's page tab rows and the page content's width.
import type { ContentWidth, NebulaTheme, TabStyle } from '../theme.ts';

/**
 * Core's sub navigation (`elements/navigation/SubNavigation.tsx`: admin pages, server pages with sub pages, the
 * account page) is a Mantine `Tabs` whose list holds each tab inside a router link; nothing else in the panel puts a
 * tab in a link, so `> a > .mantine-Tabs-tab` keeps the styles to those rows.
 */
const LIST = '.mantine-Tabs-list:has(> a > .mantine-Tabs-tab)';
const TAB = `html:root ${LIST} > a > .mantine-Tabs-tab`;
const ACTIVE = `${TAB}[data-active]`;

/** Tabs that are not the current page: hovered (pointer devices only, as Mantine does). */
const hover = (rules: string) => `@media (hover:hover){${TAB}:not([data-active]):hover{${rules}}}`;

/** Each style over Mantine's default variant: its 2px line (the list's `::before`), tab borders and hover fill. */
const TAB_CSS: Record<Exclude<TabStyle, 'default'>, string[]> = {
  pills: [
    `html:root ${LIST}{gap:0.375rem;}`,
    `html:root ${LIST}::before{display:none;}`,
    `${TAB}{border-width:0;border-radius:999px;padding:0.5rem 0.875rem;color:var(--mantine-color-dimmed);}`,
    hover('background-color:var(--mantine-color-default-hover);color:var(--mantine-color-text);'),
    `${ACTIVE}{background-color:var(--mantine-color-blue-filled);color:var(--mantine-primary-color-contrast);}`,
  ],
  // the track and thumb of Mantine's SegmentedControl in each scheme
  segmented: [
    `html:root[data-mantine-color-scheme="dark"] ${LIST}{--nebula-seg-track:var(--mantine-color-dark-8);--nebula-seg-thumb:var(--mantine-color-dark-5);}`,
    `html:root[data-mantine-color-scheme="light"] ${LIST}{--nebula-seg-track:var(--mantine-color-gray-1);--nebula-seg-thumb:var(--mantine-color-white);}`,
    `html:root ${LIST}{width:fit-content;max-width:100%;gap:0.25rem;padding:0.25rem;border:1px solid var(--mantine-color-default-border);border-radius:var(--mantine-radius-md);background-color:var(--nebula-seg-track);}`,
    `html:root ${LIST}::before{display:none;}`,
    `${TAB}{border-width:0;border-radius:var(--mantine-radius-sm);padding:0.4375rem 0.875rem;color:var(--mantine-color-dimmed);}`,
    hover('background-color:transparent;color:var(--mantine-color-text);'),
    `${ACTIVE}{background-color:var(--nebula-seg-thumb);color:var(--mantine-color-text);box-shadow:var(--mantine-shadow-xs);}`,
  ],
  // a hairline under the row, no fills, the current tab's text and a thicker accent bar
  underline: [
    `html:root ${LIST}{column-gap:1.25rem;}`,
    `html:root ${LIST}::before{border-width:0 0 1px;border-color:var(--mantine-color-default-border);}`,
    `${TAB}{border-width:0 0 3px;border-radius:0;padding:0.625rem 0.125rem;background-color:transparent;color:var(--mantine-color-dimmed);}`,
    hover(
      'background-color:transparent;color:var(--mantine-color-text);border-color:var(--mantine-color-default-border);',
    ),
    `${ACTIVE}{color:var(--mantine-color-text);border-color:var(--mantine-color-blue-filled);}`,
  ],
};

/** The content column's cap per `contentWidth`; core's ('default') fills the column. */
export const CONTENT_MAX_WIDTH: Record<Exclude<ContentWidth, 'default'>, string> = {
  narrow: '70rem',
  medium: '85rem',
  wide: '100rem',
};

/**
 * `tabStyle` and `contentWidth`; the defaults emit nothing. Core's `Container` (`elements/layout/Container.tsx`) is the
 * content column's only child, `min-w-full` in the normal layout (not in core's windows), holding the page and the
 * copyright under it; capping it centres both. Its `min-w-full` is a layered utility, so the plain rule outranks it.
 */
export function pageCss(t: NebulaTheme): string[] {
  const css = t.tabStyle === 'default' ? [] : [...TAB_CSS[t.tabStyle]];
  if (t.contentWidth !== 'default') {
    css.push(
      `html:root :is(#dashboard-root,#server-root,#admin-root) > .min-w-full{min-width:0;max-width:${CONTENT_MAX_WIDTH[t.contentWidth]};margin-inline:auto;}`,
    );
  }
  return css;
}
