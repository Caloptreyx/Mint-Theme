import { faListCheck, faSliders } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router';
import { Modal, Stack, Text } from '../../lib/core.ts';
import { settingFor } from '../../lib/editorSearch.ts';
import { settingLink, SETUP_TARGET, WHATS_NEW, WHATS_NEW_VERSION, type WhatsNewItem } from '../../lib/whatsNew.ts';
import { useExtTranslations } from '../../translations.ts';
import { SECTION_ICONS } from './EditorNav.tsx';

function ItemLink({ item, onFollow }: { item: WhatsNewItem; onFollow: (event: React.MouseEvent) => void }) {
  const { t } = useExtTranslations();
  const setting = settingFor(item.opens);

  return (
    <Link
      to={settingLink(item.opens)}
      onClick={onFollow}
      // the scroll margin keeps a link the keyboard moves up to clear of the modal's sticky title
      className='flex scroll-mt-20 items-start gap-3 rounded-md px-2 py-2 outline-none hover:bg-(--mantine-color-default-hover) focus-visible:ring-2 focus-visible:ring-(--nebula-focus)'
    >
      <FontAwesomeIcon
        icon={item.opens === SETUP_TARGET ? faListCheck : setting ? SECTION_ICONS[setting.section] : faSliders}
        className='mt-1 w-4! shrink-0 text-(--mantine-color-dimmed)'
      />
      <span className='min-w-0'>
        <Text component='span' display='block' size='sm' fw={500}>
          {t(`whatsNew.items.${item.id}.title`, {})}
        </Text>
        <Text component='span' display='block' size='xs' c='dimmed'>
          {t(`whatsNew.items.${item.id}.text`, {})}
        </Text>
      </span>
    </Link>
  );
}

/**
 * The list of new options (lib/whatsNew.ts), each a link to its setting in the theme editor. Inside the editor `onPick`
 * takes the target instead, so the draft stays.
 */
export default function WhatsNewModal({
  opened,
  onClose,
  onPick,
}: {
  opened: boolean;
  onClose: () => void;
  onPick?: (target: string) => void;
}) {
  const { t } = useExtTranslations();

  return (
    <Modal opened={opened} onClose={onClose} title={t('whatsNew.title', { version: WHATS_NEW_VERSION })} size='lg'>
      <Stack gap='md'>
        <Text size='sm' c='dimmed'>
          {t('whatsNew.description', {})}
        </Text>
        {WHATS_NEW.flatMap(({ groups }) => groups).map(({ version, items }) => (
          <section key={version}>
            <Text component='h3' size='xs' fw={600} tt='uppercase' c='dimmed' className='mb-1 tracking-wider'>
              {t('whatsNew.group', { version })}
            </Text>
            <ul className='-mx-2 flex flex-col'>
              {items.map((item) => (
                <li key={item.id}>
                  <ItemLink
                    item={item}
                    onFollow={(event) => {
                      // a new tab or window leaves this page as it is
                      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                      if (onPick) {
                        event.preventDefault();
                        onPick(item.opens);
                      }
                      onClose();
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Stack>
    </Modal>
  );
}
