import type { z } from 'zod';
import {
  faArrowDownShortWide,
  faArrowDownWideShort,
  faList,
  faPlus,
  faSort,
  faSortDown,
  faSortUp,
  faTableCellsLarge,
  faTableColumns,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Pagination } from '@mantine/core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ServerCardStyle, ServerListView } from '../lib/theme.ts';
import BulkPowerBar from '../elements/dashboard/BulkPowerBar.tsx';
import { failedNodesOf } from '../elements/dashboard/failedNodes.ts';
import SectionHeading from '../elements/dashboard/SectionHeading.tsx';
import {
  BOARD_COLUMNS,
  type BoardColumn,
  boardContext,
  type ServerPlace,
  shownColumns,
} from '../elements/dashboard/serverBoard.ts';
import ServerBoard from '../elements/dashboard/ServerBoard.tsx';
import ServerCard, { GRID_CLASS } from '../elements/dashboard/ServerCard.tsx';
import { ServerAddGroupModal } from '../elements/dashboard/ServerGroupModals.tsx';
import {
  filterCounts,
  filterServers,
  GROUP_KEYS,
  GROUP_STORAGE_KEY,
  type GroupKey,
  groupServers,
  isOrdered,
  needsUsage,
  nextSort,
  type OrderContext,
  pageOfGroups,
  pagesToFetch,
  parseGroup,
  parseSort,
  type RowStatus,
  type ServerGroup,
  SORT_KEYS,
  SORT_STORAGE_KEY,
  type Sort,
  STATUS_FILTERS,
  type StatusFilter,
  serializeSort,
  sortServers,
  statusCounts,
} from '../elements/dashboard/serverOrder.ts';
import ServerRow, {
  COLUMN_CLASS,
  COLUMNS,
  GAME_ICON_ONLY,
  LIST_CLASS,
  ROW_GRID,
  type Server,
} from '../elements/dashboard/ServerRow.tsx';
import ServersHeader from '../elements/dashboard/ServersHeader.tsx';
import { usePowerUndo } from '../elements/dashboard/usePowerUndo.ts';
import { useSelectKeyHeld } from '../elements/dashboard/useSelectKeyHeld.ts';
import { guardLive } from '../elements/page/LiveGuard.tsx';
import { useNebulaTheme } from '../lib/apply.ts';
import {
  ActionIcon,
  AdminCan,
  Card,
  Checkbox,
  Group,
  getServers,
  Menu,
  queryKeys,
  SegmentedControl,
  Select,
  Spinner,
  Switch,
  type serverPowerAction,
  Text,
  TextInput,
  Tooltip,
  useSearchablePaginatedTable,
  useServerListShowOthers,
  useTranslations,
  useUserStore,
} from '../lib/core.ts';
import {
  offeredViews,
  parseServerListView,
  resolveServerListGroup,
  resolveServerListView,
  SERVER_VIEW_STORAGE_KEY,
} from '../lib/serverListView.ts';
import { useExtTranslations } from '../translations.ts';

function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Remembers a toolbar choice for this browser; `null` forgets it. */
function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // the choice just won't survive a reload
  }
}

/** Every page of the list, for an ordering that has to see all of them. A server that moved to another page
 * between the requests would come twice, so each one keeps a single row. */
async function fetchEveryServer(pages: number, search: string, other: boolean): Promise<Server[]> {
  const results = await Promise.all(Array.from({ length: pages }, (_, index) => getServers(index + 1, search, other)));
  return [...new Map(results.flatMap((result) => result.data).map((server) => [server.uuid, server])).values()];
}

const NO_SERVERS: Server[] = [];
const VIEW_ICONS = { list: faList, grid: faTableCellsLarge, board: faTableColumns };

/**
 * A toolbar choice made inside the editor's preview: it stands until the draft changes what it overrides (`key`).
 */
function usePreviewChoice<T>(key: string): [T | null, (value: T) => void] {
  const [choice, setChoice] = useState<{ value: T; key: string } | null>(null);
  useEffect(() => {
    setChoice((prev) => (prev === null || prev.key === key ? prev : null));
  }, [key]);
  return [choice?.key === key ? choice.value : null, (value) => setChoice({ value, key })];
}

