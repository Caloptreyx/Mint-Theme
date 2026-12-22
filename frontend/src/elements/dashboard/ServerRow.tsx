import type { RefObject } from 'react';
import type { z } from 'zod';
import { faPlus, faUsers } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { NavLink } from 'react-router';
import {
  ActionIcon,
  bytesToString,
  Card,
  Checkbox,
  Code,
  formatMilliseconds,
  mbToBytes,
  Progress,
  type serverSchema,
  Text,
  Tooltip,
  useServerStats,
  useTranslations,
} from '../../lib/core.ts';
import { useExtTranslations } from '../../translations.ts';
import { useNodeFailed } from './failedNodes.ts';
import GameIcon from './GameIcon.tsx';
import { serverPlace } from './serverBoard.ts';
import StatusBadge from './StatusBadge.tsx';

export type Server = z.infer<typeof serverSchema>;

/**
 * Shared by the header strip and every row so the columns line up. The widths are the list's own (`@container/list`,
 * LIST_CLASS): the panel's breakpoints measure the page with the sidebar in it, and in a 1024px window beside a full
 * sidebar the full table squeezed the names to nothing. From narrow to wide:
 * - under 20rem (320px phones): the checkbox, the game icon, the name, the status and the group action, closer together;
 * - phones: the same with room;
 * - 44rem: the game's name, CPU and RAM;
 * - 52rem: location and uptime;
 * - 58rem: the ID (the full table).
 * The meters put their bar under the value, so the value gets the whole track; RAM's is wider for values like
 * "811.44 MiB / 1.5 GiB". The tracks here and COLUMN_CLASS below must change together.
 */
export const ROW_GRID =
  'grid items-center grid-cols-[1.5rem_1.25rem_minmax(0,1fr)_6rem_2rem] gap-2 px-3 @min-[20rem]/list:grid-cols-[2rem_1.25rem_minmax(0,1fr)_6.5rem_2rem] @min-[20rem]/list:gap-3 @min-[20rem]/list:px-4 @min-[44rem]/list:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.4fr)_6.5rem_8rem_10.5rem_2rem] @min-[52rem]/list:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.4fr)_6.5rem_minmax(0,1fr)_8rem_10.5rem_5rem_2rem] @min-[58rem]/list:grid-cols-[2rem_6rem_minmax(0,1fr)_minmax(0,1.4fr)_6.5rem_minmax(0,1fr)_8rem_10.5rem_5rem_2rem]';

/** The element around the header strip and the rows, whose width the classes here measure. */
export const LIST_CLASS = '@container/list';

export const COLUMNS = ['id', 'game', 'name', 'status', 'location', 'cpu', 'ram', 'uptime'] as const;

/** Hides a column's header cell and its row cells at the same widths. */
export const COLUMN_CLASS: Record<(typeof COLUMNS)[number], string> = {
  id: '@max-[58rem]/list:hidden!',
  game: '',
  name: '',
  status: '',
  location: '@max-[52rem]/list:hidden!',
  cpu: '@max-[44rem]/list:hidden!',
  ram: '@max-[44rem]/list:hidden!',
  uptime: '@max-[52rem]/list:hidden!',
};

/** Where the game column is its icon alone. */
export const GAME_ICON_ONLY = { header: '@max-[44rem]/list:invisible', name: '@max-[44rem]/list:hidden!' };

const NONE = '—';

interface Props {
  server: Server;
  art?: string;
  icon?: string;
  /** The 'cards' table style: the row becomes a card of its own. */
  card: boolean;
  selected: boolean;
  onSelect: (selected: boolean) => void;
  sKeyPressedRef?: RefObject<boolean>;
  canAddToGroup?: boolean;
  onAddToGroup?: () => void;
}

