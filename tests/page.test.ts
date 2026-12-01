// tabStyle, contentWidth and the navigation switches (skipLink, schemeToggle, menuSupportLinks).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { CONTENT_MAX_WIDTH, pageCss } from '../frontend/src/lib/css/page.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { CONTENT_WIDTHS, DEFAULT_THEME, pickUserTheme, TAB_STYLES } from '../frontend/src/lib/theme.ts';

const SUB_NAV = '.mantine-Tabs-list:has(> a > .mantine-Tabs-tab)';
const theme = (patch: object) => normalizeTheme({ ...DEFAULT_THEME, ...patch });
/** Every selector of a rule list, `@media` wrappers stripped. */
const selectors = (css: string[]) =>
  css.flatMap((rule) =>
    rule
      .replace(/^@media[^{]*\{/, '')
      .split('{')[0]
      .split(','),
  );

describe('tabStyle', () => {
  test('the default emits no rule for core tab rows', () => {
    assert.ok(!buildCss(DEFAULT_THEME).includes('.mantine-Tabs-tab'));
    assert.deepEqual(pageCss(DEFAULT_THEME), []);
  });

  for (const style of TAB_STYLES.filter((s) => s !== 'default')) {
    test(`${style} only reaches core's sub navigation rows`, () => {
      const css = pageCss(theme({ tabStyle: style }));
      assert.ok(css.length > 0);
      for (const selector of selectors(css)) assert.ok(selector.includes(SUB_NAV), selector);
    });

    test(`${style} uses logical sides only (RTL)`, () => {
      const css = pageCss(theme({ tabStyle: style })).join('\n');
      assert.doesNotMatch(css, /(?:margin|padding|border)-(?:left|right)|[;{](?:left|right):/);
    });

    test(`${style} paints the current tab apart from the others`, () => {
      const css = pageCss(theme({ tabStyle: style }));
      assert.ok(css.some((rule) => rule.includes('.mantine-Tabs-tab[data-active]{')));
    });
  }

  test('each style is its own look', () => {
    const looks = TAB_STYLES.map((tabStyle) => pageCss(theme({ tabStyle })).join('\n'));
    assert.equal(new Set(looks).size, TAB_STYLES.length);
  });

  test('normalizeTheme keeps known styles and drops anything else', () => {
    for (const tabStyle of TAB_STYLES) assert.equal(normalizeTheme({ tabStyle }).tabStyle, tabStyle);
    for (const bad of ['Pills', 'tabs', '', 1, null, {}]) {
      assert.equal(normalizeTheme({ tabStyle: bad }).tabStyle, 'default', String(bad));
    }
  });

  test("is part of a user's pick, the width and the switches are not", () => {
    const picked = pickUserTheme(
      theme({ tabStyle: 'pills', contentWidth: 'narrow', skipLink: true, schemeToggle: true, menuSupportLinks: true }),
    );
    assert.equal(picked.tabStyle, 'pills');
    for (const key of ['contentWidth', 'skipLink', 'schemeToggle', 'menuSupportLinks'])
      assert.ok(!(key in picked), key);
  });
});

describe('contentWidth', () => {
  const capOf = (contentWidth: string) => pageCss(theme({ contentWidth })).find((rule) => rule.includes('max-width'));

  test("the default leaves core's full width column alone", () => {
    assert.equal(capOf('default'), undefined);
    assert.ok(!buildCss(DEFAULT_THEME).includes('.min-w-full'));
  });

  test('each cap centres core Container in the normal layout', () => {
    for (const width of CONTENT_WIDTHS.filter((w) => w !== 'default')) {
      const rule = capOf(width);
      assert.ok(rule, width);
      assert.ok(rule.includes(`max-width:${CONTENT_MAX_WIDTH[width]};`), rule);
      assert.ok(rule.includes('margin-inline:auto'), rule);
      // core's `min-w-full` would otherwise hold the Container at the column's width
      assert.ok(rule.includes('min-width:0'), rule);
      assert.ok(rule.includes('> .min-w-full{'), rule);
    }
  });

  test('narrow < medium < wide', () => {
    const rem = (value: string) => Number.parseFloat(value);
    assert.ok(rem(CONTENT_MAX_WIDTH.narrow) < rem(CONTENT_MAX_WIDTH.medium));
    assert.ok(rem(CONTENT_MAX_WIDTH.medium) < rem(CONTENT_MAX_WIDTH.wide));
  });

  test('normalizeTheme keeps known widths and drops anything else', () => {
    for (const contentWidth of CONTENT_WIDTHS) {
      assert.equal(normalizeTheme({ contentWidth }).contentWidth, contentWidth);
    }
    for (const bad of ['full', '1100px', 'Narrow', 0, null]) {
      assert.equal(normalizeTheme({ contentWidth: bad }).contentWidth, 'default', String(bad));
    }
  });

  test('with a tab style both are emitted, and repeated builds do not grow', () => {
    const t = theme({ tabStyle: 'underline', contentWidth: 'wide' });
    const first = pageCss(t);
    assert.deepEqual(pageCss(t), first);
    assert.ok(first.some((rule) => rule.includes('max-width')));
    assert.equal(pageCss(theme({ tabStyle: 'underline' })).length, first.length - 1);
  });
});

describe('navigation switches', () => {
  test('default off and only real booleans are kept', () => {
    for (const key of ['skipLink', 'schemeToggle', 'menuSupportLinks'] as const) {
      assert.equal(DEFAULT_THEME[key], false, key);
      assert.equal(normalizeTheme({ [key]: true })[key], true, key);
      for (const bad of ['true', 1, null, {}])
        assert.equal(normalizeTheme({ [key]: bad })[key], false, `${key} ${bad}`);
      assert.equal(normalizeTheme({ [key]: 'yes' }, { ...DEFAULT_THEME, [key]: true })[key], true, key);
    }
  });

  test('they add no CSS', () => {
    assert.equal(
      buildCss(theme({ skipLink: true, schemeToggle: true, menuSupportLinks: true })),
      buildCss(DEFAULT_THEME),
    );
  });
});
