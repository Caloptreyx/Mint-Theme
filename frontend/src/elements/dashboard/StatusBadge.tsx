import type { z } from 'zod';
import type { ServerPlace } from './serverBoard.ts';
import type { Server } from './ServerRow.tsx';
import { Badge, type serverPowerState, serverStatusInfo, Tooltip, useTranslations } from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';

/**
 * The status a row or card shows, by `serverPlace` like the board, the filter and the groups: suspension, a transfer,
 * the panel's own status, then the node's power state. Unknown while the node cannot say, with the reason as a tooltip.
 */
export default function StatusBadge({
  server,
  place,
  state,
  size,
  className,
  reasonShown = false,
}: {
  server: Server;
  place: ServerPlace;
  /** The node's power state from core's live usage, if it reported the server. */
  state: z.infer<typeof serverPowerState> | undefined;
  size: 'xs' | 'sm';
  className?: string;
  /** The card writes the reason beside the badge. */
  reasonShown?: boolean;
}) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();

  let label = t('common.enum.serverState.unknown', {});
  let color = 'gray';
  if (server.isSuspended) {
    label = t('common.server.state.suspended', {});
    color = 'red';
  } else if (place.note === 'transferring') {
    label = tExt('servers.note.transferring', {});
    color = 'yellow';
  } else if (server.status) {
    label = serverStatusInfo[server.status].label();
    color = serverStatusInfo[server.status].badgeColor;
  } else if (place.column !== 'unknown' && state) {
    label = t(`common.enum.serverState.${state}`, {});
    color = state === 'running' ? 'green' : state === 'offline' ? 'red' : 'yellow';
  }

  const reason =
    !reasonShown && (place.note === 'maintenance' || place.note === 'unreachable')
      ? tExt(`servers.note.${place.note}`, {})
      : null;
  const badge = (
    <Badge variant='light' color={color} size={size} className={className}>
      {label}
      {reason && <span className='sr-only'>: {reason}</span>}
    </Badge>
  );

  // above the card's link for a mouse, whose ::after would take the hover; on touch, a tap on it still opens the server
  return reason ? (
    <Tooltip label={reason} innerClassName='flex! w-fit max-w-full min-w-0 pointer-fine:relative pointer-fine:z-1'>
      {badge}
    </Tooltip>
  ) : (
    badge
  );
}