export default function ServerRow({
  server,
  art,
  icon,
  card,
  selected,
  onSelect,
  sKeyPressedRef,
  canAddToGroup = false,
  onAddToGroup,
}: Props) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const stats = useServerStats(server);
  const place = serverPlace(server, stats?.state, useNodeFailed(server.nodeUuid));

  const running = place.column === 'online';
  const memoryLimit = mbToBytes(server.limits.memory);
  const percent = (used: number, limit: number) => (limit === 0 ? 0 : Math.min(100, (used / limit) * 100));

  const meter = (value: string, filled: number, className: string) => (
    <div className={`flex flex-col gap-1 min-w-0 ${className}`}>
      <Text size='sm' c='dimmed' truncate>
        {value}
      </Text>
      <Progress value={filled} size='xs' hourglass={false} withLabel={false} className='w-full' />
    </div>
  );

  // art is a sanitised URL (see normalizeTheme); it only peeks through on the right so the columns stay readable
  const backgroundImage = art
    ? `linear-gradient(90deg, var(--nebula-card) 62%, color-mix(in srgb, var(--nebula-card) 90%, transparent) 82%, color-mix(in srgb, var(--nebula-card) 80%, transparent)), url("${art}")`
    : undefined;

  const cells = (
    <>
      {/* above the name link's ::after, so ticking it never opens the server */}
      <div className='relative z-1'>
        <Checkbox
          checked={selected}
          onChange={(e) => onSelect(e.currentTarget.checked)}
          aria-label={tExt('servers.select', { name: server.name })}
        />
      </div>

      <Code className={COLUMN_CLASS.id}>{server.uuidShort}</Code>

      <div className='flex items-center gap-2 min-w-0'>
        <GameIcon
          server={server}
          icon={icon}
          className='size-4 rounded-sm text-[0.625rem]'
          letters={1}
          glyph='bare'
          glyphClassName='text-(--mantine-color-dimmed)'
        />
        <Text size='sm' c='dimmed' truncate className={GAME_ICON_ONLY.name}>
          {server.egg.name}
        </Text>
      </div>

      {/* a real link whose ::after covers the row: middle click and the keyboard work like any link */}
      <div className='flex min-w-0 items-center gap-1.5'>
        <NavLink
          to={`/server/${server.uuidShort}`}
          onClick={(e) => {
            if (sKeyPressedRef?.current) {
              e.preventDefault();
              e.stopPropagation();
              onSelect(!selected);
            }
          }}
          className='min-w-0 rounded-sm after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-(--nebula-focus)'
        >
          <Text fw={600} truncate>
            {server.name}
          </Text>
        </NavLink>
        {!server.isOwner && (
          <Tooltip label={t('pages.account.home.tooltip.foreign', {})}>
            <span
              className='relative z-1 inline-flex shrink-0 items-center text-(--mantine-color-yellow-filled)'
              aria-label={t('pages.account.home.tooltip.foreign', {})}
            >
              <FontAwesomeIcon icon={faUsers} size='xs' />
            </span>
          </Tooltip>
        )}
      </div>

      <StatusBadge server={server} place={place} state={stats?.state} size='sm' className='max-w-full' />

      <Text size='sm' c='dimmed' truncate className={COLUMN_CLASS.location}>
        {server.locationName}
      </Text>

      {meter(
        `${running ? `${(stats?.cpuAbsolute ?? 0).toFixed(0)}%` : NONE} / ${server.limits.cpu ? `${server.limits.cpu}%` : '∞'}`,
        running ? percent(stats?.cpuAbsolute ?? 0, server.limits.cpu) : 0,
        COLUMN_CLASS.cpu,
      )}

      {meter(
        `${running ? bytesToString(stats?.memoryBytes ?? 0) : NONE} / ${memoryLimit ? bytesToString(memoryLimit) : '∞'}`,
        running ? percent(stats?.memoryBytes ?? 0, memoryLimit) : 0,
        COLUMN_CLASS.ram,
      )}

      <Text size='sm' c='dimmed' className={COLUMN_CLASS.uptime}>
        {running && stats?.uptime ? formatMilliseconds(stats.uptime, true, false) : NONE}
      </Text>

      <div className='relative z-1 flex justify-end'>
        <Tooltip
          label={
            canAddToGroup
              ? t('pages.account.home.tooltip.addToGroup', {})
              : t('pages.account.home.tooltip.noGroups', {})
          }
        >
          <ActionIcon
            variant='subtle'
            color='gray'
            size='sm'
            disabled={!canAddToGroup}
            aria-label={
              canAddToGroup
                ? t('pages.account.home.tooltip.addToGroup', {})
                : t('pages.account.home.tooltip.noGroups', {})
            }
            onClick={onAddToGroup}
          >
            <FontAwesomeIcon icon={faPlus} className='size-3.5' />
          </ActionIcon>
        </Tooltip>
      </div>
    </>
  );

  // a Card keeps the row in step with the theme's blocks (opacity, glass, border); Mantine makes it a flex box
  return card ? (
    <Card
      py='sm'
      hoverable
      style={{ backgroundImage }}
      className={`${ROW_GRID} grid! px-3! @min-[20rem]/list:px-4! relative bg-cover bg-right ${selected ? 'outline-2! -outline-offset-1! outline-(--mantine-color-blue-filled)!' : ''}`}
    >
      {cells}
    </Card>
  ) : (
    <div
      style={{ backgroundImage }}
      className={`${ROW_GRID} relative py-3 bg-cover bg-right border-b border-(--mantine-color-default-border) last:border-b-0 transition-colors hover:bg-white/2 light:hover:bg-black/2`}
    >
      {cells}
    </div>
  );
}
