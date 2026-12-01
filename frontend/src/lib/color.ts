// Colour maths shared by the stylesheet, the contrast checks and the editor's derived colours.
import type { NebulaTheme } from './theme.ts';

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** `weight` is how much of `a` ends up in the result. */
export function mix(a: string, b: string, weight: number): string {
  const x = toRgb(a);
  const y = toRgb(b);
  return toHex([0, 1, 2].map((i) => x[i] * weight + y[i] * (1 - weight)) as Rgb);
}

export const alpha = (hex: string, a: number) => `rgba(${toRgb(hex).join(', ')}, ${a})`;

export const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrastRatio = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** `c` pulled toward `ink` just far enough to read on `paper` (every one of them), so bright accents stay legible in light mode. */
export const readable = (c: string, ink: string, paper: string | string[], ratio = 4.5) => {
  const papers = typeof paper === 'string' ? [paper] : paper;
  return (
    [1, 0.84, 0.7, 0.56, 0.42, 0.28]
      .map((w) => mix(c, ink, w))
      .find((v) => papers.every((p) => contrastRatio(v, p) >= ratio)) ?? ink
  );
};

/** The ink of whichever of white or `dark` reads better on `fill`; the toast glyphs pick theirs this way. */
export const inkFor = (fill: string, dark: string) =>
  contrastRatio(fill, '#ffffff') >= contrastRatio(fill, dark) ? '#ffffff' : dark;

/**
 * Text on a fill while `textOnAccent` is empty: core's white where it reads at 4.5:1, otherwise whichever of
 * white and the theme's darkest base colour (black when neither is dark) reads better.
 */
export function textOn(fill: string, t: NebulaTheme): string {
  if (contrastRatio(fill, '#ffffff') >= 4.5) return '#ffffff';
  const darkest = luminance(t.surface) < luminance(t.background) ? t.surface : t.background;
  return inkFor(fill, luminance(darkest) < 0.05 ? darkest : '#000000');
}

/** Greys and near greys, where a link in the accent's shade is told apart from text by its underline only. */
export const isGreyscale = (hex: string) => {
  const rgb = toRgb(hex);
  return Math.max(...rgb) - Math.min(...rgb) < 24;
};

/** Mantine-style 10 shade scale with the picked colour at index 6. */
export function accentShades(accent: string): string[] {
  return [
    ...[0.1, 0.22, 0.4, 0.58, 0.76, 0.9].map((w) => mix(accent, '#ffffff', w)),
    accent,
    ...[0.84, 0.7, 0.56].map((w) => mix(accent, '#000000', w)),
  ];
}

/** Mantine's dark scale: 0 is text, 4 borders, 6 cards, 7 the page. */
export function surfaceShades(t: NebulaTheme): string[] {
  const { text, background, surface } = t;
  return [
    text,
    mix(text, background, 0.8),
    mix(text, background, 0.58),
    mix(text, background, 0.4),
    mix(text, background, 0.14),
    mix(text, background, 0.08),
    surface,
    background,
    mix(background, '#000000', 0.75),
    mix(background, '#000000', 0.55),
  ];
}

/** Light mode's base colours: the dark page becomes the ink, the surfaces near white with a hint of accent. */
export function lightBase(t: NebulaTheme) {
  const text = t.lightText || (luminance(t.background) < 0.05 ? t.background : mix(t.accent, '#000000', 0.15));
  return {
    background: t.lightBackground || mix(t.accent, mix(text, '#ffffff', 0.05), 0.06),
    surface: t.lightSurface || mix(t.accent, '#ffffff', 0.025),
    text,
  };
}

/** Mantine's defaults for the unset status colours (their 6 shade). */
export const STATUS_DEFAULTS = { success: '#40c057', warning: '#fab005', danger: '#fa5252' } as const;

/**
 * The non solid button styles: how much of the button's colour its fill is (over the card) and its label (the
 * rest is the scheme's ink, white or light mode's text). Shared by the stylesheet and the contrast checks.
 */
export const BUTTON_MIX = {
  tinted: { fill: 0.34, label: 0.45 },
  outline: { fill: 0, label: 0.55 },
  glass: { fill: 0.28, label: 0.7 },
} as const;

/**
 * The derived colours `colorCss` paints per scheme and `contrastIssues` checks, so the two cannot drift. Text and
 * lines that sit on both the card and the page are made readable on both; the dark only overrides
 * (`textFaint`, `line`) still win where set.
 */
export function paintedColors(t: NebulaTheme) {
  const dark = surfaceShades(t);
  const light = lightBase(t);
  // Mantine's light styles draw hovers, fills, borders and tooltips from `gray`, as dark mode does from `dark`
  const gray = [0.03, 0.06, 0.09, 0.13, 0.19, 0.33, 0.5, 0.7, 0.8, 0.88].map((w) => mix(light.text, light.surface, w));
  const darkPapers = [t.surface, t.background];
  const lightPapers = [light.surface, light.background];
  /** A status colour's light mode inks: its text on the card and page, its badge text on its own tint of them. */
  const lightStatus = (value: string, tint: number) => ({
    text: readable(value, light.text, lightPapers),
    tinted: readable(value, light.text, [mix(value, light.surface, tint), mix(value, light.background, tint)]),
  });
  return {
    dark: {
      // inputs are painted in the surface colour
      placeholder: t.textFaint || readable(dark[3], t.text, t.surface),
      // input boundaries (WCAG 1.4.11); card hairlines keep the soft dark-4
      inputBorder: t.line || readable(dark[4], t.text, darkPapers, 3),
      focus: readable(t.accent, t.text, darkPapers, 3),
    },
    light: {
      ...light,
      gray,
      dimmed: readable(mix(light.text, light.surface, 0.62), light.text, lightPapers),
      placeholder: readable(gray[5], light.text, light.surface),
      inputBorder: readable(gray[4], light.text, lightPapers, 3),
      link: readable(t.accent, light.text, lightPapers),
      focus: readable(t.accent, light.text, lightPapers, 3),
      // an off switch's track; its edge is the input border
      switchTrack: mix(light.text, light.surface, 0.22),
      lightStatus,
    },
    textOnAccent: t.textOnAccent || textOn(t.accent, t),
  };
}

/** The colour each optional field falls back to, so the editor can show what is really painted. */
export function derivedColors(t: NebulaTheme) {
  const blue = accentShades(t.accent);
  const dark = surfaceShades(t);
  const light = lightBase(t);

  return {
    surfaceRaised: mix(t.text, t.background, 0.05),
    surfaceOverlay: mix(t.text, t.background, 0.1),
    textMuted: dark[2],
    // the placeholder: dark-3 pulled toward the text until it reads on the surface
    textFaint: readable(dark[3], t.text, t.surface),
    // core's white where it reads, else the theme's dark ink (see textOn)
    textOnAccent: textOn(t.accent, t),
    line: dark[4],
    // app.css paints the page's dark scrollbar in dark-4, so the derived colour is the same as the hairline's
    scrollbar: dark[4],
    buttonColor: t.accent,
    buttonText: t.textOnAccent || textOn(t.buttonColor || t.accent, t),
    ...STATUS_DEFAULTS,
    offline: '#868e96',
    chartOne: blue[4],
    chartTwo: '#facc15',
    lightBackground: light.background,
    lightSurface: light.surface,
    lightText: light.text,
  };
}
