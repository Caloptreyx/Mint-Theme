// `sidebarCollapse` (lib/sidebarFold.ts and its rules in lib/css/nav.ts): which layouts fold, how the card shows, what
// the rail's pieces do, and that the stylesheet only changes for a layout that folds. `sidebarWidth`: which layouts take
// it and how it goes with folding.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { customSidebarWidth, foldMode, foldView, parseFolded, railState } from '../frontend/src/lib/sidebarFold.ts';
import { DEFAULT_THEME, SIDEBAR_LAYOUTS, SIDEBAR_WIDTH } from '../frontend/src/lib/theme.ts';

const theme = (patch: object) => normalizeTheme({ ...DEFAULT_THEME, ...patch });
const FOLDED = "html:root[data-nebula-fold='rail'] #sidebar-desktop";
const OPEN = "html:root[data-nebula-fold='open'] #sidebar-desktop";

describe('foldMode', () => {
  test('only the default and floating layouts fold', () => {
    for (const layout of SIDEBAR_LAYOUTS) {
      const mode = foldMode({ sidebarLayout: layout, sidebarCollapse: 'hover' });
      assert.equal(mode, layout === 'default' || layout === 'floating' ? 'hover' : null, layout);
    }
    assert.equal(foldMode({ sidebarLayout: 'default', sidebarCollapse: 'off' }), null);
  });
});

describe('foldView and railState', () => {
  test("'toggle' follows the stored fold and names the rail's icons only while folded", () => {
    assert.equal(foldView('toggle', true, false), 'rail');
    assert.equal(foldView('toggle', false, true), 'open');
    assert.deepEqual(railState('default', 'toggle', 'rail'), { railable: true, tips: true });
    assert.deepEqual(railState('default', 'toggle', 'open'), { railable: true, tips: false });
  });

  test("'hover' rests as the rail whatever is stored and opens instead of naming its icons", () => {
    assert.equal(foldView('hover', true, false), 'rail');
    assert.equal(foldView('hover', false, true), 'open');
    assert.deepEqual(railState('floating', 'hover', 'rail'), { railable: true, tips: false });
  });

  test('without folding only the slim layout is a rail', () => {
    assert.equal(foldView(null, true, true), null);
    assert.deepEqual(railState('slim', null, null), { railable: true, tips: true });
    assert.deepEqual(railState('default', null, null), { railable: false, tips: false });
  });

  test('only a stored 1 is folded', () => {
    assert.equal(parseFolded('1'), true);
    assert.equal(parseFolded(null), false);
    assert.equal(parseFolded('true'), false);
  });
});

describe('sidebarCollapse rules', () => {
  test('off, and layouts that do not fold, build the same stylesheet as before', () => {
    for (const layout of SIDEBAR_LAYOUTS) {
      const off = buildCss(theme({ sidebarLayout: layout }));
      assert.ok(!off.includes('data-nebula-fold'), layout);
      if (layout === 'default' || layout === 'floating') continue;
      assert.equal(buildCss(theme({ sidebarLayout: layout, sidebarCollapse: 'hover' })), off, layout);
    }
  });

  test("'toggle' draws the rail only while folded and keeps the content beside the card", () => {
    const css = buildCss(theme({ sidebarCollapse: 'toggle' }));
    assert.ok(css.includes(`${FOLDED}:has(~ :is(#dashboard-root,#server-root,#admin-root)){max-width:4rem;`));
    assert.ok(css.includes(`${OPEN}:has(~ :is(#dashboard-root,#server-root,#admin-root)){max-width:16rem;}`));
    assert.ok(!css.includes('margin-inline-end:-12rem'));
  });

  test("'hover' opens over the page: the card grows by what its margin gives back", () => {
    const css = buildCss(theme({ sidebarLayout: 'floating', sidebarCollapse: 'hover' }));
    assert.match(css, /data-nebula-fold='open'\][^{]*\{z-index:40;margin-inline-end:-12rem;/);
  });

  test('the width moves only with motion allowed', () => {
    assert.ok(buildCss(theme({ sidebarCollapse: 'hover' })).includes('transition:max-width 200ms'));
    assert.ok(!buildCss(theme({ sidebarCollapse: 'hover', reduceMotion: true })).includes('transition:max-width'));
  });
});

describe('sidebarWidth', () => {
  test('only layouts with a full sidebar take it, and the panel\'s own width is none', () => {
    for (const sidebarLayout of SIDEBAR_LAYOUTS) {
      const full = sidebarLayout !== 'slim' && sidebarLayout !== 'horizontal';
      assert.equal(customSidebarWidth({ sidebarLayout, sidebarWidth: 320 }), full ? 320 : null, sidebarLayout);
      assert.equal(customSidebarWidth({ sidebarLayout, sidebarWidth: SIDEBAR_WIDTH.default }), null, sidebarLayout);
      if (full) continue;
      const plain = buildCss(theme({ sidebarLayout }));
      assert.equal(buildCss(theme({ sidebarLayout, sidebarWidth: 320 })), plain, sidebarLayout);
    }
  });

  test('a theme saved before it, or with a broken value, keeps the panel\'s width; others stay in range', () => {
    const { sidebarWidth, ...older } = DEFAULT_THEME;
    assert.equal(buildCss(normalizeTheme(older)), buildCss(DEFAULT_THEME));
    assert.equal(theme({ sidebarWidth: 'wide' }).sidebarWidth, SIDEBAR_WIDTH.default);
    assert.equal(theme({ sidebarWidth: 4000 }).sidebarWidth, SIDEBAR_WIDTH.max);
    assert.equal(theme({ sidebarWidth: 10 }).sidebarWidth, SIDEBAR_WIDTH.min);
  });

  test("the card is held at the width from both sides, since core's own width cannot be overridden", () => {
    for (const sidebarLayout of ['default', 'floating', 'pill']) {
      const css = buildCss(theme({ sidebarLayout, sidebarWidth: 320 }));
      assert.match(css, /#sidebar-desktop[^{]*\{min-width:320px;max-width:320px;\}/, sidebarLayout);
    }
  });

  test('a folding sidebar takes it only while open: the rail stays, and both bounds move together', () => {
    const css = buildCss(theme({ sidebarCollapse: 'toggle', sidebarWidth: 320 }));
    const beside = ':has(~ :is(#dashboard-root,#server-root,#admin-root))';
    assert.ok(css.includes(`${OPEN}${beside}{min-width:320px;max-width:320px;}`));
    assert.ok(css.includes(`${FOLDED}${beside}{min-width:4rem;}`));
    assert.ok(!css.includes('max-width:16rem'));
    assert.match(css, /transition:min-width 200ms ease,max-width 200ms ease,/);
  });

  test("'hover' gives back exactly what the wider card grows by", () => {
    const css = buildCss(theme({ sidebarCollapse: 'hover', sidebarWidth: 320 }));
    assert.ok(css.includes('margin-inline-end:calc(4rem - 320px);'));
    assert.ok(!css.includes('-12rem'));
  });
});
