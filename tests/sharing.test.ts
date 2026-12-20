// The browser bar colour Mint paints over the panel's Metadata `theme-color`, and what the editor's Browser & sharing
// section reads back from the panel's index.html and web app manifest.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { lightBase } from '../frontend/src/lib/color.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import {
  browserBarColor,
  panelOwnThemeColor,
  readBrowserBarStatus,
  readLinkPreview,
  readManifest,
} from '../frontend/src/lib/sharing.ts';
import { DEFAULT_THEME, type NebulaTheme, USER_THEME_FIELDS } from '../frontend/src/lib/theme.ts';

const theme = (patch: Partial<NebulaTheme>) => normalizeTheme({ ...DEFAULT_THEME, ...patch });

describe('browserBarColor', () => {
  test('the default leaves the panel its own colour in every scheme and variant', () => {
    assert.equal(DEFAULT_THEME.browserBarColor, 'panel');
    for (const scheme of ['dark', 'light'] as const) {
      assert.equal(browserBarColor(DEFAULT_THEME, scheme, null), null);
      assert.equal(browserBarColor({ ...DEFAULT_THEME, allowPureBlack: true }, scheme, 'pure-black'), null);
    }
  });

  test("'background' is the page colour buildCss paints for the scheme showing", () => {
    const t = theme({ browserBarColor: 'background', background: '#102030', lightBackground: '#f0f4f8' });
    assert.equal(browserBarColor(t, 'dark', null), '#102030');
    assert.equal(browserBarColor(t, 'light', null), '#f0f4f8');
    const derived = theme({ browserBarColor: 'background' });
    assert.equal(browserBarColor(derived, 'light', 'standard'), lightBase(derived).background);
  });

  test("Pure Black only turns 'background' black while the theme allows the variant", () => {
    const off = theme({ browserBarColor: 'background', background: '#102030' });
    assert.equal(browserBarColor(off, 'dark', 'pure-black'), '#102030');
    const on = theme({ browserBarColor: 'background', background: '#102030', allowPureBlack: true });
    assert.equal(browserBarColor(on, 'dark', 'pure-black'), '#000000');
    assert.equal(browserBarColor(on, 'light', 'pure-black'), lightBase(on).background);
  });

  test("'accent' is the accent in both schemes", () => {
    const t = theme({ browserBarColor: 'accent', accent: '#ff8800' });
    assert.equal(browserBarColor(t, 'dark', null), '#ff8800');
    assert.equal(browserBarColor(t, 'light', null), '#ff8800');
  });

  test('normalizeTheme keeps the known modes, falls back for the rest, and the option is site wide', () => {
    assert.equal(theme({ browserBarColor: 'accent' }).browserBarColor, 'accent');
    for (const bad of ['', 'Accent', 'red', 1, null]) {
      assert.equal(normalizeTheme({ browserBarColor: bad }).browserBarColor, 'panel');
    }
    assert.equal(normalizeTheme({ browserBarColor: 'nope' }, theme({ browserBarColor: 'accent' })).browserBarColor, 'accent');
    // users' picks and share codes carry the look only: a user's preset never changes the site's browser bar
    assert.ok(!USER_THEME_FIELDS.includes('browserBarColor'));
  });
});

describe('browserBarSync', () => {
  test('is off by default, only `true` turns it on, and it is site wide', () => {
    assert.equal(DEFAULT_THEME.browserBarSync, false);
    assert.equal(theme({ browserBarSync: true }).browserBarSync, true);
    for (const bad of ['true', 1, null, {}]) {
      assert.equal(normalizeTheme({ browserBarSync: bad }).browserBarSync, false);
    }
    assert.ok(!USER_THEME_FIELDS.includes('browserBarSync'));
  });

  test('readBrowserBarStatus reads the remembered panel colours only while managed', () => {
    const status = readBrowserBarStatus({
      managed: true,
      panel: { theme_color: '#6c5ce7', pwa_background_color: '#222222' },
      held: ['theme_color'],
    });
    assert.deepEqual(status, {
      managed: true,
      panelThemeColor: '#6c5ce7',
      panelSplashColor: '#222222',
      held: true,
    });
    // panel 1.2.1: no PWA field; nothing held
    assert.deepEqual(readBrowserBarStatus({ managed: true, panel: { theme_color: '#6c5ce7' }, held: [] }), {
      managed: true,
      panelThemeColor: '#6c5ce7',
      panelSplashColor: '',
      held: false,
    });
    const off = { managed: false, panelThemeColor: '', panelSplashColor: '', held: false };
    const notManaged = [
      null,
      'x',
      [],
      { managed: 'true', panel: { theme_color: '#6c5ce7' } },
      { managed: false, held: ['theme_color'] },
    ];
    for (const bad of notManaged) {
      assert.deepEqual(readBrowserBarStatus(bad), off);
    }
    assert.equal(readBrowserBarStatus({ managed: true, panel: { theme_color: 'red' } }).panelThemeColor, '');
  });

  test("the panel's own Theme colour is the remembered one while Mint manages it", () => {
    const managed = readBrowserBarStatus({ managed: true, panel: { theme_color: '#6c5ce7' } });
    // the served page carries Mint's colour then
    assert.equal(panelOwnThemeColor(managed, '#2fbf8f', '#2fbf8f'), '#6c5ce7');
    assert.equal(panelOwnThemeColor(readBrowserBarStatus({ managed: false }), '#6c5ce7', '#000000'), '#6c5ce7');
    assert.equal(panelOwnThemeColor(null, '', '#6c5ce7'), '#6c5ce7', 'unread page: this page’s tag');
  });
});

