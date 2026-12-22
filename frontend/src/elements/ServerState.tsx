import { useShallow } from 'zustand/react/shallow';
import { Badge, serverStatusInfo, useServerStore, useTranslations } from '../lib/core.ts';

/** The open server's state as a pill, shared by the Home banner and the console bar. */
export default function ServerState() {
  const { t } = useTranslations();
  const { server, state } = useServerStore(useShallow((s) => ({ server: s.server, state: s.state })));

  let label = t(`common.enum.serverState.${state}`, {});
  let color = state === 'running' ? 'green' : state === 'offline' ? 'red' : 'yellow';
  if (server.isSuspended) {
    label = t('common.server.state.suspended', {});
    color = 'red';
  } else if (server.status) {
    label = serverStatusInfo[server.status].label();
    color = serverStatusInfo[server.status].badgeColor;
  }

  return (
    // as wide for every power state: the pills after it stay on their line as the state changes
    <Badge variant='light' color={color} tt='none' size='lg' radius='sm' className='min-w-24 shrink-0'>
      <span className='flex items-center gap-2'>
        <span className={`size-2 rounded-full bg-server-status-${server.isSuspended ? 'offline' : state}`} />
        {label}
      </span>
    </Badge>
  );
}
