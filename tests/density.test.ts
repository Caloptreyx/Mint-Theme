// The whole panel's density (lib/css/density.ts).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { COMPACT_SPACING, SIZE_MEDIA, SPACING_MEDIA, densityCss } from '../frontend/src/lib/css/density.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { DEFAULT_THEME, DENSITIES } from '../frontend/src/lib/theme.ts';

const theme = (patch: object) => normalizeTheme({ ...DEFAULT_THEME, ...patch });
const compact = densityCss(theme({ density: 'compact' }));
/** The rules inside the compact block opened by `media`. */
const block = (media: string) => {
  const found = compact.find((rule) => rule.startsWith(`${media}{`));
  assert.ok(found, media);
  return found.slice(media.length + 1, -1);
};
// what a click or a tap lands on: Mantine's small buttons, inputs and input sized action icons, table rows, the
// menu's section toggles
const SIZES = /--button-height|--input-height|--ai-size|--table-vertical-spacing|height:/;
// Mantine's own spacing scale, px at scale 1
const MANTINE_SPACING = { xs: 10, sm: 12, md: 16, lg: 20, xl: 32 };

describe('density', () => {
  test("'default' emits nothing and an older theme without the field builds the same stylesheet", () => {
    assert.equal(DEFAULT_THEME.density, 'default');
    assert.deepEqual(densityCss(DEFAULT_THEME), []);
    assert.ok(!buildCss(DEFAULT_THEME).includes('--mantine-spacing-'));
    const { density, ...older } = DEFAULT_THEME;
    assert.equal(buildCss(normalizeTheme(older)), buildCss(DEFAULT_THEME));
  });

  test('compact goes through buildCss', () => {
    const css = buildCss(theme({ density: 'compact' }));
    for (const rule of compact) assert.ok(css.includes(rule), rule);
  });

  test('every rule sits in a media block; sizes only for fine pointers, so the touch layer keeps its 44px', () => {
    assert.equal(SIZE_MEDIA, '@media (pointer:fine)');
    assert.deepEqual(compact.map((rule) => rule.slice(0, rule.indexOf('{'))), [SPACING_MEDIA, SIZE_MEDIA]);
    const sizes = block(SIZE_MEDIA);
    const targets = ['--button-height-sm', '--input-height-sm', '--ai-size-input-sm', '--table-vertical-spacing'];
    for (const variable of targets) assert.ok(sizes.includes(`${variable}:`), variable);
    // the spacing block also applies to touch tablets at desktop widths: it may not shrink a target
    assert.doesNotMatch(block(SPACING_MEDIA), SIZES);
    // phones (coarse and narrow) match neither query
    assert.doesNotMatch(SPACING_MEDIA, /coarse/);
    assert.match(SPACING_MEDIA, /^@media \(pointer:fine\),\(min-width:64rem\)$/);
  });

  test('text keeps its size', () => {
    assert.doesNotMatch(compact.join('\n'), /font-size|--mantine-font-size|--button-fz|--input-fz/);
  });

  // never overlays, Mint's editor or the phone menu (all portaled to body)
  test('every selector stays on the content columns, the desktop side menu and the bar', () => {
    const roots = ':is\\(#dashboard-root,#server-root,#admin-root\\)';
    const scoped = new RegExp(`^html:root (?:${roots}|#sidebar-desktop:has\\(~ ${roots}\\)|\\.nebula-bar)(?: |$)`);
    const rules = compact.flatMap((media) =>
      media
        .slice(media.indexOf('{') + 1, -1)
        .replace(/@container [^{]+\{([^}]*\})\}/g, '$1')
        .split('}')
        .filter(Boolean),
    );
    assert.ok(rules.length > 0);
    for (const rule of rules) {
      for (const selector of rule.split('{')[0].split(/,(?![^(]*\))/)) assert.match(selector, scoped, selector);
    }
  });

  test("compact spacing is tighter than Mantine's at every size and keeps its order", () => {
    const scale = Object.entries(COMPACT_SPACING).map(([size, rem]) => {
      assert.ok(rem * 16 < MANTINE_SPACING[size as keyof typeof MANTINE_SPACING], size);
      const declaration = `--mantine-spacing-${size}:calc(${rem}rem * var(--mantine-scale));`;
      assert.ok(block(SPACING_MEDIA).includes(declaration), size);
      return rem;
    });
    assert.deepEqual(scale, scale.toSorted((a, b) => a - b));
  });

  test('normalizeTheme keeps a known density and drops anything else', () => {
    for (const density of DENSITIES) assert.equal(theme({ density }).density, density);
    for (const density of ['tight', 'Compact', 1, null, {}]) assert.equal(theme({ density }).density, 'default');
    // a bad value falls back to the fallback theme's
    const saved = theme({ density: 'compact' });
    assert.equal(normalizeTheme({ ...saved, density: 'tight' }, saved).density, 'compact');
    assert.equal(normalizeTheme({}, saved).density, 'compact');
  });
});
