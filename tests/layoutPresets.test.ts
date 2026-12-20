// Layout presets (one click navigation, density and server pages in the editor) and users' own layout: a preset
// must replace every field another one set, and a user's choice may only move what the site allows, never the look
// or the server pages.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  CONSOLE_PRESET_PATCHES,
  LAYOUT_NAV_FIELDS,
  LAYOUT_PRESET_FIELDS,
  LAYOUT_PRESET_IDS,
  LAYOUT_PRESETS,
  matchingLayoutPreset,
  parseLayoutChoice,
  resolveLayoutChoice,
  sameLayoutChoice,
  storedLayoutChoice,
} from '../frontend/src/lib/layoutPresets.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { DEFAULT_THEME, type NebulaTheme } from '../frontend/src/lib/theme.ts';

const sorted = (keys: readonly string[]) => [...keys].sort();
const allowed = (navigation: boolean, density: boolean): NebulaTheme => ({
  ...DEFAULT_THEME,
  userLayout: { navigation, density },
});
const preset = (id: string) => LAYOUT_PRESETS.find((p) => p.id === id) as (typeof LAYOUT_PRESETS)[number];

describe('LAYOUT_PRESETS', () => {
  test('every preset sets exactly the same fields, under a unique id with its own name', () => {
    assert.deepEqual(
      LAYOUT_PRESETS.map((p) => p.id),
      [...LAYOUT_PRESET_IDS],
    );
    for (const p of LAYOUT_PRESETS) {
      assert.deepEqual(sorted(Object.keys(p.patch)), sorted(LAYOUT_PRESET_FIELDS), p.id);
      assert.equal(p.name, `editor.layoutPresets.names.${p.id}`);
    }
  });

  test("Classic sidebar is 2.5.1's default for every field it sets", () => {
    for (const key of LAYOUT_PRESET_FIELDS) assert.deepEqual(preset('classic').patch[key], DEFAULT_THEME[key], key);
    assert.equal(matchingLayoutPreset(DEFAULT_THEME)?.id, 'classic');
  });

  test('every preset survives normalizeTheme unchanged, so its tile shows selected once applied and saved', () => {
    for (const p of LAYOUT_PRESETS) {
      const applied = normalizeTheme({ ...DEFAULT_THEME, ...p.patch });
      for (const key of LAYOUT_PRESET_FIELDS) assert.deepEqual(applied[key], p.patch[key], `${p.id}.${key}`);
      assert.equal(matchingLayoutPreset(applied)?.id, p.id);
    }
  });

  test('the presets differ from each other, so at most one tile is selected', () => {
    const shapes = LAYOUT_PRESETS.map((p) => JSON.stringify(LAYOUT_PRESET_FIELDS.map((key) => p.patch[key])));
    assert.equal(new Set(shapes).size, shapes.length);
  });

  test('applying one preset over another leaves nothing of the first behind', () => {
    const start = { ...DEFAULT_THEME, accent: '#123456', sidebarLayout: 'pill', terminalHeight: 'fill' } as NebulaTheme;
    for (const first of LAYOUT_PRESETS) {
      for (const second of LAYOUT_PRESETS) {
        const over = normalizeTheme({ ...start, ...first.patch, ...second.patch });
        const direct = normalizeTheme({ ...start, ...second.patch });
        assert.deepEqual(over, direct, `${first.id} then ${second.id}`);
      }
    }
  });

  test('undo, which puts back the fields the preset set, restores the saved draft exactly', () => {
    const draft = {
      ...DEFAULT_THEME,
      sidebarLayout: 'floating',
      mobileNav: 'floatingBar',
      consoleLayout: CONSOLE_PRESET_PATCHES.sidebar.consoleLayout,
      radius: 3,
    } as NebulaTheme;
    for (const p of LAYOUT_PRESETS) {
      const applied = normalizeTheme({ ...draft, ...p.patch }, draft);
      const before = Object.fromEntries(Object.keys(p.patch).map((key) => [key, draft[key as keyof NebulaTheme]]));
      assert.deepEqual(normalizeTheme({ ...applied, ...before }, draft), normalizeTheme(draft), p.id);
    }
  });

  test('a draft off any preset field matches no tile', () => {
    assert.equal(matchingLayoutPreset({ ...DEFAULT_THEME, density: 'compact' }), undefined);
    assert.equal(
      matchingLayoutPreset({ ...DEFAULT_THEME, consoleLayout: CONSOLE_PRESET_PATCHES.focus.consoleLayout }),
      undefined,
    );
  });
});

