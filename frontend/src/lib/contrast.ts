import type { NebulaTheme } from './theme.ts';
import {
  accentShades,
  BUTTON_MIX,
  contrastRatio,
  derivedColors,
  mix,
  paintedColors,
  STATUS_DEFAULTS,
  surfaceShades,
  textOn,
} from './color.ts';

/** WCAG AA: 4.5:1 for text, 3:1 for icons and other UI graphics. */
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_UI_CONTRAST = 3;

export type ContrastField =
  | 'accent'
  | 'background'
  | 'surface'
  | 'surfaceRaised'
  | 'text'
  | 'textMuted'
  | 'textFaint'
  | 'textOnAccent'
  | 'line'
  | 'buttonColor'
  | 'buttonText'
  | 'success'
  | 'warning'
  | 'danger'
  | 'lightBackground'
  | 'lightSurface'
  | 'lightText';

export interface ContrastIssue {
  fg: ContrastField;
  bg: ContrastField;
  /**
   * Set when the colour painted is derived from `fg` rather than `fg` itself (the link shade, light mode's dimmed
   * text, placeholder and input border, the focus ring, a button style's label, a status colour's badge text), or
   * the pair is one of several uses of `fg` (text on accent's badges, checkboxes and switches).
   */
  role?: 'links' | 'dimmed' | 'accentFills' | 'placeholder' | 'inputBorder' | 'focus' | 'buttonLabel' | 'badges';
  ratio: number;
  min: number;
}

/** The pairs the panel really paints (derived fallbacks included) that fall below their WCAG minimum. */
export function contrastIssues(t: NebulaTheme): ContrastIssue[] {
  const blue = accentShades(t.accent);
  const dark = surfaceShades(t);
  const painted = paintedColors(t);
  const light = painted.light;
  const T = MIN_TEXT_CONTRAST;
  const UI = MIN_UI_CONTRAST;
  type Pair = [ContrastField, ContrastField, string | null, string, number, ContrastIssue['role']?];
  // a derived colour that fell back to its scheme's ink only fails where the ink itself does, which its own pair
  // reports, so it is left out (null) rather than repeated under every role
  const own = (c: string, ink: string) => (c === ink ? null : c);
  const dimmed = t.textMuted || dark[2];
  const pairs: Pair[] = [
    ['text', 'background', t.text, t.background, T],
    ['text', 'surface', t.text, t.surface, T],
    ['textMuted', 'surface', dimmed, t.surface, T],
    // raised chips, default buttons and filled inputs
    ['textMuted', 'surfaceRaised', dimmed, t.surfaceRaised || mix(t.text, t.background, 0.05), T],
    // placeholders, in inputs painted in the surface colour
    ['textFaint', 'surface', t.textFaint || own(painted.dark.placeholder, t.text), t.surface, T],
    // links and `c='blue'` text are the anchor shade, not the accent itself
    ['accent', 'surface', blue[4], t.surface, T, 'links'],
    // input boundaries (card hairlines stay soft); a set hairline colour paints them too
    ['line', 'surface', t.line || own(painted.dark.inputBorder, t.text), t.surface, UI, 'inputBorder'],
    ['line', 'background', t.line || own(painted.dark.inputBorder, t.text), t.background, UI, 'inputBorder'],
    ['accent', 'surface', own(painted.dark.focus, t.text), t.surface, UI, 'focus'],
    ['accent', 'background', own(painted.dark.focus, t.text), t.background, UI, 'focus'],
    ['lightText', 'lightBackground', light.text, light.background, T],
    ['lightText', 'lightSurface', light.text, light.surface, T],
    ['lightText', 'lightSurface', own(light.dimmed, light.text), light.surface, T, 'dimmed'],
    ['lightText', 'lightBackground', own(light.dimmed, light.text), light.background, T, 'dimmed'],
    ['lightText', 'lightSurface', own(light.placeholder, light.text), light.surface, T, 'placeholder'],
    ['lightText', 'lightSurface', own(light.inputBorder, light.text), light.surface, UI, 'inputBorder'],
    ['lightText', 'lightBackground', own(light.inputBorder, light.text), light.background, UI, 'inputBorder'],
    ['accent', 'lightSurface', own(light.link, light.text), light.surface, T, 'links'],
    ['accent', 'lightBackground', own(light.link, light.text), light.background, T, 'links'],
    ['accent', 'lightSurface', own(light.focus, light.text), light.surface, UI, 'focus'],
    ['accent', 'lightBackground', own(light.focus, light.text), light.background, UI, 'focus'],
    // text on accent (derived while empty) wherever no style changes it: badges with no colour or variant, the
    // solid menu styles' current link, checked checkboxes and switches, filled action icons. Badges are small
    // text, so 4.5:1
    ['textOnAccent', 'accent', painted.textOnAccent, t.accent, T, 'accentFills'],
  ];
  // status text: dark mode repaints it only when set (Mantine's own reads there), light mode always
  for (const field of ['success', 'warning', 'danger'] as const) {
    const value = t[field] || STATUS_DEFAULTS[field];
    if (t[field]) pairs.push([field, 'surface', accentShades(value)[4], t.surface, T]);
    const ink = light.lightStatus(value, 0.1);
    pairs.push(
      [field, 'lightSurface', own(ink.text, light.text), light.surface, T],
      [field, 'lightBackground', own(ink.text, light.text), light.background, T],
      [field, 'lightSurface', own(ink.tinted, light.text), mix(value, light.surface, 0.1), T, 'badges'],
    );
  }
  // `buttonText` sets the label's colour in every style; solid buttons put it on the button colour, the others on
  // a tint of it over the card (outline: the card itself). Unset, those styles mix the label from the fill and the
  // scheme's ink (`BUTTON_MIX`)
  const fill = t.buttonColor || t.accent;
  if (t.buttonStyle === 'filled') {
    pairs.push(['buttonText', 'buttonColor', t.buttonText || t.textOnAccent || textOn(fill, t), fill, T]);
  } else {
    const { fill: tint, label } = BUTTON_MIX[t.buttonStyle];
    const schemes: [ContrastField, string, string][] = [
      ['surface', t.surface, '#ffffff'],
      ['lightSurface', light.surface, light.text],
    ];
    for (const [bg, paper, ink] of schemes) {
      pairs.push(
        t.buttonText
          ? ['buttonText', bg, t.buttonText, mix(fill, paper, tint), T]
          : ['buttonColor', bg, mix(fill, ink, label), mix(fill, paper, tint), T, 'buttonLabel'],
      );
    }
  }
  return pairs
    .flatMap(([fg, bg, a, b, min, role]): ContrastIssue[] =>
      a ? [{ fg, bg, ...(role && { role }), ratio: contrastRatio(a, b), min }] : [],
    )
    .filter((issue) => issue.ratio < issue.min);
}

