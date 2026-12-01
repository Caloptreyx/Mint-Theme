// The theme editor's search: which settings a query finds, in which order, and the hint shown when only a
// description or an option matched.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { changedSections, expandTerms, searchSettings, SETTINGS } from '../frontend/src/lib/editorSearch.ts';
import { DEFAULT_THEME, type NebulaTheme, USER_THEME_FIELDS } from '../frontend/src/lib/theme.ts';

const docs = [
  { label: 'Toast style', section: 'Interface', also: ['The messages that pop up after saving', 'Default', 'Glassy'] },
  { label: 'Glassy effect', section: 'Style', also: ['Blocks', 'For a glassy look set block opacity'] },
  { label: 'Card corners', section: 'Style', also: ['Blocks'] },
  { label: 'Block opacity', section: 'Style', also: ['Blocks'] },
  { label: 'Logo URL', section: 'Login page', also: ["Replaces the panel's logo"] },
  { label: 'Hintergrundbild', section: 'Hintergrund', also: ['Bildschirmfüllend'] },
];
const labels = (query: string) => searchSettings(docs, query).map((hit) => hit.doc.label);

describe('searchSettings', () => {
  test('an empty or blank query finds nothing', () => {
    assert.deepEqual(searchSettings(docs, ''), []);
    assert.deepEqual(searchSettings(docs, '   '), []);
  });

  test('every word has to match, each anywhere in the setting', () => {
    assert.deepEqual(labels('glassy pop'), ['Toast style']);
    assert.deepEqual(labels('login logo'), ['Logo URL']);
    assert.deepEqual(labels('glassy nothing'), []);
  });

  test('case and accents are ignored', () => {
    assert.deepEqual(labels('CARD Córners'), ['Card corners']);
    assert.deepEqual(labels('fullend'), ['Hintergrundbild']);
  });

  test('a label starting with the query comes first, then labels, sections, other text', () => {
    assert.deepEqual(labels('glassy'), ['Glassy effect', 'Toast style']);
    assert.deepEqual(labels('style'), ['Toast style', 'Glassy effect', 'Card corners', 'Block opacity']);
    assert.deepEqual(labels('block'), ['Block opacity', 'Glassy effect', 'Card corners']);
  });

  test('the hint is the other text that matched, only when label and section do not cover the query', () => {
    const [effect, toast] = searchSettings(docs, 'glassy');
    assert.equal(effect.hint, null);
    assert.equal(toast.hint, 'Glassy');
    assert.equal(searchSettings(docs, 'login logo')[0].hint, null);
    assert.equal(searchSettings(docs, 'pop')[0].hint, 'The messages that pop up after saving');
  });
});

describe('expandTerms', () => {
  const keys = ['editor.boxes.styles.line', 'editor.boxes.styles.fill', 'editor.boxes.stylesTitle', 'editor.font'];

  test('a prefix ending in a dot stands for every key under it, a key for itself', () => {
    assert.deepEqual(expandTerms(['editor.boxes.styles.', 'editor.font'], keys), [
      'editor.boxes.styles.line',
      'editor.boxes.styles.fill',
      'editor.font',
    ]);
  });

  test('servers section indexes the unified servers list layout picker with all styles', () => {
    const serverSettings = SETTINGS.filter((setting) => setting.section === 'servers');
    assert.deepEqual(
      serverSettings.map((setting) => setting.label),
      ['editor.serverCards.cardStyle'],
    );
    assert.deepEqual(serverSettings[0].also, ['editor.serverCards.cardStyleDescription', 'editor.serverCards.styles.']);
  });

  test('interface section indexes allowPureBlack so pure black, oled, variant and dark queries find it', () => {
    const setting = SETTINGS.find(
      (entry) => entry.section === 'interface' && entry.label === 'editor.interface.allowPureBlack',
    );
    assert.deepEqual(setting, {
      section: 'interface',
      label: 'editor.interface.allowPureBlack',
      also: ['editor.interface.allowPureBlackDescription'],
      fields: ['allowPureBlack'],
    });
    const pureBlackDoc = [
      {
        label: 'Allow Pure Black',
        section: 'Behaviour',
        also: [
          "Let users pick Calagopus Panel's Pure Black (OLED) dark variant in the sidebar theme menu. Off keeps Mint's own dark palette.",
        ],
      },
    ];
    for (const query of ['pure black', 'oled', 'variant', 'dark']) {
      assert.deepEqual(
        searchSettings(pureBlackDoc, query).map((hit) => hit.doc.label),
        ['Allow Pure Black'],
        query,
      );
    }
  });

  test('emails section indexes the templates switch, sync, palette, logo and footer settings', () => {
    const emailSettings = SETTINGS.filter((setting) => setting.section === 'emails');
    assert.deepEqual(
      emailSettings.map((setting) => setting.label),
      ['editor.email.enabled', 'editor.email.sync', 'editor.email.theme', 'editor.email.logo', 'editor.email.footer'],
    );
  });
});

