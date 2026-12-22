import { faArrowRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { SectionChange } from '../../lib/editorSections.ts';
import type { Section } from './Sections.tsx';
import { Button, Text } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { SECTION_ICONS } from './EditorNav.tsx';

/** What a save would change: each section with how many of its fields differ and, with `onRevert`, a Revert. */
export default function ChangeList({
  changes,
  saving,
  onRevert,
}: {
  changes: readonly SectionChange[];
  saving: boolean;
  onRevert?: (section: Section) => void;
}) {
  const { t } = useExtTranslations();

  return (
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
            {onRevert && (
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
            )}
          </li>
        );
      })}
    </ul>
  );
}