/** A meta reader over plain tags, as the editor builds one over the parsed index.html. */
const reader = (tags: Record<string, string>) => (key: string) => tags[key] ?? null;

// the tags panel 1.2.1 to main render from the Metadata settings
const PANEL_TAGS = {
  description: 'Manage your game servers.',
  'theme-color': '#6c5ce7',
  robots: 'index, follow',
  'og:url': 'https://panel.example.com',
  'og:title': 'Example Panel',
  'og:description': 'Manage your game servers.',
  'og:image': 'https://panel.example.com/android-chrome-512x512.png',
  'og:site_name': 'Example Panel',
  'twitter:card': 'summary_large_image',
  'twitter:title': 'Example Panel',
  'twitter:description': 'Manage your game servers.',
  'twitter:image': 'https://panel.example.com/android-chrome-512x512.png',
};

describe('readLinkPreview', () => {
  test("reads the panel's rendered tags as they are", () => {
    assert.deepEqual(readLinkPreview(reader(PANEL_TAGS), 'Example Panel'), {
      siteName: 'Example Panel',
      title: 'Example Panel',
      description: 'Manage your game servers.',
      image: 'https://panel.example.com/android-chrome-512x512.png',
      card: 'summary_large_image',
      themeColor: '#6c5ce7',
      url: 'https://panel.example.com',
      indexable: true,
    });
  });

  test('missing Open Graph tags fall back to Twitter ones, then the page title and description', () => {
    const preview = readLinkPreview(
      reader({ description: 'Plain', 'twitter:image': '/banner.png', 'twitter:card': 'summary' }),
      ' Title ',
    );
    assert.equal(preview.title, 'Title');
    assert.equal(preview.siteName, 'Title');
    assert.equal(preview.description, 'Plain');
    assert.equal(preview.image, '/banner.png');
    assert.equal(preview.card, 'summary');
    assert.equal(preview.indexable, null);
  });

  test('robots noindex is not indexable; an unknown card is the large image one', () => {
    const preview = readLinkPreview(reader({ ...PANEL_TAGS, robots: 'noindex, nofollow', 'twitter:card': 'app' }), '');
    assert.equal(preview.indexable, false);
    assert.equal(preview.card, 'summary_large_image');
  });

  test('images that are not links and colours that are not #rrggbb are dropped', () => {
    for (const image of ['javascript:alert(1)', 'data:image/png;base64,AA', 'banner.png', '']) {
      assert.equal(readLinkPreview(reader({ 'og:image': image }), '').image, '');
    }
    assert.equal(readLinkPreview(reader({ 'og:image': '//cdn.example.com/a.png' }), '').image, '//cdn.example.com/a.png');
    for (const color of ['red', '#fff', 'url(x)', '#6c5ce7;}']) {
      assert.equal(readLinkPreview(reader({ 'theme-color': color }), '').themeColor, '');
    }
  });
});

describe('readManifest', () => {
  test("panel 1.2.10+'s manifest: names, display, colours and the largest plain icon", () => {
    assert.deepEqual(
      readManifest({
        name: 'Example Panel',
        short_name: 'Example',
        display: 'standalone',
        background_color: '#222222',
        theme_color: '#6c5ce7',
        icons: [
          { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-maskable.png', sizes: '1024x1024', purpose: 'maskable' },
          { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      }),
      {
        name: 'Example Panel',
        shortName: 'Example',
        display: 'standalone',
        backgroundColor: '#222222',
        themeColor: '#6c5ce7',
        icon: '/android-chrome-512x512.png',
      },
    );
  });

  test('short name falls back to the name; bad colours and icons are dropped; non objects are no manifest', () => {
    const app = readManifest({
      name: 'Panel',
      background_color: 'black',
      icons: [{ src: 'javascript:x', sizes: '512x512' }, null, 'x'],
    });
    assert.equal(app?.shortName, 'Panel');
    assert.equal(app?.backgroundColor, '');
    assert.equal(app?.icon, '');
    for (const json of [null, [], 'manifest', 3]) assert.equal(readManifest(json), null);
  });
});
