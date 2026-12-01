// The console terminal's look; the other console options are classes on the console page.
import { alpha, lightBase, readable } from '../color.ts';
import { type NebulaTheme, TERMINAL_COLOR_COUNT, type TerminalCursor } from '../theme.ts';

// the shown cursor in each shape: its declarations, and what its blink turns off for half a second
const CURSOR_PAINT: Record<Exclude<TerminalCursor, 'none'>, { on: string[]; off: string }> = {
  block: {
    on: ['background-color:var(--mantine-color-text)', 'color:var(--mantine-color-body)'],
    off: 'background-color:transparent;color:inherit;',
  },
  bar: { on: ['box-shadow:2px 0 0 var(--mantine-color-text) inset'], off: 'box-shadow:none;' },
  underline: { on: ['border-bottom-color:var(--mantine-color-text)'], off: 'border-bottom-color:transparent;' },
};

/**
 * The console terminal's cursor once `terminalCursor` shows it (lib/terminal.ts marks core's terminals with
 * `nebula-terminal`). Core's xterm theme paints the cursor transparent and is reset on every scheme change, so its
 * colour is CSS: xterm 6 draws it as classes on a row span, its unblinking block with `!important`. Blinking needs
 * keyframes of our own (xterm's animate the transparent colour) and stops under reduced motion.
 */
export function terminalCursorCss(t: NebulaTheme): string[] {
  if (t.terminalCursor === 'none') return [];
  const CURSOR = `html:root .xterm.nebula-terminal .xterm-rows .xterm-cursor.xterm-cursor-${t.terminalCursor}`;
  const { on, off } = CURSOR_PAINT[t.terminalCursor];
  const css = [`${CURSOR}:not(.xterm-cursor-blink){${on.map((rule) => `${rule}!important;`).join('')}}`];
  if (t.terminalCursorBlink && !t.reduceMotion) {
    css.push(
      `@keyframes nebula-cursor-blink{50%{${off}}}`,
      `${CURSOR}.xterm-cursor-blink{${on.map((rule) => `${rule};`).join('')}animation:nebula-cursor-blink 1s step-end infinite;}`,
      `@media (prefers-reduced-motion:reduce){${CURSOR}.xterm-cursor-blink{animation:none;}}`,
      // core's animations switch (panel 1.3.0+) off counts as reduced motion
      `${CURSOR.replace('html:root', "html:root[data-animations='off']")}.xterm-cursor-blink{animation:none;}`,
    );
  }
  return css;
}

const TERMINAL = '.xterm.nebula-terminal';

/**
 * The ANSI palette once `terminalColors` has all 16. xterm 6's DOM renderer paints a cell in palette colour N with the
 * class `xterm-fg-N` or `xterm-bg-N` (after swapping them for inverse, and with N + 8 for bold text while
 * `drawBoldTextInBrightColors` is on, xterm's default), plus `xterm-dim` at half opacity, from rules it injects as
 * `.xterm-dom-renderer-owner-<n> .xterm-fg-N` (two classes, three with dim); these outrank them without
 * `!important`, so the shown cursor (`terminalCursorCss`) still wins. Core resets its xterm theme on every scheme
 * change, so both schemes are painted here: dark as given, light (a transparent terminal over the card) with the text
 * colours pulled readable on the light surface; backgrounds stay as given.
 */
export function terminalColorsCss(t: NebulaTheme): string[] {
  if (t.terminalColors.length !== TERMINAL_COLOR_COUNT) return [];
  const light = lightBase(t);
  const fg = (scheme: string, colors: string[]) =>
    colors
      .map(
        (c, i) =>
          `${scheme} ${TERMINAL} .xterm-fg-${i}{color:${c};}` +
          `${scheme} ${TERMINAL} .xterm-fg-${i}.xterm-dim{color:${alpha(c, 0.5)};}`,
      )
      .join('');
  return [
    t.terminalColors.map((c, i) => `html:root ${TERMINAL} .xterm-bg-${i}{background-color:${c};}`).join(''),
    fg('html:root[data-mantine-color-scheme="dark"]', t.terminalColors),
    fg(
      'html:root[data-mantine-color-scheme="light"]',
      t.terminalColors.map((c) => readable(c, light.text, light.surface)),
    ),
  ];
}

/**
 * 'crt' paints core's terminal card on the console page (its box carries `nebula-frame-crt`, pages/ServerConsole.tsx)
 * as an old monitor: a bezel round a screen curving away under a vignette, static scanlines and a faint accent glow,
 * plus a soft glow on the text in dark mode. The light scheme keeps a light screen, since core's terminal text is
 * dark there. The scanlines are an `::after` over the card with `pointer-events:none`, so the text stays selectable
 * and clickable; nothing moves, so reduced motion changes nothing. Its `background-image` sits over the card colour
 * blockCss sets, and the selectors outrank blockCss's border colour. The other frames are classes only.
 */
export function terminalFrameCss(t: NebulaTheme): string[] {
  if (t.terminalFrame !== 'crt') return [];
  const SCREEN = '.nebula-frame-crt>.mantine-Card-root';
  return [
    `html:root ${SCREEN}{border:0.5rem solid var(--nebula-crt-bezel);border-radius:1.5rem/1.25rem;overflow:hidden;` +
      'background-image:radial-gradient(ellipse at 50% 45%,var(--nebula-crt-center),var(--nebula-crt-edge));' +
      'box-shadow:inset 0 0 2.5rem var(--nebula-crt-vignette),0 0 0 1px var(--mantine-color-default-border),' +
      '0 0 1.75rem -0.5rem color-mix(in srgb,var(--mantine-color-blue-filled) 45%,transparent);}',
    `html:root ${SCREEN}::after{content:"";position:absolute;inset:0;z-index:5;border-radius:inherit;pointer-events:none;` +
      'background:repeating-linear-gradient(to bottom,var(--nebula-crt-line) 0 1px,transparent 1px 3px);}',
    `html:root[data-mantine-color-scheme="dark"] ${SCREEN}{--nebula-crt-bezel:color-mix(in srgb,var(--nebula-card) 45%,#000);` +
      '--nebula-crt-center:color-mix(in srgb,var(--nebula-card) 40%,#000);' +
      '--nebula-crt-edge:color-mix(in srgb,var(--nebula-card) 12%,#000);' +
      '--nebula-crt-vignette:rgb(0 0 0/0.6);--nebula-crt-line:rgb(0 0 0/0.22);}',
    `html:root[data-mantine-color-scheme="dark"] ${SCREEN} .xterm-rows{text-shadow:0 0 0.3em color-mix(in srgb,currentColor 55%,transparent);}`,
    `html:root[data-mantine-color-scheme="light"] ${SCREEN}{--nebula-crt-bezel:color-mix(in srgb,var(--nebula-card) 82%,#000);` +
      '--nebula-crt-center:var(--nebula-card);--nebula-crt-edge:color-mix(in srgb,var(--nebula-card) 90%,#000);' +
      '--nebula-crt-vignette:rgb(0 0 0/0.12);--nebula-crt-line:rgb(0 0 0/0.05);}',
  ];
}
