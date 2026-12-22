import { faPlay, faRotateRight, faSkull, faStop } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Button,
  ConfirmationModal,
  ExtensionSlot,
  Group,
  ServerCan,
  SocketRequest,
  useServerStore,
  useTranslations,
} from '../../lib/core.ts';
import { releasePendingPower } from '../dashboard/usePowerUndo.ts';
import { guardLive } from '../page/LiveGuard.tsx';

/** Mounted power button rows and pages about to show one; while there is any, html carries `data-nebula-page-power`. */
let pagePower = 0;

/**
 * The page shows its own power buttons (Home, a console banner), so app.css hides the power row of core's server
 * block in the sidebar, the dock and the rail meanwhile: one set of start, restart and stop per screen. `shown`: a
 * page known to have them counts from its route on (useRoutePagePower), so the block does not shrink, and a top bar with
 * it, once the page has loaded.
 */
export function usePagePower(shown = true) {
  useLayoutEffect(() => {
    if (!shown) return;
    pagePower++;
    document.documentElement.setAttribute('data-nebula-page-power', '');
    return () => {
      pagePower--;
      if (pagePower === 0) document.documentElement.removeAttribute('data-nebula-page-power');
    };
  }, [shown]);
}

/** `size` shrinks the buttons for the console's slim banners; Home and the full banner use Mantine's default. */
export default function PowerButtons({ size }: { size?: 'xs' | 'compact-sm' }) {
  const { t } = useTranslations();
  usePagePower();
  const [confirmKill, setConfirmKill] = useState(false);
  const { server, state, socketInstance, socketConnected } = useServerStore(
    useShallow((s) => ({
      server: s.server,
      state: s.state,
      socketInstance: s.socketInstance,
      socketConnected: s.socketConnected,
    })),
  );

  const blocked = !socketConnected || !!server.status || server.isSuspended || server.isTransferring;
  // in the editor's preview frame start, restart and stop ask first; kill has its own confirmation
  const send = (action: 'start' | 'stop' | 'restart' | 'kill') => {
    // a Stop or Restart still waiting from the servers list must not land after this newer action
    const go = () => {
      releasePendingPower([server.uuid]);
      socketInstance?.send(SocketRequest.SET_STATE, action);
    };
    if (action === 'kill') go();
    else guardLive({ power: t(`common.enum.serverPowerAction.${action}`, {}) }, go);
  };
  const stopping = state === 'stopping';

  // as core's ServerPowerControls: a server that stopped on its own needs no kill
  useEffect(() => {
    if (state === 'offline') setConfirmKill(false);
  }, [state]);

  return (
    <Group gap='xs' className='max-sm:w-full max-sm:*:grow'>
      {/* other extensions' power buttons, in the slots core's ServerPowerControls renders them in */}
      <ExtensionSlot
        components={
          window.extensionContext.extensionRegistry.pages.server.console.powerButtonComponents.prependedComponents
        }
        name='console-powerbutton-prepended'
      />
      <ServerCan action='control.start'>
        <Button
          size={size}
          color='green'
          className='nebula-touch-target disabled:opacity-45'
          leftSection={<FontAwesomeIcon icon={faPlay} />}
          disabled={blocked || state !== 'offline'}
          loading={state === 'starting'}
          onClick={() => send('start')}
        >
          {t('common.enum.serverPowerAction.start', {})}
        </Button>
      </ServerCan>
      <ServerCan action='control.restart'>
        <Button
          size={size}
          color='orange'
          className='nebula-touch-target disabled:opacity-45'
          leftSection={<FontAwesomeIcon icon={faRotateRight} />}
          disabled={blocked}
          onClick={() => send('restart')}
        >
          {t('common.enum.serverPowerAction.restart', {})}
        </Button>
      </ServerCan>
      <ServerCan action='control.stop'>
        <Button
          size={size}
          color='red'
          className='nebula-touch-target disabled:opacity-45'
          leftSection={<FontAwesomeIcon icon={stopping ? faSkull : faStop} />}
          disabled={blocked || state === 'offline'}
          onClick={() => (stopping ? setConfirmKill(true) : send('stop'))}
        >
          {stopping ? t('common.enum.serverPowerAction.kill', {}) : t('common.enum.serverPowerAction.stop', {})}
        </Button>
      </ServerCan>

      <ExtensionSlot
        components={
          window.extensionContext.extensionRegistry.pages.server.console.powerButtonComponents.appendedComponents
        }
        name='console-powerButton-appended'
      />

      <ConfirmationModal
        opened={confirmKill}
        onClose={() => setConfirmKill(false)}
        title={t('pages.server.console.power.modal.forceStop.title', {})}
        confirm={t('common.button.continue', {})}
        onConfirmed={() => {
          send('kill');
          setConfirmKill(false);
        }}
      >
        {t('pages.server.console.power.modal.forceStop.content', {}).md()}
      </ConfirmationModal>
    </Group>
  );
}
