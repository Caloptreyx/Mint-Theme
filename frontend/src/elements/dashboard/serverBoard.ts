// Each server's status and why, for every view of the servers page: the board's column, the badge, the filter, its
// counts, the sort and the status groups. No runtime imports, so tests/serverBoard.test.ts can load it.

import type { OrderContext, RowStatus, StatusFilter, Usage } from './serverOrder.ts';
import type { Server } from './ServerRow.tsx';

export const BOARD_COLUMNS = ['online', 'changing', 'offline', 'suspended', 'unknown'] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

/** The columns a power action moves servers between: they always show, so one server starting moves no column. */
const STEADY_COLUMNS: readonly BoardColumn[] = ['online', 'changing', 'offline'];

/** What the status badge alone does not say: why the state is not known, or that the server is being moved. */
export type StateNote = 'transferring' | 'maintenance' | 'unreachable' | 'waiting';

export interface ServerPlace {
  column: BoardColumn;
  note: StateNote | null;
}

type PlacedServer = Pick<Server, 'isSuspended' | 'isTransferring' | 'status' | 'nodeMaintenanceEnabled'>;

/**
 * The server's column. What the panel itself knows comes first (suspension, a transfer, an install or restore), so
 * it holds whatever the node says; a failed install or restore is over and nothing runs, so it is Offline (its badge
 * says what failed). Then the node: in maintenance, not answering (`nodeFailed`, which makes the last state core
 * kept a stale one), or not heard from yet. Only then the power state it reported.
 */
export function serverPlace(server: PlacedServer, state: string | undefined, nodeFailed: boolean): ServerPlace {
  if (server.isSuspended) return { column: 'suspended', note: null };
  if (server.isTransferring) return { column: 'changing', note: 'transferring' };
  if (server.status) {
    const failed = server.status === 'install_failed' || server.status === 'backup_restore_failed';
    return { column: failed ? 'offline' : 'changing', note: null };
  }
  if (server.nodeMaintenanceEnabled) return { column: 'unknown', note: 'maintenance' };
  if (nodeFailed) return { column: 'unknown', note: 'unreachable' };
  if (!state) return { column: 'unknown', note: 'waiting' };
  return { column: state === 'running' ? 'online' : state === 'offline' ? 'offline' : 'changing', note: null };
}

/** Each column as the status filter knows it; servers in an unknown state are only under 'All servers'. */
const COLUMN_STATUS: Record<BoardColumn, RowStatus | null> = {
  online: 'running',
  changing: 'other',
  offline: 'offline',
  suspended: 'suspended',
  unknown: null,
};

/** The list's ordering context, whatever the view: the filter, its counts, the sort and the groups go by `serverPlace`. */
export function listContext(
  usage: Readonly<Record<string, Usage>> | null,
  failedNodes: Readonly<Record<string, true>>,
): OrderContext & { place: (server: Server) => ServerPlace } {
  const place = (server: Server) =>
    serverPlace(server, usage?.[server.uuid]?.state, failedNodes[server.nodeUuid] === true);
  return {
    usage: (uuid) => usage?.[uuid],
    status: (server) => COLUMN_STATUS[place(server).column],
    place,
  };
}

/**
 * The columns to show, in order. A status filter leaves its own. Otherwise Online, Changing and Offline always, and
 * Suspended and Unknown once some server was in them (`seen`); the board keeps them from then on, so it does
 * not reflow when their last server leaves.
 */
export function shownColumns(filter: StatusFilter, seen: readonly BoardColumn[]): BoardColumn[] {
  if (filter !== 'all') return BOARD_COLUMNS.filter((column) => COLUMN_STATUS[column] === filter);
  return BOARD_COLUMNS.filter((column) => STEADY_COLUMNS.includes(column) || seen.includes(column));
}

/** The servers of each column, keeping their order. */
export function splitColumns(
  servers: readonly Server[],
  place: (server: Server) => ServerPlace,
): Record<BoardColumn, Server[]> {
  const columns: Record<BoardColumn, Server[]> = { online: [], changing: [], offline: [], suspended: [], unknown: [] };
  for (const server of servers) columns[place(server).column].push(server);
  return columns;
}