/** How long servers placed by their state wait for every node's first answer before they show without the missing ones. */
const STATES_WAIT_MS = 2000;

/**
 * Whether the servers may show: once every node answered or failed, or after STATES_WAIT_MS. Showing them earlier would
 * put them all under 'Unknown' on the board, or in the wrong section or order, and move them a moment later. Once open
 * it stays open; servers that turn up later wait where an unknown state belongs.
 */
function useOpenOnceKnown(loaded: boolean, waiting: boolean): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!loaded || open) return;
    const timer = setTimeout(() => setOpen(true), waiting ? STATES_WAIT_MS : 0);
    return () => clearTimeout(timer);
  }, [loaded, waiting, open]);
  return open || (loaded && !waiting);
}

/** Every column that has held a server since the page opened, so searching or a last server leaving drops none. */
function useSeenColumns(servers: readonly Server[], place: (server: Server) => ServerPlace): readonly BoardColumn[] {
  const [seen, setSeen] = useState<readonly BoardColumn[]>([]);
  const fresh = BOARD_COLUMNS.filter(
    (column) => !seen.includes(column) && servers.some((server) => place(server).column === column),
  );
  if (fresh.length > 0) setSeen([...seen, ...fresh]);
  return seen;
}

export default function ServerList() {
  const { t, tItem } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const theme = useNebulaTheme();
  const inPreview = window.parent !== window;
  const [showOthers, setShowOthers] = useServerListShowOthers();
  // outside the preview iframe, an explicit user choice in localStorage overrides `theme.serverListView`;
  // inside the preview iframe, follow `theme.serverListView` without reading or clobbering localStorage
  const [storedView, setStoredView] = useState<ServerListView | null>(() =>
    inPreview ? null : parseServerListView(stored(SERVER_VIEW_STORAGE_KEY)),
  );
  const [iframeView, setIframeView] = usePreviewChoice<ServerListView>(
    `${theme.serverListView}:${theme.serverCardStyle}`,
  );
  const view = resolveServerListView({
    themeView: theme.serverListView,
    inPreview,
    storedView,
    iframeOverride: iframeView,
  });
  const board = view === 'board';
  const [sort, setSort] = useState<Sort | null>(() => parseSort(stored(SORT_STORAGE_KEY)));
  // the user's own grouping, 'none' included, wins over `theme.serverListGroup`; the preview follows the theme's
  const [storedGroup, setStoredGroup] = useState<GroupKey | null>(() =>
    inPreview ? null : parseGroup(stored(GROUP_STORAGE_KEY)),
  );
  const [iframeGroup, setIframeGroup] = usePreviewChoice<GroupKey>(theme.serverListGroup);
  const pickedGroup = resolveServerListGroup({
    themeGroup: theme.serverListGroup,
    inPreview,
    storedGroup,
    iframeOverride: iframeGroup,
  });
  // the board is the grouping by status
  const group = board && pickedGroup === 'status' ? 'none' : pickedGroup;
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [addGroupModal, setAddGroupModal] = useState<{ server: Server; opened: boolean } | null>(null);
  const sKeyPressedRef = useSelectKeyHeld();
  const { handleBulkPowerAction, bulkActionLoading } = usePowerUndo();

  // Status and the live values come from core's resource usage store, which core's useServerStats fills per node.
  // The list reads it only while an ordering needs it, so it does not re-render on every stats tick otherwise.
  const wantsUsage = board || needsUsage(sort, group, filter);
  const usage = useUserStore((state) => (wantsUsage ? state.serverResourceUsage : null));
  const failedNodes = useUserStore(failedNodesOf);
  const subscribeToNode = useUserStore((state) => state.subscribeToNode);
  const serverGroups = useUserStore((state) => state.serverGroups);

  const {
    data: servers,
    loading,
    search,
    debouncedSearch,
    setSearch,
    page,
    setPage,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.servers.all(),
    fetcher: (page, query) => getServers(page, query, showOthers),
    deps: [showOthers],
    // core's DashboardHomeAll stays mounted above this container with modifyParams: true; avoid fighting over URL params
    modifyParams: false,
  });

  // The servers API has no sort parameter. While an ordering is active and the list spans a few pages, every
  // page is fetched and paged here; with more, the ordering covers only the loaded page and says so.
  const total = servers?.total ?? 0;
  const perPage = servers?.perPage || 1;
  const serverPages = Math.ceil(total / perPage);
  // the board is an ordering too: its columns need every server
  const ordered = board || isOrdered(sort, group, filter);
  const allPages = pagesToFetch(total, perPage, ordered);
  const everything = useQuery({
    queryKey: [...queryKeys.user.servers.all(), showOthers, { allPages, search: debouncedSearch }],
    queryFn: () => fetchEveryServer(allPages, debouncedSearch, showOthers),
    enabled: allPages > 0,
    placeholderData: keepPreviousData,
  });
  // a failed fetch falls back to ordering the loaded page
  const clientPaged = allPages > 0 && everything.data !== undefined;
  const rows = (clientPaged ? everything.data : servers?.data) ?? [];
  const fetchingAll = allPages > 0 && everything.data === undefined && everything.isFetching;

  // servers that never rendered (another page, filtered out) still need their status, for the orderings and the
  // status filter's counts, so the list subscribes their nodes itself; core counts subscribers per node, so the
  // rows' own subscriptions share the polling
  const nodeKey = [...new Set(rows.map((server) => server.nodeUuid))].sort().join(',');
  useEffect(() => {
    if (!nodeKey) return;
    const unsubscribe = nodeKey.split(',').map((node) => subscribeToNode(node));
    return () => {
      for (const stop of unsubscribe) stop();
    };
  }, [nodeKey, subscribeToNode]);

  // the filter's counts over the servers the list holds (every page when it fetched them all, else the loaded
  // one); shallowly compared, so a stats tick re-renders only when a count moves
  const counts = useUserStore(
    useShallow((state) =>
      statusCounts(
        rows,
        board
          ? boardContext(state.serverResourceUsage, failedNodesOf(state))
          : { usage: (uuid) => state.serverResourceUsage[uuid] },
      ),
    ),
  );
  const optionCounts = filterCounts(counts, rows.length, total, !clientPaged && serverPages > 1);

  const changeView = (next: ServerListView) => {
    if (inPreview) {
      setIframeView(next);
      return;
    }
    setStoredView(next);
    store(SERVER_VIEW_STORAGE_KEY, next);
  };
  // a new ordering of every server starts on its first page
  const restart = (nextSort: Sort | null, nextGroup: GroupKey, nextFilter: StatusFilter) => {
    if (pagesToFetch(total, perPage, board || isOrdered(nextSort, nextGroup, nextFilter)) > 0) setPage(1);
  };
  const changeSort = (next: Sort | null) => {
    setSort(next);
    store(SORT_STORAGE_KEY, serializeSort(next));
    restart(next, group, filter);
  };
  const changeGroup = (next: GroupKey) => {
    if (inPreview) {
      setIframeGroup(next);
    } else {
      setStoredGroup(next);
      store(GROUP_STORAGE_KEY, next);
    }
    restart(sort, next, filter);
  };
  const changeFilter = (next: StatusFilter) => {
    setFilter(next);
    restart(sort, group, next);
  };

  const boardOrder = boardContext(usage, failedNodes);
  const order: OrderContext = board ? boardOrder : { usage: (uuid) => usage?.[uuid] };
  const matched = sortServers(filterServers(rows, filter, order), sort, order);
  const allGroups = groupServers(matched, group, sort, order);
  // a board holding every server shows them all, or its columns and their counts would be a page's
  const pages = !clientPaged ? serverPages : board ? 1 : Math.ceil(matched.length / perPage);
  const currentPage = clientPaged ? Math.min(page, Math.max(pages, 1)) : (servers?.page ?? 1);
  const groups = clientPaged && !board ? pageOfGroups(allGroups, currentPage, perPage) : allGroups;
  const visible = groups.flatMap((entry) => entry.servers);
  const pageOnly = !clientPaged && serverPages > 1 && ordered;
  // every server the list could show: those matching the filter when all pages are here, else the API's count
  const shownTotal = clientPaged ? matched.length : total;

  // Only what is on screen can be selected. A server hidden by the filter, the search or a page change is
  // dropped for good (it does not come back ticked), and the bar never counts it, even for the one render
  // before the effect prunes the state.
  const visibleIds = visible.map((server) => server.uuid);
  const visibleKey = visibleIds.join(',');
  const chosen = selected.filter((uuid) => visibleIds.includes(uuid));
  const allChosen = visible.length > 0 && chosen.length === visible.length;

  useEffect(() => {
    const keep = new Set(visibleKey.split(','));
    setSelected((prev) => (prev.every((uuid) => keep.has(uuid)) ? prev : prev.filter((uuid) => keep.has(uuid))));
  }, [visibleKey]);

  const onSelectMany = (uuids: string[], checked: boolean) =>
    setSelected((prev) => [...prev.filter((uuid) => !uuids.includes(uuid)), ...(checked ? uuids : [])]);
  const onSelect = (uuid: string) => (checked: boolean) => onSelectMany([uuid], checked);

  const loaded = !loading && !fetchingAll && rows.length > 0;
  const waiting = wantsUsage && rows.some((server) => boardOrder.place(server).note === 'waiting');
  const boardOpen = useOpenOnceKnown(board && loaded, waiting);
  // the other views only wait when they open ordered by state: rows on screen are never taken away again
  const listOpen = useOpenOnceKnown(loaded, waiting);
  // the other views may not read the usage, so there every server would count as unknown
  const seenColumns = useSeenColumns(board && boardOpen ? rows : NO_SERVERS, boardOrder.place);

  const onBulkAction = (action: z.infer<typeof serverPowerAction>) =>
    guardLive({ power: t(`common.enum.serverPowerAction.${action}`, {}) }, async () => {
      await handleBulkPowerAction(
        chosen,
        action,
        chosen.length === 1 ? visible.find((server) => server.uuid === chosen[0])?.name : undefined,
      );
      setSelected([]);
    });

  const groupHeading = (entry: ServerGroup, className: string) => (
    <SectionHeading
      key={`group:${entry.key}`}
      name={group === 'status' ? tExt(`servers.filter.${entry.key as RowStatus}`, {}) : entry.label}
      ids={entry.servers.map((server) => server.uuid)}
      selected={chosen}
      onSelect={onSelectMany}
      size={board ? 'md' : 'sm'}
      className={className}
    />
  );
  const grouped = group !== 'none';

  const cards = theme.tableStyle === 'cards';
  // the header's transparent border lines its columns up with the rows' when each row is a bordered card;
  // the table role is only there so the column headers can carry aria-sort
  const listHeader = (
    <div role='table' aria-label={tExt('servers.title', {})}>
      <div
        role='row'
        className={`nebula-touch-row ${ROW_GRID} ${cards ? 'py-2 border border-transparent' : 'py-3 border-b border-(--mantine-color-default-border)'} text-xs font-semibold tracking-wider uppercase text-(--mantine-color-dimmed)`}
      >
        <div role='columnheader'>
          <Checkbox
            checked={allChosen}
            indeterminate={chosen.length > 0 && !allChosen}
            onChange={() => setSelected(allChosen ? [] : visibleIds)}
            aria-label={tExt('servers.selectAll', {})}
          />
        </div>
        {COLUMNS.map((column) => {
          const dir = sort?.key === column ? sort.dir : null;
          return (
            <div
              key={column}
              role='columnheader'
              aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'none'}
              className={`min-w-0 ${COLUMN_CLASS[column]} ${column === 'game' ? GAME_ICON_ONLY.header : ''}`}
            >
              <button
                type='button'
                onClick={() => changeSort(nextSort(sort, column))}
                className='nebula-touch-slop inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-sm font-semibold! tracking-wider uppercase! hover:text-(--mantine-color-text) focus-visible:outline-solid! focus-visible:outline-2! focus-visible:outline-(--nebula-focus)!'
              >
                <span className='truncate'>{tExt(`servers.column.${column}`, {})}</span>
                <FontAwesomeIcon
                  icon={dir === 'asc' ? faSortUp : dir === 'desc' ? faSortDown : faSort}
                  className={dir ? 'text-(--mantine-color-text)' : 'opacity-40'}
                />
              </button>
            </div>
          );
        })}
        <div role='columnheader' />
      </div>
    </div>
  );
  const hasAvailableGroup = (uuid: string) => serverGroups.some((g) => !g.serverOrder.includes(uuid));
  const serverCard = (server: Server, variant: ServerCardStyle | 'board') => {
    const addToGroup = t('pages.account.home.tooltip.addToGroup', {});
    return (
      <ServerCard
        key={server.uuid}
        server={server}
        art={theme.eggs[server.egg.uuid]?.banner || theme.homeBanner}
        variant={variant}
        icon={theme.eggs[server.egg.uuid]?.icon}
        selected={chosen.includes(server.uuid)}
        onSelect={onSelect(server.uuid)}
        sKeyPressedRef={sKeyPressedRef}
        menuItems={
          hasAvailableGroup(server.uuid) ? (
            <Menu.Item
              leftSection={<FontAwesomeIcon icon={faPlus} />}
              onClick={() => setAddGroupModal({ server, opened: true })}
            >
              {addToGroup}
            </Menu.Item>
          ) : (
            <Tooltip label={t('pages.account.home.tooltip.noGroups', {})} innerClassName='block w-full'>
              <Menu.Item leftSection={<FontAwesomeIcon icon={faPlus} />} disabled>
                {addToGroup}
              </Menu.Item>
            </Tooltip>
          )
        }
      />
    );
  };
  // every row and heading stays a sibling, so a row that changes group moves instead of remounting
  const listRows = groups.flatMap((entry) => [
    ...(grouped
      ? [
          groupHeading(
            entry,
            cards
              ? 'px-4 pt-3 border-x border-transparent'
              : 'px-4 py-2 border-b border-(--mantine-color-default-border) bg-(--mantine-color-default-hover)',
          ),
        ]
      : []),
    ...entry.servers.map((server) => (
      <ServerRow
        key={server.uuid}
        server={server}
        art={theme.eggs[server.egg.uuid]?.banner || theme.homeBanner}
        icon={theme.eggs[server.egg.uuid]?.icon}
        card={cards}
        selected={chosen.includes(server.uuid)}
        onSelect={onSelect(server.uuid)}
        sKeyPressedRef={sKeyPressedRef}
        canAddToGroup={hasAvailableGroup(server.uuid)}
        onAddToGroup={() => setAddGroupModal({ server, opened: true })}
      />
    )),
  ]);

  return (
    <>
      <ServersHeader />

      <Group mb='md' gap='sm'>
        <TextInput
          placeholder={t('common.input.search', {})}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className='w-full md:w-62.5'
        />
        <Select
          data={STATUS_FILTERS.map((value) => {
            const { count, atLeast } = optionCounts[value];
            const label = tExt(`servers.filter.${value}`, {});
            return {
              value,
              label: tExt(atLeast ? 'servers.filterCountAtLeast' : 'servers.filterCount', { label, count }),
            };
          })}
          value={filter}
          onChange={(value) => changeFilter(STATUS_FILTERS.find((option) => option === value) ?? 'all')}
          w={180}
        />
        <Select
          data={GROUP_KEYS.filter((value) => !board || value !== 'status').map((value) => ({
            value,
            label: tExt(`serverSort.group.${value}`, {}),
          }))}
          value={group}
          onChange={(value) => changeGroup(parseGroup(value) ?? 'none')}
          aria-label={tExt('serverSort.groupBy', {})}
          w={170}
        />
        {/* in both views, so the toolbar keeps one shape; at lg the list's headers sort too, through the same state */}
        <div className='flex items-center gap-1'>
          <Select
            data={[
              { value: 'none', label: tExt('serverSort.sort.none', {}) },
              ...SORT_KEYS.map((value) => ({ value, label: tExt(`serverSort.sort.${value}`, {}) })),
            ]}
            value={sort?.key ?? 'none'}
            onChange={(value) => {
              const key = SORT_KEYS.find((option) => option === value);
              changeSort(key ? { key, dir: sort?.dir ?? 'asc' } : null);
            }}
            aria-label={tExt('serverSort.sortBy', {})}
            w={160}
          />
          <ActionIcon
            variant='default'
            size='input-sm'
            disabled={!sort}
            onClick={() => sort && changeSort({ ...sort, dir: sort.dir === 'asc' ? 'desc' : 'asc' })}
            aria-label={tExt(sort?.dir === 'desc' ? 'serverSort.descending' : 'serverSort.ascending', {})}
          >
            <FontAwesomeIcon icon={sort?.dir === 'desc' ? faArrowDownWideShort : faArrowDownShortWide} />
          </ActionIcon>
        </div>
        <SegmentedControl
          value={view}
          onChange={(value) => changeView(value as ServerListView)}
          data={offeredViews(theme.serverListView).map((value) => ({
            value,
            label: <FontAwesomeIcon icon={VIEW_ICONS[value]} aria-label={tExt(`servers.view.${value}`, {})} />,
          }))}
        />
        {/* right aligned, on the toolbar's last line when it wraps; a plain div, since Mantine's own styles beat a
            utility margin on the Switch */}
        <AdminCan action='servers.read'>
          <div className='ms-auto'>
            <Switch
              label={t('pages.account.home.tabs.allServers.page.input.showOtherUsersServers', {})}
              checked={showOthers}
              onChange={(e) => {
                setPage(1);
                setShowOthers(e.currentTarget.checked);
              }}
            />
          </div>
        </AdminCan>
      </Group>

      {loading || fetchingAll || (rows.length > 0 && !(board ? boardOpen : listOpen)) ? (
        <Spinner.Centered />
      ) : visible.length === 0 ? (
        <Text c='dimmed'>{tExt(rows.length === 0 ? 'servers.none' : 'servers.noMatch', {})}</Text>
      ) : board ? (
        <ServerBoard
          groups={groups}
          groupHeading={grouped ? (entry) => groupHeading(entry, 'px-1 pb-2') : null}
          shown={shownColumns(filter, seenColumns)}
          place={boardOrder.place}
          selected={chosen}
          onSelect={onSelectMany}
          renderCard={(server) => serverCard(server, 'board')}
        />
      ) : view === 'grid' ? (
        // headings span the whole row whatever the card style's column count, and the cards stay siblings
        <div className={GRID_CLASS[theme.serverCardStyle]}>
          {groups.flatMap((entry) => [
            ...(grouped ? [groupHeading(entry, 'col-span-full px-1 not-first:mt-2')] : []),
            ...entry.servers.map((server) => serverCard(server, theme.serverCardStyle)),
          ])}
        </div>
      ) : cards ? (
        // the 'cards' table style: every row is a card of its own under a plain header, like core's tables
        <div className={`${LIST_CLASS} flex flex-col gap-1.5`}>
          {listHeader}
          {listRows}
        </div>
      ) : (
        <Card p={0} className={`${LIST_CLASS} overflow-hidden`}>
          {listHeader}
          {listRows}
        </Card>
      )}

      {rows.length > 0 && (
        <Group justify='space-between' mt='md'>
          <div>
            <Text size='sm' c='dimmed'>
              {visible.length === shownTotal
                ? tExt('servers.showing', { count: tItem('server', visible.length) })
                : tExt('servers.showingOf', { count: visible.length, total: tItem('server', shownTotal) })}
            </Text>
            {pageOnly && (
              <Text size='xs' c='dimmed'>
                {tExt(board ? 'servers.board.pageOnly' : 'servers.pageOnly', {})}
              </Text>
            )}
          </div>
          {pages > 1 && <Pagination total={pages} value={currentPage} onChange={setPage} boundaries={1} />}
        </Group>
      )}

      <BulkPowerBar
        selectedCount={chosen.length}
        onClear={() => setSelected([])}
        onAction={onBulkAction}
        loading={bulkActionLoading}
      />

      {addGroupModal && (
        <ServerAddGroupModal
          server={addGroupModal.server}
          opened={addGroupModal.opened}
          onClose={() => setAddGroupModal((prev) => (prev ? { ...prev, opened: false } : null))}
        />
      )}
    </>
  );
}
