// Each server's status on the servers page (what the panel knows wins over the node, and the node over a stale state),
// the board's columns and the detailed card's usage levels.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Usage } from '../frontend/src/elements/dashboard/serverOrder.ts';
import type { Server } from '../frontend/src/elements/dashboard/ServerRow.tsx';
import {
  listContext,
  serverPlace,
  shownColumns,
  splitColumns,
} from '../frontend/src/elements/dashboard/serverBoard.ts';
import { filterServers, sortServers, statusCounts } from '../frontend/src/elements/dashboard/serverOrder.ts';
import { usageShare } from '../frontend/src/elements/dashboard/serverUsage.ts';

const server = (uuid: string, over: Partial<Server> = {}) =>
  ({
    uuid,
    name: uuid,
    nodeUuid: 'n1',
    nodeMaintenanceEnabled: false,
    isSuspended: false,
    isTransferring: false,
    status: null,
    ...over,
  }) as unknown as Server;
const at = (over: Partial<Server>, state?: string, nodeFailed = false) => {
  const { column, note } = serverPlace(server('a', over), state, nodeFailed);
  return note ? `${column}: ${note}` : column;
};

describe('serverPlace', () => {
  test('each power state has its column', () => {
    assert.equal(at({}, 'running'), 'online');
    assert.equal(at({}, 'starting'), 'changing');
    assert.equal(at({}, 'stopping'), 'changing');
    assert.equal(at({}, 'offline'), 'offline');
  });

  test('installing, restoring and transferring are changes, whatever the node says; a failed one is over', () => {
    for (const status of ['installing', 'restoring_backup'] as const) {
      assert.equal(at({ status }, 'offline'), 'changing');
      assert.equal(at({ status }, undefined, true), 'changing');
    }
    assert.equal(at({ isTransferring: true }, 'running'), 'changing: transferring');
    assert.equal(at({ status: 'install_failed' }), 'offline');
    assert.equal(at({ status: 'backup_restore_failed' }), 'offline');
  });

  test('a suspended server is Suspended before anything else', () => {
    assert.equal(
      at({ isSuspended: true, status: 'installing', nodeMaintenanceEnabled: true }, 'running', true),
      'suspended',
    );
  });

  test('a server whose node cannot say is unknown, with the reason', () => {
    assert.equal(at({}), 'unknown: waiting');
    // the state core kept from before the node stopped answering says nothing now
    assert.equal(at({}, 'running', true), 'unknown: unreachable');
    assert.equal(at({ nodeMaintenanceEnabled: true }, 'offline'), 'unknown: maintenance');
    // maintenance is why it does not answer
    assert.equal(at({ nodeMaintenanceEnabled: true }, undefined, true), 'unknown: maintenance');
  });
});

describe('the board as an ordering', () => {
  const usage = (state: string): Usage => ({ state, cpuAbsolute: 1, memoryBytes: 1, uptime: 1 });
  const list = [
    server('unreachable', { nodeUuid: 'n2' }),
    server('up'),
    server('restarting'),
    server('down'),
    server('late'),
    server('up too'),
  ];
  const ctx = listContext(
    {
      unreachable: usage('running'),
      up: usage('running'),
      restarting: usage('stopping'),
      down: usage('offline'),
      'up too': usage('running'),
    },
    { n2: true },
  );
  const names = (servers: Server[]) => servers.map((entry) => entry.name);

  test('every server is in exactly one column, in the order of the list', () => {
    const columns = splitColumns(list, ctx.place);
    assert.deepEqual(Object.fromEntries(Object.entries(columns).map(([key, servers]) => [key, names(servers)])), {
      online: ['up', 'up too'],
      changing: ['restarting'],
      offline: ['down'],
      suspended: [],
      unknown: ['unreachable', 'late'],
    });
  });

  test('the filter, its counts and the status sort go by the columns, not by a stale state', () => {
    assert.deepEqual(names(filterServers(list, 'running', ctx)), ['up', 'up too']);
    assert.deepEqual(statusCounts(list, ctx), { running: 2, offline: 1, suspended: 0, other: 1 });
    assert.deepEqual(names(sortServers(list, { key: 'status', dir: 'asc' }, ctx)).slice(-2), ['unreachable', 'late']);
  });
});

describe('shownColumns', () => {
  test('the power columns always show, the others once a server was in them, in one order', () => {
    assert.deepEqual(shownColumns('all', []), ['online', 'changing', 'offline']);
    assert.deepEqual(shownColumns('all', ['unknown', 'online']), ['online', 'changing', 'offline', 'unknown']);
    assert.deepEqual(shownColumns('all', ['unknown', 'suspended']), [
      'online',
      'changing',
      'offline',
      'suspended',
      'unknown',
    ]);
  });

  test('a status filter leaves its column', () => {
    assert.deepEqual(shownColumns('running', ['suspended']), ['online']);
    assert.deepEqual(shownColumns('offline', []), ['offline']);
    assert.deepEqual(shownColumns('suspended', []), ['suspended']);
  });
});

describe('usageShare', () => {
  test('levels start at 80 and 95 percent of the limit', () => {
    assert.deepEqual(usageShare(79, 100), { percent: 79, level: 'normal' });
    assert.deepEqual(usageShare(160, 200), { percent: 80, level: 'high' });
    assert.deepEqual(usageShare(95, 100), { percent: 95, level: 'limit' });
  });

  test('a burst over the limit fills the bar and no more', () => {
    assert.deepEqual(usageShare(250, 200), { percent: 100, level: 'limit' });
  });

  test('without a limit there is no share', () => {
    assert.equal(usageShare(500, 0), null);
  });
});
