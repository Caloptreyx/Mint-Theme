// The phone menu options: mobileLogoHeight, mobileMenuWidth and mobileMenuDensity (lib/css/nav.ts).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { PHONE_MENU_WIDTH } from '../frontend/src/lib/css/nav.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import {
  DEFAULT_THEME,
  MOBILE_LOGO_HEIGHT,
  MOBILE_MENU_DENSITIES,
  MOBILE_MENU_WIDTHS,
  USER_THEME_FIELDS,
} from '../frontend/src/lib/theme.ts';

const DRAWER = '.mantine-Drawer-content:has(#sidebar-content)';
const theme = (patch: object) => normalizeTheme({ ...DEFAULT_THEME, ...patch });
/** The rules buildCss adds for `patch` over the default theme's stylesheet. */
const added = (patch: object) => {
  const base = new Set(buildCss(DEFAULT_THEME).split('\n'));
  return buildCss(theme(patch))
    .split('\n')
    .filter((rule) => !base.has(rule));
};
const FIELDS = ['mobileLogoHeight', 'mobileMenuWidth', 'mobileMenuDensity'] as const;

describe('phone menu', () => {
  test("the defaults are the panel's own and emit nothing", () => {
    assert.equal(DEFAULT_THEME.mobileLogoHeight, 0);
    assert.equal(DEFAULT_THEME.mobileMenuWidth, 'default');
    assert.equal(DEFAULT_THEME.mobileMenuDensity, 'default');
    assert.ok(!buildCss(DEFAULT_THEME).includes('.mantine-Drawer-content'));
    // a theme saved before these fields existed builds the same stylesheet
    const { mobileLogoHeight, mobileMenuWidth, mobileMenuDensity, ...older } = DEFAULT_THEME;
    assert.equal(buildCss(normalizeTheme(older)), buildCss(DEFAULT_THEME));
  });

  test('every rule stays inside the drawer that holds the side menu', () => {
    const rules = added({ mobileLogoHeight: 48, mobileMenuWidth: 'narrow', mobileMenuDensity: 'compact' });
    assert.ok(rules.length > 0);
    for (const rule of rules) {
      for (const selector of rule.split('{')[0].split(',')) assert.ok(selector.includes(DRAWER), selector);
    }
  });

  test('the logo height sizes the image, keeps its proportions and caps it at the menu width', () => {
    const css = added({ mobileLogoHeight: 48 }).join('\n');
    assert.match(css, /> img\{[^}]*height:48px;width:auto;max-width:100%;object-fit:contain;/);
    // core squares the icon beside the panel's name
    assert.match(css, /:has\(> h1\) > img\{width:48px;\}/);
    // the light/dark button keeps a row tall enough for it
    assert.match(css, /\.nebula-scheme-toggle\{height:max\(48px,2\.75rem\);\}/);
  });

  test('normalizeTheme rounds and clamps the logo height', () => {
    assert.equal(normalizeTheme({ mobileLogoHeight: 47.6 }).mobileLogoHeight, 48);
    assert.equal(normalizeTheme({ mobileLogoHeight: -5 }).mobileLogoHeight, MOBILE_LOGO_HEIGHT.min);
    assert.equal(normalizeTheme({ mobileLogoHeight: 9000 }).mobileLogoHeight, MOBILE_LOGO_HEIGHT.max);
    for (const bad of ['48', '48px', null, Number.NaN, Number.POSITIVE_INFINITY, {}]) {
      assert.equal(normalizeTheme({ mobileLogoHeight: bad }).mobileLogoHeight, 0, String(bad));
    }
    assert.equal(normalizeTheme({ mobileLogoHeight: 'x' }, theme({ mobileLogoHeight: 64 })).mobileLogoHeight, 64);
  });

  test('normalizeTheme keeps known widths and densities and drops anything else', () => {
    for (const mobileMenuWidth of MOBILE_MENU_WIDTHS) {
      assert.equal(normalizeTheme({ mobileMenuWidth }).mobileMenuWidth, mobileMenuWidth);
    }
    for (const mobileMenuDensity of MOBILE_MENU_DENSITIES) {
      assert.equal(normalizeTheme({ mobileMenuDensity }).mobileMenuDensity, mobileMenuDensity);
    }
    for (const bad of ['full', '20rem', 'Narrow', 1, null]) {
      assert.equal(normalizeTheme({ mobileMenuWidth: bad }).mobileMenuWidth, 'default', String(bad));
      assert.equal(normalizeTheme({ mobileMenuDensity: bad }).mobileMenuDensity, 'default', String(bad));
    }
  });

  test('each width sets the drawer size, narrow under wide', () => {
    for (const width of ['wide', 'narrow'] as const) {
      assert.deepEqual(added({ mobileMenuWidth: width }), [
        `html:root ${DRAWER}{--drawer-size:${PHONE_MENU_WIDTH[width]};}`,
      ]);
    }
    const rem = (value: string) => Number.parseFloat(value.slice('min('.length));
    assert.ok(rem(PHONE_MENU_WIDTH.narrow) < rem(PHONE_MENU_WIDTH.wide));
  });

  test('compact shortens the link rows below the touch layer and keeps them a usable target', () => {
    const css = added({ mobileMenuDensity: 'compact' }).join('\n');
    const row = css.match(/--button-height-sm:([\d.]+)rem/);
    assert.ok(row);
    assert.ok(Number(row[1]) < 2.75 && Number(row[1]) * 16 >= 32, row[1]);
  });

  test('the options are site wide, not part of a user pick', () => {
    for (const key of FIELDS) assert.ok(!USER_THEME_FIELDS.includes(key), key);
  });
});
