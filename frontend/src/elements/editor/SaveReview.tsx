import type { SectionChange } from '../../lib/editorSections.ts';
import type { Section } from './Sections.tsx';
import { Button, Modal, ModalFooter, Stack, Text } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import ChangeList from './ChangeList.tsx';

/**
 * 'Review changes', opened by Save while the draft changes more than one section: each changed section with how many
 * of its fields changed and a Revert, then the save itself. `canSave` is the editor's own gate (permission, load, URLs).
 */
export default function SaveReview({
  opened,
  changes,
  canSave,
  saving,
  onRevert,
  onConfirm,
  onClose,
}: {
  opened: boolean;
  changes: readonly SectionChange[];
  canSave: boolean;
  saving: boolean;
  onRevert: (section: Section) => void;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useExtTranslations();

  return (
    <Modal opened={opened} onClose={onClose} title={t('editor.changes.reviewTitle', {})}>
      <Stack gap='xs'>
        <Text size='sm' c='dimmed'>
          {t('editor.changes.reviewDescription', {})}
        </Text>
        <ChangeList changes={changes} saving={saving} onRevert={onRevert} />
      </Stack>
      <ModalFooter>
        <Button disabled={!canSave} loading={saving} onClick={onConfirm}>
          {t('editor.changes.confirm', {})}
        </Button>
        <Button variant='default' onClick={onClose}>
          {t('editor.changes.keepEditing', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
