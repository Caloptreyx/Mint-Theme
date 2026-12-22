// The phone's top app bar (`mobileTopBar`): what it names the page (lib/appBarTitle.ts), its logo rule in
// lib/css/nav.ts and that it is off unless a theme turns it on.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { appBarTitle } from '../frontend/src/lib/appBarTitle.ts';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { DEFAULT_THEME } from '../frontend/src/lib/theme.ts';

const css = (patch: object) => buildCss(normalizeTheme({ ...DEFAULT_THEME, ...patch }));

describe('appBarTitle', () => {
  test("a server's page is named over its server, also where core's title band says less or nothing", () => {
    const files = { title: 'Files', subtitle: 'Survival', heading: true };
    assert.deepEqual(appBarTitle({ title: 'List' }, 'Files | Survival', 'Survival'), files);
    assert.deepEqual(appBarTitle(null, 'Console | Survival', 'Survival'), {
      title: 'Console',
      subtitle: 'Survival',
      heading: false,
    });
    // a page of an extension that titles nothing but the band
    assert.deepEqual(appBarTitle({ title: 'Players' }, 'Mint Hosting', 'Survival'), {
      title: 'Players',
      subtitle: 'Survival',
      heading: true,
    });
  });

  test('a server named like a page or with the separator in its name keeps both', () => {
    assert.equal(appBarTitle(null, 'Home | EU | Survival', 'EU | Survival')?.title, 'Home');
    assert.deepEqual(appBarTitle(null, 'Console | Console', 'Console'), {
      title: 'Console',
      subtitle: '',
      heading: false,
    });
  });

  test("while the page's name is not known yet the server's stands in, its second line kept free", () => {
    assert.deepEqual(appBarTitle(null, 'Mint Hosting', 'Survival'), { title: 'Survival', subtitle: '', heading: false });
  });

  test('a panel without the title band keeps its titles in the page: only the server is named', () => {
    assert.deepEqual(appBarTitle(undefined, 'Files | Survival', 'Survival'), {
      title: 'Survival',
      subtitle: undefined,
      heading: false,
    });
    assert.equal(appBarTitle(undefined, 'Servers | Mint Hosting', null), null);
  });

  test("other pages show the band's title, or the logo without one", () => {
    assert.deepEqual(appBarTitle({ title: 'API Keys', subtitle: '0 of 50' }, 'API Keys | Mint Hosting', null), {
      title: 'API Keys',
      subtitle: '0 of 50',
      heading: true,
    });
    assert.equal(appBarTitle(null, 'Servers | Mint Hosting', null), null);
  });
});

describe('mobileTopBar', () => {
  test('is off by default and a stored value that is not a boolean does not turn it on', () => {
    assert.equal(DEFAULT_THEME.mobileTopBar, false);
    for (const bad of ['true', 1, null, undefined]) assert.equal(normalizeTheme({ mobileTopBar: bad }).mobileTopBar, false);
  });

  test("the bar's logo follows the phone menu's height, capped to its row, and nothing without the bar", () => {
    assert.ok(css({ mobileTopBar: true, mobileLogoHeight: 48 }).includes('--nebula-app-bar-logo:min(48px,2.5rem)'));
    assert.ok(css({ mobileTopBar: true, logoHeight: 28 }).includes('--nebula-app-bar-logo:min(28px,2.5rem)'));
    assert.ok(!css({ mobileLogoHeight: 48 }).includes('nebula-app-bar'));
    assert.equal(css({ mobileTopBar: true }), css({}));
  });
});
