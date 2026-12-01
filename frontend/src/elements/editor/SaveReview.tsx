import { faArrowRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { SectionChange } from '../../lib/editorSections.ts';
import type { Section } from './Sections.tsx';
import { Button, Modal, ModalFooter, Stack, Text } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { SECTION_ICONS } from './EditorNav.tsx';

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
        <ul className='flex flex-col'>
          {changes.map(({ section, fields }) => {
            const name = t(`editor.section.${section}`, {});

            return (
              <li
                key={section}
                className='flex items-center gap-3 border-b border-(--mantine-color-default-border) py-2 last:border-b-0'
              >
                <FontAwesomeIcon icon={SECTION_ICONS[section]} fixedWidth className='text-(--mantine-color-dimmed)' />
                <div className='min-w-0 flex-1'>
                  <Text size='sm' fw={500} truncate>
                    {name}
                  </Text>
                  <Text size='xs' c='dimmed'>
                    {t('editor.changes.fields', { count: fields })}
                  </Text>
                </div>
                <Button
                  size='xs'
                  variant='subtle'
                  color='gray'
                  leftSection={<FontAwesomeIcon icon={faArrowRotateLeft} />}
                  aria-label={t('editor.changes.revertSection', { section: name })}
                  disabled={saving}
                  onClick={() => onRevert(section)}
                >
                  {t('editor.changes.revert', {})}
                </Button>
              </li>
            );
          })}
        </ul>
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
