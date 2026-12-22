import {
  faClock,
  faEllipsisVertical,
  faHardDrive,
  faLocationDot,
  faMemory,
  faMicrochip,
  faPlay,
  faRotateRight,
  faSkull,
  faStop,
  faUsers,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { type MouseEvent, type ReactNode, type RefObject, useEffect, useState } from 'react';
import { NavLink } from 'react-router';
import type { ServerCardStyle } from '../../lib/theme.ts';
import type { Server } from './ServerRow.tsx';
import {
  ActionIcon,
  bytesToString,
  Card,
  Checkbox,
  ConfirmationModal,
  CopyOnClick,
  formatAllocation,
  formatMilliseconds,
  Group,
  Menu,
  mbToBytes,
  Text,
  Title,
  Tooltip,
  useAuth,
  useServerStats,
  useTranslations,
} from '../../lib/core.ts';
import { shownAddress, useRedactAddresses } from '../../lib/redact.ts';
import { useExtTranslations } from '../../translations.ts';
import { guardLive } from '../page/LiveGuard.tsx';
import { useNodeFailed } from './failedNodes.ts';
import GameIcon from './GameIcon.tsx';
import { serverPlace } from './serverBoard.ts';
import { usageShare } from './serverUsage.ts';
import StateNoteText from './StateNoteText.tsx';
import StatusBadge from './StatusBadge.tsx';
import UsageMeter from './UsageMeter.tsx';
import { usePowerUndo } from './usePowerUndo.ts';

const SHADE = 'var(--nebula-card)';

/**
 * The servers grid for each card style. The breakpoints are container queries on the page content, so a
 * phone gets one column of everything; linear cards are rows and compact ones fit the most per line.
 */
export const GRID_CLASS: Record<ServerCardStyle, string> = {
  default: 'gap-4 grid md:grid-cols-2',
  banner: 'gap-4 grid md:grid-cols-2',
  flat: 'gap-4 grid md:grid-cols-2',
  linear: 'gap-2 grid grid-cols-1',
  minimal: 'gap-3 grid sm:grid-cols-2 xl:grid-cols-3',
  compact: 'gap-2 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  detailed: 'gap-4 grid md:grid-cols-2 xl:grid-cols-3',
};

interface Props {
  server: Server;
  art?: string;
  icon?: string;
  /** A grid card style, or the narrow card of the board's columns. */
  variant: ServerCardStyle | 'board';
  selected: boolean;
  onSelect: (selected: boolean) => void;
  sKeyPressedRef?: RefObject<boolean>;
  /** Menu items after the power actions (e.g. Add to group or Remove from group); the menu shows for them alone too. */
  menuItems?: ReactNode;
}

export default function ServerCard({
  server,
  art,
  icon,
  variant,
  selected,
  onSelect,
  sKeyPressedRef,
  menuItems,
}: Props) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const { user } = useAuth();
  const stats = useServerStats(server);
  const nodeFailed = useNodeFailed(server.nodeUuid);
  const redact = useRedactAddresses();
  const { handleBulkPowerAction, bulkActionLoading } = usePowerUndo();
  const [confirmKill, setConfirmKill] = useState(false);

  const state = stats?.state;
  // a server that stopped on its own needs no kill, so the confirmation closes instead of sending one
  useEffect(() => {
    if (state !== 'stopping') setConfirmKill(false);
  }, [state]);
  const running = state === 'running';
  const memoryLimit = server.limits.memory ? bytesToString(mbToBytes(server.limits.memory)) : t('common.unlimited', {});
  const diskLimit = server.limits.disk ? bytesToString(mbToBytes(server.limits.disk)) : t('common.unlimited', {});
  const allocation = server.allocation ? formatAllocation(server.allocation, server.egg.separatePort) : null;
  // core's "Hide server addresses" masks what is shown; the copy button still copies the real address
  const address = allocation ? shownAddress(allocation, redact) : t('common.server.noAllocation', {});

  const statList: [string, string, IconDefinition][] = [
    [
      tExt('servers.column.memory', {}),
      running ? `${bytesToString(stats?.memoryBytes ?? 0)} / ${memoryLimit}` : memoryLimit,
      faMemory,
    ],
    [tExt('servers.cpu', {}), running ? `${(stats?.cpuAbsolute ?? 0).toFixed(2)}%` : '--', faMicrochip],
    [tExt('servers.disk', {}), `${bytesToString(stats?.diskBytes ?? 0)} / ${diskLimit}`, faHardDrive],
  ];

  // narrower cards wrap a long value such as "1.23 GiB / 16.00 GiB" at its spaces instead of cutting it
  const stat = (label: string, value: string, valueClass = 'truncate max-xl:whitespace-normal') => (
    <div key={label} className='min-w-0'>
      <Text size='xs' c='dimmed'>
        {label}
      </Text>
      <Text size='sm' className={valueClass}>
        {value}
      </Text>
    </div>
  );

  // icons stand in for the labels (kept as their titles, for screen readers) so the line fits a phone; short
  // values such as the CPU load stay whole and the long "used / limit" ones give way
  const statLine = (
    <div className='flex min-w-0 gap-3 whitespace-nowrap text-xs text-(--mantine-color-dimmed)'>
      {statList.map(([name, value, icon]) => (
        <span key={name} className={value.length <= 8 ? 'shrink-0' : 'truncate'}>
          <FontAwesomeIcon icon={icon} title={name} className='mr-1' />
          <span className='text-(--mantine-color-text)'>{value}</span>
        </span>
      ))}
    </div>
  );

  // the whole card is the link, so the focus ring goes round the card, not the name
  const outline = selected
    ? 'outline-2! -outline-offset-1! outline-(--mantine-color-blue-filled)!'
    : 'has-[a:focus-visible]:outline-solid! has-[a:focus-visible]:outline-2! has-[a:focus-visible]:outline-offset-2! has-[a:focus-visible]:outline-(--nebula-focus)!';
  const to = `/server/${server.uuidShort}`;

  // outside the link and above its ::after, like the menu and the copy button, so using it never navigates
  const checkbox = (
    <Checkbox
      checked={selected}
      onChange={(e) => onSelect(e.currentTarget.checked)}
      aria-label={tExt('servers.select', { name: server.name })}
    />
  );

  const badge = (size: 'xs' | 'sm') => <StatusBadge server={server} state={state} size={size} />;

  // the same checks as core's server list (ServerItem): the user's or their role's control permissions, no power
  // while the panel or the node is busy with the server, and each action only where it makes sense
  const permissions = [...server.permissions, ...(user?.role?.serverPermissions ?? [])];
  const can = (permission: string) => permissions.includes('*') || permissions.includes(permission);
  const blocked =
    !!server.status ||
    server.isSuspended ||
    server.isTransferring ||
    server.nodeMaintenanceEnabled ||
    bulkActionLoading !== null;
  const canStart = can('control.start');
  const canRestart = can('control.restart');
  const canStop = can('control.stop');

  const canPower = canStart || canRestart || canStop;
  const powerMenu = (canPower || !!menuItems) && (
    <>
      <Menu>
        <Menu.Target>
          <ActionIcon variant='subtle' color='gray' aria-label={tExt('servers.actions', {})}>
            <FontAwesomeIcon icon={faEllipsisVertical} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {canStart && (
            <Menu.Item
              leftSection={<FontAwesomeIcon icon={faPlay} />}
              disabled={blocked || state !== 'offline'}
              onClick={() =>
                guardLive({ power: t('common.enum.serverPowerAction.start', {}) }, () =>
                  handleBulkPowerAction([server.uuid], 'start'),
                )
              }
            >
              {t('common.enum.serverPowerAction.start', {})}
            </Menu.Item>
          )}
          {canRestart && (
            <Menu.Item
              leftSection={<FontAwesomeIcon icon={faRotateRight} />}
              disabled={blocked || !state}
              onClick={() =>
                guardLive({ power: t('common.enum.serverPowerAction.restart', {}) }, () =>
                  handleBulkPowerAction([server.uuid], 'restart', server.name),
                )
              }
            >
              {t('common.enum.serverPowerAction.restart', {})}
            </Menu.Item>
          )}
          {canStop && (
            <Menu.Item
              leftSection={<FontAwesomeIcon icon={faStop} />}
              disabled={blocked || !state || state === 'offline'}
              onClick={() =>
                guardLive({ power: t('common.enum.serverPowerAction.stop', {}) }, () =>
                  handleBulkPowerAction([server.uuid], 'stop', server.name),
                )
              }
            >
              {t('common.enum.serverPowerAction.stop', {})}
            </Menu.Item>
          )}
          {canStop && state === 'stopping' && (
            <Menu.Item
              color='red'
              leftSection={<FontAwesomeIcon icon={faSkull} />}
              disabled={blocked}
              onClick={() => setConfirmKill(true)}
            >
              {t('common.enum.serverPowerAction.kill', {})}
            </Menu.Item>
          )}
          {canPower && menuItems && <Menu.Divider />}
          {menuItems}
        </Menu.Dropdown>
      </Menu>
      <ConfirmationModal
        opened={confirmKill}
        onClose={() => setConfirmKill(false)}
        title={t('pages.server.console.power.modal.forceStop.title', {})}
        confirm={t('common.button.continue', {})}
        onConfirmed={() => {
          setConfirmKill(false);
          return handleBulkPowerAction([server.uuid], 'kill');
        }}
      >
        {t('pages.server.console.power.modal.forceStop.content', {}).md()}
      </ConfirmationModal>
    </>
  );

  const actions = (
    <Group gap='xs' wrap='nowrap' className='relative z-1 shrink-0'>
      {badge('sm')}
      {powerMenu}
    </Group>
  );

  const copyAddress = (
    <CopyOnClick
      content={allocation ?? ''}
      enabled={!!allocation}
      className={`relative z-1 max-w-full text-left! ${variant === 'detailed' ? 'nebula-touch-slop' : ''}`}
    >
      <Text size='sm' c='dimmed' truncate>
        {address}
      </Text>
    </CopyOnClick>
  );

  const foreignBadge = !server.isOwner && (
    <Tooltip label={t('pages.account.home.tooltip.foreign', {})}>
      <span
        className='relative z-1 inline-flex shrink-0 items-center text-(--mantine-color-yellow-filled)'
        aria-label={t('pages.account.home.tooltip.foreign', {})}
      >
        <FontAwesomeIcon icon={faUsers} size='xs' />
      </span>
    </Tooltip>
  );

  const names = (
    <>
      <div className='flex min-w-0 items-center gap-1.5'>
        <Text fw={600} truncate>
          {server.name}
        </Text>
        {foreignBadge}
      </div>
      <Text size='xs' c='dimmed' truncate>
        {server.egg.name}
      </Text>
    </>
  );

  const handleLinkClick = (e: MouseEvent) => {
    if (sKeyPressedRef?.current) {
      e.preventDefault();
      e.stopPropagation();
      onSelect(!selected);
    }
  };

  // the link's ::after covers the whole card; the checkbox, the menu and the copy button sit above it
  const link = (className: string, children: React.ReactNode) => (
    <NavLink
      to={to}
      onClick={handleLinkClick}
      className={`min-w-0 outline-none after:absolute after:inset-0 ${className}`}
    >
      {children}
    </NavLink>
  );

  if (variant === 'board') {
    // the column says the state, so the card adds only what the column does not: which change, what failed, why unknown
    const { column, note } = serverPlace(server, state, nodeFailed);
    const quick: [string, string, IconDefinition][] =
      column === 'online'
        ? [
            [tExt('servers.cpu', {}), `${(stats?.cpuAbsolute ?? 0).toFixed(0)}%`, faMicrochip],
            [tExt('servers.column.memory', {}), bytesToString(stats?.memoryBytes ?? 0), faMemory],
          ]
        : [];
    return (
      <Card p='sm' hoverable className={`relative gap-1.5 ${outline}`}>
        <div className='flex items-start gap-2'>
          <div className='relative z-1 shrink-0 pt-0.5'>{checkbox}</div>
          <div className='flex min-w-0 flex-1 items-start gap-1.5'>
            {link(
              '',
              <Text size='sm' fw={600} className='line-clamp-2 wrap-anywhere'>
                {server.name}
              </Text>,
            )}
            {foreignBadge}
          </div>
          {/* taller than the name, on touch more so: it reaches into the card's padding instead of pushing lines down */}
          <div className='relative z-1 -my-1 -me-1 shrink-0 pointer-coarse:-my-2.5'>{powerMenu}</div>
        </div>
        <div className='flex min-w-0 items-center gap-1.5'>
          <GameIcon
            server={server}
            icon={icon}
            className='size-4 rounded-sm text-[0.625rem]'
            letters={1}
            glyph='bare'
            glyphClassName='text-(--mantine-color-dimmed)'
          />
          <Text size='xs' c='dimmed' truncate>
            {server.egg.name} · {server.nodeName}
          </Text>
        </div>
        {/* the line is there in every state, empty or not, so a card that moves keeps its height */}
        <div className='flex h-5 min-w-0 items-center gap-3 text-xs tabular-nums'>
          {note ? (
            <StateNoteText note={note} />
          ) : column === 'changing' || server.status ? (
            badge('xs')
          ) : (
            quick.map(([name, value, glyph]) => (
              <span key={name} className='truncate'>
                <FontAwesomeIcon icon={glyph} title={name} className='me-1.5 text-(--mantine-color-dimmed)' />
                {value}
              </span>
            ))
          )}
        </div>
      </Card>
    );
  }

  if (variant === 'detailed') {
    const { note } = serverPlace(server, state, nodeFailed);
    // values core kept from before the node stopped answering are not the server's any more
    const reported = note === 'unreachable' ? null : stats;
    // a starting or stopping server uses its resources too; a stopped one still uses its disk
    const live = reported && reported.state !== 'offline' ? reported : null;
    const { cpu, memory, disk } = server.limits;
    const unlimited = t('common.unlimited', {});
    return (
      <Card p='md' hoverable className={`relative gap-4 ${outline}`}>
        <div className='flex items-center gap-3 max-sm:gap-2'>
          <div className='relative z-1 shrink-0'>{checkbox}</div>
          {link(
            'flex-1',
            <Group gap='sm' wrap='nowrap' className='max-sm:gap-2!'>
              <GameIcon server={server} icon={icon} art={art} className='size-10 shrink-0 rounded-md max-sm:size-8' />
              <div className='min-w-0'>{names}</div>
            </Group>,
          )}
          <div className='relative z-1 shrink-0'>{powerMenu}</div>
        </div>
        <div className='flex min-w-0 items-center justify-between gap-3'>
          <StatusBadge server={server} state={reported?.state} size='sm' className='shrink-0' />
          {note ? (
            <StateNoteText note={note} />
          ) : live?.uptime ? (
            <span className='truncate text-xs text-(--mantine-color-dimmed)'>
              <FontAwesomeIcon icon={faClock} title={tExt('servers.column.uptime', {})} className='me-1.5' />
              {formatMilliseconds(live.uptime, true, false)}
            </span>
          ) : null}
        </div>
        <div className='flex flex-col gap-3'>
          <UsageMeter
            label={tExt('servers.cpu', {})}
            icon={faMicrochip}
            used={live && `${live.cpuAbsolute.toFixed(1)}%`}
            limit={cpu ? `${cpu}%` : unlimited}
            share={live && usageShare(live.cpuAbsolute, cpu)}
            unlimited={!cpu}
          />
          <UsageMeter
            label={tExt('servers.column.memory', {})}
            icon={faMemory}
            used={live && bytesToString(live.memoryBytes)}
            limit={memoryLimit}
            share={live && usageShare(live.memoryBytes, mbToBytes(memory))}
            unlimited={!memory}
          />
          <UsageMeter
            label={tExt('servers.disk', {})}
            icon={faHardDrive}
            used={reported && bytesToString(reported.diskBytes)}
            limit={diskLimit}
            share={reported && usageShare(reported.diskBytes, mbToBytes(disk))}
            unlimited={!disk}
          />
        </div>
        <div className='mt-auto flex min-w-0 items-center justify-between gap-x-3 gap-y-1 border-t border-(--mantine-color-default-border) pt-3 max-sm:flex-wrap'>
          {/* a long address or location shortens, the location first; phones give the address a line of its own instead */}
          <Text size='sm' c='dimmed' truncate className='shrink-4'>
            <FontAwesomeIcon icon={faLocationDot} title={tExt('servers.column.location', {})} className='me-1.5' />
            {server.locationName} · {server.nodeName}
          </Text>
          <div className='flex min-w-0'>{copyAddress}</div>
        </div>
      </Card>
    );
  }

  if (variant === 'banner') {
    // the art gets a strip of its own, without a scrim; the name sits under it
    const strip = art
      ? `url("${art}")`
      : `linear-gradient(120deg, color-mix(in srgb, var(--mantine-color-blue-filled) 70%, ${SHADE}), color-mix(in srgb, var(--nebula-highlight) 40%, ${SHADE}))`;
    return (
      <Card p={0} hoverable className={`relative overflow-hidden ${outline}`}>
        <div className='absolute top-3 left-3 z-1'>{checkbox}</div>
        <div
          className='h-24 shrink-0 bg-cover bg-center border-b border-(--mantine-color-default-border)'
          style={{ backgroundImage: strip }}
        />
        <div className='flex items-center justify-between gap-3 px-4 pt-3'>
          {link(
            '',
            <Group gap='sm' wrap='nowrap'>
              <GameIcon server={server} icon={icon} className='size-9 rounded-md' />
              <div className='min-w-0'>
                <div className='flex min-w-0 items-center gap-1.5'>
                  <Title order={4} className='truncate!'>
                    {server.name}
                  </Title>
                  {foreignBadge}
                </div>
                <Text size='xs' c='dimmed' truncate>
                  {server.egg.name}
                </Text>
              </div>
            </Group>,
          )}
          {actions}
        </div>
        <div className='grid grid-cols-3 gap-3 px-4 pt-3'>{statList.map(([name, value]) => stat(name, value))}</div>
        <div className='px-4 pt-2 pb-3'>{copyAddress}</div>
      </Card>
    );
  }

  if (variant === 'flat') {
    return (
      <Card p='md' hoverable withBorder={false} className={`relative ${outline}`}>
        <div className='flex items-center gap-3'>
          <div className='relative z-1 shrink-0'>{checkbox}</div>
          {link(
            'flex-1',
            <Group gap='sm' wrap='nowrap'>
              <GameIcon server={server} icon={icon} art={art} className='size-10 rounded-md' />
              <div className='min-w-0'>{names}</div>
            </Group>,
          )}
          {actions}
        </div>
        <div className='mt-3 grid grid-cols-3 gap-2'>
          {statList.map(([name, value]) => (
            <div key={name} className='min-w-0 rounded-(--mantine-radius-sm) bg-(--mantine-color-text)/5 px-2.5 py-1.5'>
              <Text size='xs' c='dimmed' truncate>
                {name}
              </Text>
              <Text size='sm' className='truncate max-xl:whitespace-normal'>
                {value}
              </Text>
            </div>
          ))}
        </div>
        <div className='mt-2'>{copyAddress}</div>
      </Card>
    );
  }

  if (variant === 'linear') {
    // one row per server: the art peeks through on the right, behind the stats, like the list view
    const backgroundImage = art
      ? `linear-gradient(90deg, ${SHADE} 55%, color-mix(in srgb, ${SHADE} 85%, transparent) 78%, color-mix(in srgb, ${SHADE} 65%, transparent)), url("${art}")`
      : undefined;
    return (
      <Card p={0} hoverable className={`relative overflow-hidden ${outline}`}>
        <div
          className='flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 bg-cover bg-right'
          style={{ backgroundImage }}
        >
          <div className='relative z-1 shrink-0'>{checkbox}</div>
          {link(
            'flex-1',
            <Group gap='sm' wrap='nowrap'>
              <GameIcon server={server} icon={icon} className='size-9 rounded-md' />
              <div className='min-w-0'>{names}</div>
            </Group>,
          )}
          {/* fixed widths from here on, so the columns line up from row to row whatever the name and status */}
          <div className='shrink-0 lg:w-28'>{badge('sm')}</div>
          <div className='w-44 shrink-0 max-xl:hidden'>{copyAddress}</div>
          <div className='grid shrink-0 grid-cols-[11rem_6rem_11rem] gap-3 max-lg:hidden'>
            {statList.map(([name, value]) => stat(name, value, 'truncate!'))}
          </div>
          <div className='relative z-1 shrink-0'>{powerMenu}</div>
          {/* narrower pages lose the stat columns, so the stats wrap onto a line of their own under the name */}
          <div className='min-w-0 basis-full pl-8 lg:hidden'>{statLine}</div>
        </div>
      </Card>
    );
  }

  if (variant === 'minimal') {
    return (
      <Card p='md' hoverable className={`relative ${outline}`}>
        <div className='flex items-center gap-3'>
          <div className='relative z-1 shrink-0'>{checkbox}</div>
          {link(
            'flex flex-1 items-center gap-2',
            <>
              <GameIcon server={server} icon={icon} art={art} className='size-6 rounded-md text-xs' />
              <Text fw={600} truncate>
                {server.name}
              </Text>
              {foreignBadge}
            </>,
          )}
          {actions}
        </div>
        <div className='mt-2'>{statLine}</div>
      </Card>
    );
  }

  if (variant === 'compact') {
    return (
      <Card p='xs' hoverable className={`relative ${outline}`}>
        <div className='flex items-center gap-2'>
          <div className='relative z-1 shrink-0'>{checkbox}</div>
          <GameIcon server={server} icon={icon} art={art} className='size-8 rounded-md text-sm' />
          <div className='flex min-w-0 flex-1 flex-col items-start gap-0.5'>
            {link(
              'max-w-full',
              <div className='flex max-w-full items-center gap-1'>
                <Text size='sm' fw={600} truncate>
                  {server.name}
                </Text>
                {foreignBadge}
              </div>,
            )}
            {badge('xs')}
          </div>
          <div className='relative z-1 shrink-0'>{powerMenu}</div>
        </div>
      </Card>
    );
  }

  // art is a sanitised URL (see normalizeTheme); the scrim keeps the name readable on any picture
  const backgroundImage = art
    ? `linear-gradient(0deg, ${SHADE}, color-mix(in srgb, ${SHADE} 45%, transparent) 60%, color-mix(in srgb, ${SHADE} 25%, transparent)), url("${art}")`
    : `linear-gradient(120deg, color-mix(in srgb, var(--mantine-color-blue-filled) 26%, ${SHADE}), ${SHADE} 75%)`;

  return (
    <Card p={0} hoverable className={`relative overflow-hidden ${outline}`}>
      <div className='absolute top-3 left-3 z-1'>{checkbox}</div>
      <div className='flex items-end justify-between gap-3 p-4 min-h-32 bg-cover bg-center' style={{ backgroundImage }}>
        <NavLink to={to} onClick={handleLinkClick} className='min-w-0 after:absolute after:inset-0'>
          <Group gap='xs' wrap='nowrap'>
            <GameIcon
              server={server}
              icon={icon}
              className='size-8 rounded-md text-sm'
              glyph='bare'
              glyphClassName='text-(--mantine-color-dimmed)'
            />
            <div className='min-w-0'>
              <div className='flex min-w-0 items-center gap-1.5'>
                <Title order={4} className='truncate'>
                  {server.name}
                </Title>
                {foreignBadge}
              </div>
              <Text size='xs' c='dimmed' truncate>
                {server.egg.name}
              </Text>
            </div>
          </Group>
        </NavLink>

        <Group gap='xs' wrap='nowrap' className='relative z-1'>
          {badge('sm')}
          {powerMenu}
        </Group>
      </div>

      <div className='grid grid-cols-3 gap-3 px-4 py-3 border-t border-(--mantine-color-default-border)'>
        {statList.map(([name, value]) => stat(name, value))}
      </div>

      <div className='px-4 pb-3'>
        <CopyOnClick content={allocation ?? ''} enabled={!!allocation} className='relative z-1'>
          <Text size='sm' c='dimmed' truncate>
            {address}
          </Text>
        </CopyOnClick>
      </div>
    </Card>
  );
}
