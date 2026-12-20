// /mint/boot.css, the first frame before Mint's script runs (backend/src/boot.rs). backend/src/boot-cases.json holds
// stored theme strings and the stylesheet the route must answer for each; boot.rs's cargo test produces exactly that,
// and this one checks every value in it against what buildCss() paints for the same theme once the script runs, so
// the switch from the boot stylesheet to the theme's own changes nothing on screen. After an intended change (to
// buildCss's page colours, lightBase(), DEFAULT_THEME's look, or a new case with `css: ""`), rewrite the expected output
// with `UPDATE_BOOT_CASES=1 node --test tests/boot.test.ts`, then change boot.rs until its cargo test agrees.
// A case's `scheduled` is the active scheduled theme's stored JSON: the boot stylesheet paints it laid over the stored
// theme as the script will (withUserTheme()).
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import {
  BOOT_SCHEDULED_PROPERTY,
  BOOT_THEME_PROPERTY,
  readBootScheduled,
  readBootTheme,
} from '../frontend/src/lib/boot.ts';
import { buildCss } from '../frontend/src/lib/css/index.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { scheduledSite } from '../frontend/src/lib/schedule.ts';
import { DEFAULT_THEME, pickUserTheme, USER_THEME_FIELDS } from '../frontend/src/lib/theme.ts';

interface Case {
  name: string;
  stored: string;
  scheduled?: string;
  css: string;
}

const CASES_URL = new URL('../backend/src/boot-cases.json', import.meta.url);
const CASES = JSON.parse(readFileSync(CASES_URL, 'utf8')) as Case[];
const APP_CSS = readFileSync(new URL('../frontend/src/app.css', import.meta.url), 'utf8');
const BOOT_RS = readFileSync(new URL('../backend/src/boot.rs', import.meta.url), 'utf8');
/** Every theme field boot.css reads. */
const BOOT_FIELDS = [
  'accent',
  'background',
  'lightBackground',
  'lightText',
  'backgroundImage',
  'backgroundDim',
  'allowPureBlack',
];

const SCOPE = ':not([data-nebula-layout])';
const DARK = 'html:root[data-mantine-color-scheme="dark"]';
const LIGHT = 'html:root[data-mantine-color-scheme="light"]';
const PURE_BLACK = `${DARK}[data-theme-variant="pure-black"]`;

/** The value `property` ends up with across every rule of exactly `selector` in `css` (the last one wins). */
function declared(css: string, selector: string, property: string): string | undefined {
  let value: string | undefined;
  const exact = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const [, body] of css.matchAll(new RegExp(`(?:^|[\\n}])${exact}\\{([^}]*)\\}`, 'g'))) {
    for (const declaration of body.split(';')) {
      const colon = declaration.indexOf(':');
      if (declaration.slice(0, colon) === property) value = declaration.slice(colon + 1);
    }
  }
  return value;
}

