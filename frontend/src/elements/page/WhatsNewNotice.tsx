import { faBullhorn, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { lazy, Suspense, useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import type { SetupStatus } from '../../lib/setup.ts';
import { getSetupStatus } from '../../api/setup.ts';
import { ActionIcon, Button, Card, Text, useAdminCan, useCurrentWindow } from '../../lib/core.ts';
import { EDITOR_PERMISSIONS } from '../../lib/permissions.ts';
import { EDITOR_PATH, WHATS_NEW_VERSION, whatsNewState } from '../../lib/whatsNew.ts';
import { useExtTranslations } from '../../translations.ts';
import { InCorner } from './CornerNotices.tsx';
import { focusContent } from './SkipLink.tsx';
import { useWhatsNewSeen } from './useWhatsNewSeen.ts';

// the list brings the editor's settings index, which pages have no use for until it opens
const WhatsNewModal = lazy(() => import('../editor/WhatsNewModal.tsx'));

/**
 * A small card in the corner of the admin area, once per version for every admin who may open the theme editor: what
 * the version added (lib/whatsNew.ts), with each option's setting a click away. `pages.global`, since the permission
 * check needs core's AuthProvider.
 */
export default function WhatsNewNotice() {
  const { t } = useExtTranslations();
  const { pathname } = useLocation();
  // core's floating windows render the routes again, this included; the card belongs to the page
  const windowed = useCurrentWindow().id !== null;
  // the editor covers the page, and lists the same under More actions
  const inAdmin = !windowed && /^\/admin(\/|$)/.test(pathname) && pathname !== EDITOR_PATH;
  const permitted = useAdminCan(EDITOR_PERMISSIONS);
  const [seen, markSeen] = useWhatsNewSeen();
  const [status, setStatus] = useState<SetupStatus | null>();
  // null until the list is opened, so its chunk only loads then
  const [listOpen, setListOpen] = useState<boolean | null>(null);
  const state = whatsNewState({ permitted, preview: window.parent !== window, seen, status });
  const ask = inAdmin && state === 'ask';

  useEffect(() => {
    if (ask) getSetupStatus().then(setStatus);
  }, [ask]);

  const title = t('whatsNew.title', { version: WHATS_NEW_VERSION });

  return (
    <>
      {inAdmin && state === 'show' && (
        <InCorner>
          {/* above the local theme notice, whichever came first */}
          <aside aria-label={title} data-nebula-whats-new className='pointer-events-auto order-first max-w-full'>
            <Card
              p='xs'
              className='flex! flex-row! items-center gap-3 shadow-lg max-sm:gap-1 max-sm:py-0.5! max-sm:pe-0.5!'
            >
              <FontAwesomeIcon icon={faBullhorn} className='shrink-0 text-(--mantine-color-dimmed) max-sm:hidden' />
              <div className='min-w-0'>
                <Text size='sm' fw={600} className='max-sm:text-xs!'>
                  {title}
                </Text>
                <Text size='xs' c='dimmed' className='max-sm:hidden'>
                  {t('whatsNew.cardText', {})}
                </Text>
              </div>
              <Button
                size='compact-sm'
                variant='light'
                className='nebula-touch-target shrink-0'
                onClick={() => {
                  markSeen();
                  setListOpen(true);
                }}
              >
                {t('whatsNew.open', {})}
              </Button>
              <ActionIcon
                variant='subtle'
                color='gray'
                size='sm'
                className='shrink-0'
                aria-label={t('whatsNew.dismiss', {})}
                onClick={() => {
                  markSeen();
                  // the button goes with the card
                  focusContent();
                }}
              >
                <FontAwesomeIcon icon={faXmark} />
              </ActionIcon>
            </Card>
          </aside>
        </InCorner>
      )}
      {listOpen !== null && (
        <Suspense fallback={null}>
          <WhatsNewModal
            opened={listOpen}
            onClose={() => {
              setListOpen(false);
              // the card that opened it is gone
              focusContent();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