describe('SETTINGS coverage', () => {
  test('every theme field has a setting the search finds, and only one', () => {
    const listed = SETTINGS.flatMap((setting) => setting.fields ?? []);
    const missing = Object.keys(DEFAULT_THEME).filter((field) => !listed.includes(field as keyof NebulaTheme));
    assert.deepEqual(missing, [], 'theme fields no SETTINGS entry lists in `fields`');
    assert.deepEqual(
      listed.filter((field, index) => listed.indexOf(field) !== index),
      [],
      'theme fields listed by two settings',
    );
  });
});

describe('search aliases', () => {
  const phone = [
    { label: 'Phone navigation', section: 'Sidebar & dock', also: ['A bar at the bottom of the screen'] },
    { label: 'Toast style', section: 'Components', also: ['The messages that pop up'] },
    { label: 'Block opacity', section: 'Typography & shape', also: [] },
  ];
  const found = (query: string) => searchSettings(phone, query).map((hit) => hit.doc.label);

  test('"mobile" finds the Phone settings, ranked as a label match with no hint', () => {
    const hits = searchSettings(phone, 'mobile');
    assert.deepEqual(
      hits.map((hit) => hit.doc.label),
      ['Phone navigation'],
    );
    assert.equal(hits[0].hint, null);
  });

  test('a word of four letters or more stands for the aliases of the keys it starts', () => {
    assert.deepEqual(found('mobi'), ['Phone navigation']);
    assert.deepEqual(found('transparency'), ['Block opacity']);
    assert.deepEqual(found('notification'), ['Toast style']);
    // three letters are too short to guess from: 'mob' only matches itself
    assert.deepEqual(found('mob'), []);
  });

  test('passing no aliases searches the words alone', () => {
    assert.deepEqual(searchSettings(phone, 'mobile', {}), []);
  });
});

describe('editor sections', () => {
  test('Toast style sits in Components and the menu links setting is "Menu link style"', () => {
    assert.equal(SETTINGS.find((setting) => setting.fields?.includes('toastStyle'))?.section, 'components');
    assert.equal(SETTINGS.find((setting) => setting.fields?.includes('navHover'))?.label, 'editor.navStyle.linkStyle');
  });

  test('changedSections names each section whose fields changed once, in the editor order', () => {
    const after = { ...DEFAULT_THEME, accent: '#ff0000', toastStyle: 'glassy', radius: 2, font: 'space' } as NebulaTheme;
    assert.deepEqual(changedSections(DEFAULT_THEME, after), ['colours', 'style', 'components']);
    assert.deepEqual(changedSections(DEFAULT_THEME, { ...DEFAULT_THEME }), []);
  });

  test('every field a preset can set belongs to a section, so the preset toast names it', () => {
    const sectioned = new Set(SETTINGS.flatMap((setting) => setting.fields ?? []));
    assert.deepEqual(
      USER_THEME_FIELDS.filter((key) => !sectioned.has(key)),
      [],
    );
  });
});
