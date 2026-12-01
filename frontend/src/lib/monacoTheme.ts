import type { ExtensionContext } from 'shared';
import type { NebulaTheme } from './theme.ts';
import { currentTheme, subscribeTheme } from './apply.ts';
import { lightBase, mix, surfaceShades } from './color.ts';

// the handler types of core's registry: @monaco-editor/react's up to panel 1.2.6, core's own loader's from 1.2.7
type Registry = ExtensionContext['extensionRegistry']['elements']['monacoEditor'];
type OnMount = Parameters<Registry['addOnMountHandler']>[0];
type DiffOnMount = Parameters<Registry['addDiffOnMountHandler']>[0];
type Monaco = Parameters<OnMount>[1];
type ThemeData = Parameters<Monaco['editor']['defineTheme']>[1];

/** Core's wrapper picks VS Code's themes by the colour scheme ('light' is 'vs' up to panel 1.2.6). */
const MINT_THEMES = new Map([
  ['vs-dark', 'mint-dark'],
  ['vs', 'mint-light'],
  ['light', 'mint-light'],
]);

/** Monaco takes `#rrggbbaa`; `share` is the alpha from 0 to 1. */
const withAlpha = (hex: string, share: number) =>
  `${hex}${Math.round(share * 255)
    .toString(16)
    .padStart(2, '0')}`;

/**
 * The editor in the painted theme's colours: the card's surface behind the text and gutter, a faint current line,
 * accent selections and cursor. `inherit` keeps VS Code's syntax colours and every colour not listed.
 */
export function monacoThemes(t: NebulaTheme): { dark: ThemeData; light: ThemeData } {
  const dark = surfaceShades(t);
  const light = lightBase(t);

  const colors = (surface: string, text: string, faint: string, highlight: number) => ({
    'editor.background': surface,
    'editor.foreground': text,
    'editorGutter.background': surface,
    'editorLineNumber.foreground': faint,
    'editorLineNumber.activeForeground': text,
    'editor.lineHighlightBackground': mix(text, surface, highlight),
    'editor.lineHighlightBorder': '#00000000',
    'editor.selectionBackground': withAlpha(t.accent, 0.3),
    'editor.inactiveSelectionBackground': withAlpha(t.accent, 0.15),
    'editorCursor.foreground': t.accent,
    'editorWidget.background': surface,
    'minimap.background': surface,
  });

  return {
    dark: {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: colors(dark[6], dark[0], t.textFaint || dark[3], 0.06),
    },
    light: {
      base: 'vs',
      inherit: true,
      rules: [],
      colors: colors(light.surface, light.text, mix(light.text, light.surface, 0.45), 0.05),
    },
  };
}

/** The Monaco namespaces already set up; Monaco's themes are global, one set per loaded Monaco. */
const prepared = new WeakSet<object>();

/**
 * Defines 'mint-dark' and 'mint-light' and switches every editor to the one for the scheme. Core sets 'vs-dark' or
 * 'vs' on mount and on each scheme change, so `setTheme` is wrapped to swap those two for Mint's; any other theme
 * (one an extension picks on purpose) passes through. The themes are redefined whenever the painted theme changes,
 * which Monaco applies at once to the theme in use. Nothing to undo: the editors go with the page.
 */
function prepare(monaco: Monaco) {
  if (prepared.has(monaco.editor)) return;
  prepared.add(monaco.editor);

  const define = () => {
    const themes = monacoThemes(currentTheme());
    monaco.editor.defineTheme('mint-dark', themes.dark);
    monaco.editor.defineTheme('mint-light', themes.light);
  };
  define();
  subscribeTheme(define);

  // Monaco's types declare `editor` a namespace, whose functions TypeScript keeps from being reassigned; at runtime it
  // is a plain object, and core calls `setTheme` on it
  const api: { setTheme: (name: string) => void } = monaco.editor;
  const setTheme = api.setTheme.bind(api);
  api.setTheme = (name) => setTheme(MINT_THEMES.get(name) ?? name);

  // core already set its theme before the mount handlers run
  const scheme = document.documentElement.getAttribute('data-mantine-color-scheme');
  monaco.editor.setTheme(scheme === 'light' ? 'vs' : 'vs-dark');
}

/** Onmount handler for every Monaco editor. */
export const mountMonacoTheme: OnMount = (_editor, monaco) => prepare(monaco);
/** The same for diff editors, which may be the only editor on a page. */
export const mountDiffMonacoTheme: DiffOnMount = (_editor, monaco) => prepare(monaco);
