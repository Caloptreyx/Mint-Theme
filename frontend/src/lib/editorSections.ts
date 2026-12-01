import type { Section } from '../elements/editor/Sections.tsx';
import type { NebulaTheme } from './theme.ts';
import { SETTINGS } from './editorSearch.ts';

type Field = keyof NebulaTheme;

const sectionFields: Partial<Record<Section, Field[]>> = {};
for (const { section, fields } of SETTINGS) if (fields) (sectionFields[section] ??= []).push(...fields);

/**
 * The theme fields each editor section edits, from `SETTINGS`' `fields`, sections in the editor's order (every field
 * sits in exactly one section, tests/editorSections.test.ts). Sections editing no field (Presets) are left out.
 */
export const SECTION_FIELDS: Readonly<Partial<Record<Section, readonly Field[]>>> = sectionFields;

export interface SectionChange {
  section: Section;
  /** How many of the section's fields differ. */
  fields: number;
}

/** The sections whose fields differ between two normalized themes, with how many each, in the editor's order. */
export function sectionChanges(before: NebulaTheme, after: NebulaTheme): SectionChange[] {
  const out: SectionChange[] = [];
  for (const [section, fields] of Object.entries(SECTION_FIELDS) as [Section, readonly Field[]][]) {
    const count = fields.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])).length;
    if (count > 0) out.push({ section, fields: count });
  }
  return out;
}

/** The sections a change from `before` to `after` touches, in the editor's order: those a preset changed, in its toast. */
export function changedSections(before: NebulaTheme, after: NebulaTheme): Section[] {
  return sectionChanges(before, after).map(({ section }) => section);
}

/** The patch that puts `section`'s fields back as `saved` has them, every other field left alone. */
export function revertSection(saved: NebulaTheme, section: Section): Partial<NebulaTheme> {
  return Object.fromEntries((SECTION_FIELDS[section] ?? []).map((key) => [key, saved[key]])) as Partial<NebulaTheme>;
}
