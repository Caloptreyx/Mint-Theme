// The editor's sections over theme fields: which section owns each field, which sections a draft changed (the
// menu's dots, the save review) and the per-section revert.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { changedSections, revertSection, SECTION_FIELDS, sectionChanges } from '../frontend/src/lib/editorSections.ts';
import { DEFAULT_THEME, type NebulaTheme } from '../frontend/src/lib/theme.ts';

describe('SECTION_FIELDS', () => {
  test('every theme field belongs to exactly one section, and every listed field is a theme field', () => {
    const owners = new Map<string, string[]>();
    for (const [section, fields] of Object.entries(SECTION_FIELDS)) {
      for (const field of fields ?? []) owners.set(field, [...(owners.get(field) ?? []), section]);
    }
    const fields = Object.keys(DEFAULT_THEME);
    assert.deepEqual(
      fields.filter((field) => owners.get(field)?.length !== 1).map((field) => [field, owners.get(field) ?? []]),
      [],
      'theme fields in no section or in more than one: [field, sections]',
    );
    assert.deepEqual(
      [...owners.keys()].filter((field) => !fields.includes(field)),
      [],
    );
  });
});

describe('sectionChanges', () => {
  test('names each changed section once, in the editor order, with how many of its fields changed', () => {
    const after = {
      ...DEFAULT_THEME,
      toastStyle: 'glassy',
      accent: '#ff0000',
      highlight: '#00ff00',
      radius: 2,
    } as NebulaTheme;
    assert.deepEqual(sectionChanges(DEFAULT_THEME, after), [
      { section: 'colours', fields: 2 },
      { section: 'style', fields: 1 },
      { section: 'components', fields: 1 },
    ]);
    assert.deepEqual(changedSections(DEFAULT_THEME, after), ['colours', 'style', 'components']);
    assert.deepEqual(sectionChanges(DEFAULT_THEME, { ...DEFAULT_THEME }), []);
  });

  test('compares lists and objects by value, not identity', () => {
    const copy = JSON.parse(JSON.stringify(DEFAULT_THEME)) as NebulaTheme;
    assert.deepEqual(sectionChanges(DEFAULT_THEME, copy), []);
    const moved = { ...copy, layout: [...copy.layout].reverse() };
    assert.deepEqual(changedSections(DEFAULT_THEME, moved), ['home']);
  });
});

describe('revertSection', () => {
  test("puts back only that section's fields, leaving other sections' edits", () => {
    const draft = { ...DEFAULT_THEME, accent: '#ff0000', textMuted: '#123456', radius: 2 } as NebulaTheme;
    const reverted = { ...draft, ...revertSection(DEFAULT_THEME, 'colours') };
    assert.equal(reverted.accent, DEFAULT_THEME.accent);
    assert.equal(reverted.textMuted, DEFAULT_THEME.textMuted);
    assert.equal(reverted.radius, 2);
    assert.deepEqual(changedSections(DEFAULT_THEME, reverted), ['style']);
  });

  test('a section without fields reverts nothing', () => {
    assert.deepEqual(revertSection(DEFAULT_THEME, 'presets'), {});
  });
});