describe('parseLayoutChoice and storedLayoutChoice', () => {
  test('keeps known preset ids and densities only', () => {
    assert.deepEqual(parseLayoutChoice({ navigation: 'topBar', density: 'compact' }), {
      navigation: 'topBar',
      density: 'compact',
    });
    assert.deepEqual(parseLayoutChoice({ navigation: 'gone', density: 'huge', sidebarLayout: 'slim' }), {});
    assert.deepEqual(parseLayoutChoice('topBar'), {});
    assert.deepEqual(parseLayoutChoice(null), {});
    assert.deepEqual(parseLayoutChoice(['topBar']), {});
  });

  test('an empty choice is stored as nothing, so the setting goes away', () => {
    assert.equal(storedLayoutChoice({}), null);
    assert.deepEqual(storedLayoutChoice({ density: 'compact' }), { density: 'compact' });
    const choice = { navigation: 'rail', density: 'default' } as const;
    assert.ok(sameLayoutChoice(parseLayoutChoice(storedLayoutChoice(choice)), choice));
    assert.ok(!sameLayoutChoice({ navigation: 'rail' }, { navigation: 'topBar' }));
  });
});

describe('resolveLayoutChoice', () => {
  test("by default (2.5.1's themes) the site allows nothing and a stored choice changes nothing", () => {
    assert.deepEqual(DEFAULT_THEME.userLayout, { navigation: false, density: false });
    assert.equal(resolveLayoutChoice(DEFAULT_THEME, { navigation: 'topBar', density: 'compact' }), DEFAULT_THEME);
  });

  test('a navigation choice lays only the navigation fields of that preset', () => {
    const site = allowed(true, false);
    for (const p of LAYOUT_PRESETS) {
      const shown = resolveLayoutChoice(site, { navigation: p.id });
      for (const key of Object.keys(site) as (keyof NebulaTheme)[]) {
        const expected = (LAYOUT_NAV_FIELDS as readonly string[]).includes(key)
          ? p.patch[key as keyof typeof p.patch]
          : site[key];
        assert.deepEqual(shown[key], expected, `${p.id}.${key}`);
      }
    }
  });

  test('a navigation choice never touches the look, the density or the server pages', () => {
    const site = {
      ...allowed(true, true),
      accent: '#aa3355',
      navHover: 'iconPill',
      serverHome: false,
      consoleLayout: CONSOLE_PRESET_PATCHES.dashboard.consoleLayout,
    } as NebulaTheme;
    const shown = resolveLayoutChoice(site, { navigation: 'compactAdmin' });
    assert.equal(shown.density, 'default');
    assert.equal(shown.accent, '#aa3355');
    assert.equal(shown.navHover, 'iconPill');
    assert.equal(shown.serverHome, false);
    assert.deepEqual(shown.consoleLayout, site.consoleLayout);
    assert.equal(shown.sidebarCollapse, 'toggle');
  });

  test('each part only where the site allows it', () => {
    const choice = { navigation: 'topBar', density: 'compact' };
    const densityOnly = resolveLayoutChoice(allowed(false, true), choice);
    assert.equal(densityOnly.density, 'compact');
    assert.equal(densityOnly.sidebarLayout, 'default');
    const navigationOnly = resolveLayoutChoice(allowed(true, false), choice);
    assert.equal(navigationOnly.density, 'default');
    assert.equal(navigationOnly.sidebarLayout, 'horizontal');
    assert.equal(navigationOnly.topBarStyle, 'tabs');
  });

  test('a stale or unknown choice is the site layout', () => {
    const site = allowed(true, true);
    assert.equal(resolveLayoutChoice(site, { navigation: 'removed-preset' }), site);
    assert.equal(resolveLayoutChoice(site, { density: 'roomy' }), site);
    assert.equal(resolveLayoutChoice(site, { sidebarLayout: 'slim', accent: '#ff0000' }), site);
    assert.equal(resolveLayoutChoice(site, 'compact'), site);
    assert.equal(resolveLayoutChoice(site, null), site);
  });

  test('the result is a normalized theme', () => {
    const shown = resolveLayoutChoice(allowed(true, true), { navigation: 'rail', density: 'compact' });
    assert.deepEqual(shown, normalizeTheme(shown));
  });
});