const sameIssue = (a: ContrastIssue, b: ContrastIssue) =>
  a.fg === b.fg && a.bg === b.bg && a.role === b.role && a.min === b.min;

/** Mixing steps toward black and toward white: 1% each, so a fix is never more than a step past the minimum. */
const FIX_STEPS = 100;

/**
 * The smallest change to `issue.fg` (the field, never its partner) that clears `issue`. Text on a fill
 * (`textOnAccent`, `buttonText`) first tries the theme's own background, surface and text, then black and white,
 * and takes the first that clears the issue without leaving more issues than before: the palette's own ink reads
 * better there than a grey a step past the minimum. Otherwise its colour (the derived fallback while empty) is
 * mixed toward black and toward white in 1% steps, each direction stopping at the first colour where
 * `contrastIssues` no longer has the issue. Of the two, fewer issues overall wins, then the shorter move. Null when
 * nothing clears it.
 */
export function fixContrast(t: NebulaTheme, issue: ContrastIssue): Partial<NebulaTheme> | null {
  const field = issue.fg;
  const start = t[field] || (derivedColors(t) as Record<string, string>)[field];
  if (field === 'textOnAccent' || field === 'buttonText') {
    const before = contrastIssues(t).length;
    for (const color of [t.background, t.surface, t.text, '#000000', '#ffffff']) {
      if (color === start) continue;
      const issues = contrastIssues({ ...t, [field]: color });
      if (!issues.some((other) => sameIssue(other, issue)) && issues.length < before) return { [field]: color };
    }
  }
  let best: { color: string; issues: number; step: number } | null = null;
  for (const target of ['#000000', '#ffffff']) {
    for (let step = 1; step <= FIX_STEPS; step++) {
      const color = mix(target, start, step / FIX_STEPS);
      const issues = contrastIssues({ ...t, [field]: color });
      if (issues.some((other) => sameIssue(other, issue))) continue;
      if (!best || issues.length < best.issues || (issues.length === best.issues && step < best.step)) {
        best = { color, issues: issues.length, step };
      }
      break;
    }
  }
  return best && { [field]: best.color };
}

/**
 * Fixes the issues one at a time with `fixContrast`, recomputing them after each change (a new accent can break
 * text on accent, for one). The stricter minimum goes first, so a colour moves once for 4.5:1 rather than once
 * for 3:1 and again. `patch` holds every field changed, `unfixed` what is still failing afterwards.
 */
export function fixAllContrast(t: NebulaTheme): { patch: Partial<NebulaTheme>; unfixed: ContrastIssue[] } {
  let theme = t;
  let patch: Partial<NebulaTheme> = {};
  const skipped: ContrastIssue[] = [];
  // every pass either fixes one issue or skips one for good; the cap stops fixes that keep undoing each other
  for (let pass = 0; pass < 32; pass++) {
    const issue = contrastIssues(theme)
      .filter((i) => !skipped.some((s) => sameIssue(s, i)))
      .sort((a, b) => b.min - a.min)[0];
    if (!issue) break;
    const fix = fixContrast(theme, issue);
    if (!fix) {
      skipped.push(issue);
      continue;
    }
    theme = { ...theme, ...fix };
    patch = { ...patch, ...fix };
  }
  return { patch, unfixed: contrastIssues(theme) };
}