/** What the server keeps: an object, else the default look (routes::parse). */
function storedObject(stored: string): object | null {
  try {
    const parsed: unknown = JSON.parse(stored);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * The boot stylesheet for `stored` (and `scheduled` over it), every value taken from buildCss()'s output for the
 * theme the script paints.
 */
function expectedBootCss(stored: string, scheduled?: string): string {
  const object = storedObject(stored);
  const look = scheduled === undefined ? null : pickUserTheme(storedObject(scheduled));
  const css = buildCss(scheduledSite(normalizeTheme(object), look));
  const body = (selector: string) => declared(css, selector, '--mantine-color-body');
  const dark = body(DARK);
  const accent = declared(css, DARK, '--mantine-color-blue-filled');
  assert.equal(declared(css, LIGHT, '--mantine-color-blue-filled'), accent, 'one spinner colour for both schemes');
  const image = declared(css, 'html:root', 'background-image');
  const carried = object ? Buffer.from(stored, 'utf8').toString('base64') : '';
  const schedule =
    scheduled === undefined ? '' : `${BOOT_SCHEDULED_PROPERTY}:"${Buffer.from(scheduled, 'utf8').toString('base64')}";`;
  return [
    `html:root${SCOPE}{${BOOT_THEME_PROPERTY}:"${carried}";${schedule}--mantine-color-body:${dark};--mantine-color-blue-filled:${accent};${
      image ? `background-image:${image};` : ''
    }}`,
    `${LIGHT}${SCOPE}{--mantine-color-body:${body(LIGHT)};}`,
    // without Pure Black buildCss emits no such rule and the dark page stays the theme's
    `${PURE_BLACK}${SCOPE}{--mantine-color-body:${body(PURE_BLACK) ?? dark};}`,
    '',
  ].join('\n');
}

if (process.env.UPDATE_BOOT_CASES) {
  for (const c of CASES) c.css = expectedBootCss(c.stored, c.scheduled);
  writeFileSync(CASES_URL, `${JSON.stringify(CASES, null, 2)}\n`);
}

describe('boot.css cases (backend/src/boot-cases.json)', () => {
  test('cover nothing stored, unreadable, light and Pure Black variants, images and refused values', () => {
    assert.ok(CASES.length >= 10);
    assert.equal(new Set(CASES.map((c) => c.name)).size, CASES.length, 'case names are unique');
    assert.ok(CASES.some((c) => c.stored === ''));
    assert.ok(CASES.some((c) => c.css.includes('--mantine-color-body:#000000')));
    assert.ok(CASES.some((c) => c.css.includes('background-image:')));
    assert.ok(CASES.some((c) => c.scheduled !== undefined));
  });

  for (const c of CASES) {
    test(c.name, () => {
      assert.equal(c.css, expectedBootCss(c.stored, c.scheduled));
    });
  }

  test("a schedule replaces exactly the look fields boot.css reads (boot.rs's LOOK_FIELDS)", () => {
    const listed = /const LOOK_FIELDS: \[&str; \d+\] = \[([^\]]*)\]/.exec(BOOT_RS)?.[1];
    assert.ok(listed);
    assert.deepEqual(
      [...listed.matchAll(/"(\w+)"/g)].map((m) => m[1]),
      BOOT_FIELDS.filter((field) => (USER_THEME_FIELDS as readonly string[]).includes(field)),
    );
  });
});

describe('readBootScheduled', () => {
  test('reads back the look each scheduled case carries; nothing when none is', () => {
    for (const c of CASES) {
      const value = /--nebula-boot-scheduled:("[^"]*")/.exec(c.css)?.[1];
      if (c.scheduled === undefined) {
        assert.equal(value, undefined, c.name);
        continue;
      }
      assert.ok(value, c.name);
      assert.deepEqual(readBootScheduled(value), pickUserTheme(JSON.parse(c.scheduled)), c.name);
    }
    // the property is not set while no schedule is active
    assert.equal(readBootScheduled(''), null);
  });

  test('only an object, and only its look fields', () => {
    const encoded = (v: unknown) => `"${Buffer.from(JSON.stringify(v)).toString('base64')}"`;
    assert.equal(readBootScheduled(encoded([1])), null);
    assert.equal(readBootScheduled(encoded(null)), null);
    assert.equal(readBootScheduled('"not base64!"'), null);
    assert.deepEqual(readBootScheduled(encoded({ accent: '#123456', homeBanner: '/x.png' })), { accent: '#123456' });
  });
});

describe('readBootTheme', () => {
  test('reads back the theme each case carries, normalized', () => {
    for (const c of CASES) {
      const value = /--nebula-boot-theme:("[^"]*")/.exec(c.css)?.[1];
      assert.ok(value, c.name);
      assert.deepEqual(readBootTheme(value), normalizeTheme(storedObject(c.stored)), c.name);
    }
  });

  test('an empty string is the default look; single quotes and spacing as a browser may serialize them', () => {
    assert.deepEqual(readBootTheme('""'), DEFAULT_THEME);
    const encoded = Buffer.from(JSON.stringify({ accent: '#123456' })).toString('base64');
    assert.equal(readBootTheme(` '${encoded}' `)?.accent, '#123456');
  });

  test('null when the stylesheet did not load or the value is not one it writes', () => {
    for (const value of ['', 'none', '"abc', `"a"b"`, '"not base64!"', `"${btoa('{broken')}"`, '"Zg"x']) {
      assert.equal(readBootTheme(value), null, value);
    }
  });

  test('the theme passes normalizeTheme like the theme route', () => {
    const hostile = Buffer.from(JSON.stringify({ accent: 'red;}', backgroundImage: '//evil.example/x.png' })).toString(
      'base64',
    );
    const theme = readBootTheme(`"${hostile}"`);
    assert.equal(theme?.accent, DEFAULT_THEME.accent);
    assert.equal(theme?.backgroundImage, '');
  });
});

describe('app.css', () => {
  test('imports the boot stylesheet first, with a query vite leaves alone', () => {
    const first = APP_CSS.replace(/\/\*[\s\S]*?\*\//g, '')
      .trim()
      .split('\n')[0];
    assert.equal(first, "@import url('/mint/boot.css?first-frame');");
  });

  test('its first-frame fallbacks are the default look the boot stylesheet paints for nothing stored', () => {
    const empty = CASES.find((c) => c.stored === '');
    assert.ok(empty);
    const body = /--mantine-color-body:(#[0-9a-f]{6})/.exec(empty.css)?.[1];
    const accent = /--mantine-color-blue-filled:(#[0-9a-f]{6})/.exec(empty.css)?.[1];
    assert.ok(APP_CSS.includes(`background-color: var(--mantine-color-body, ${body});`));
    assert.ok(APP_CSS.includes(`--loader-color: var(--mantine-color-blue-filled, ${accent});`));
  });
});
