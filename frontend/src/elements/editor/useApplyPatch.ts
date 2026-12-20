import { faArrowRotateLeft } from '@fortawesome/free-solid-svg-icons';
import type { NebulaTheme } from '../../lib/theme.ts';
import { useToast } from '../../lib/core.ts';
import { changedSections } from '../../lib/editorSections.ts';
import { useExtTranslations } from '../../translations.ts';

/**
 * Applying a preset (a look, a layout): lays `patch` over the draft as one undo step and names the sections it
 * changed in a toast with Undo, which puts back only the fields the patch set, so edits to other fields since stay.
 */
export function useApplyPatch(theme: NebulaTheme, set: (patch: Partial<NebulaTheme>) => void) {
  const { t } = useExtTranslations();
  const { addToast } = useToast();

  return (name: string, patch: Partial<NebulaTheme>) => {
    const sections = changedSections(theme, { ...theme, ...patch });
    set(patch);
    if (sections.length === 0) {
      addToast(t('library.appliedNothing', { name }), 'success');
      return;
    }
    const before = Object.fromEntries(Object.keys(patch).map((key) => [key, theme[key as keyof NebulaTheme]]));
    addToast(
      t('library.applied', { name, sections: sections.map((id) => t(`editor.section.${id}`, {})).join(', ') }),
      'success',
      [{ name: t('editor.undo', {}), icon: faArrowRotateLeft, onClick: () => set(before) }],
    );
  };
}
