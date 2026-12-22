import { faCode, faCopy, faExternalLink, faTerminal } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button as MantineButton, RingProgress } from '@mantine/core';
import { useShallow } from 'zustand/react/shallow';
import { useNebulaTheme } from '../../lib/apply.ts';
import {
  Button,
  bytesToString,
  Card,
  formatAllocation,
  mbToBytes,
  ServerCan,
  SocketRequest,
  TitleCard,
  Tooltip,
  useAuth,
  useServerStore,
  useTranslations,
} from '../../lib/core.ts';
import { shownAddress, useRedactAddresses } from '../../lib/redact.ts';
import { useExtTranslations } from '../../translations.ts';
import CopyValue from '../page/CopyValue.tsx';
import { guardLive } from '../page/LiveGuard.tsx';
import { Row, useResourceSeed, type WidgetProps } from './ConsoleWidgets.tsx';
import { snippetCommands } from './quickCommands.ts';

const NONE = '--';

/** One ring: filled to the share of its limit (empty without one), amber from 70% and red from 90%. */
function Gauge(props: { label: string; value: string; used: number | null; limit: number; limitLabel: string }) {
  const { label, value, used, limit, limitLabel } = props;
  const { t } = useTranslations();
  const percent = used !== null && limit > 0 ? Math.min(100, (used / limit) * 100) : null;
  const color = percent === null ? 'gray' : percent >= 90 ? 'red' : percent >= 70 ? 'yellow' : 'blue';

  return (
    <div className='flex min-w-0 flex-col items-center gap-1 text-center'>
      <RingProgress
        size={84}
        thickness={8}
        roundCaps
        sections={percent ? [{ value: percent, color }] : []}
        label={
          <span className='block text-center text-sm font-semibold tabular-nums'>
            {percent === null ? NONE : `${Math.round(percent)}%`}
          </span>
        }
      />
      <span className='text-xs font-medium'>{label}</span>
      <span className='max-w-full truncate text-xs text-(--mantine-color-dimmed) tabular-nums'>
        {value} / {limit > 0 ? limitLabel : t('common.unlimited', {})}
      </span>
    </div>
  );
}

/**
 * Ring meters for CPU, memory and disk against the server's limits, from core's live stats; until the first stats
 * arrive (the store says offline meanwhile), from the last second of resource history when the page has one.
 */
export function GaugesWidget({ className }: WidgetProps) {
  const { t } = useTranslations();
  const { server, stats, state } = useServerStore(
    useShallow((s) => ({ server: s.server, stats: s.stats, state: s.state })),
  );
  const seed = useResourceSeed();
  const early = !stats && seed !== null;
  const offline = state === 'offline' && server.status !== 'installing' && !early;
  const cpu = early ? (seed.cpu ?? 0) : stats?.cpuAbsolute || 0;
  const memory = early ? (seed.memory ?? 0) : stats?.memoryBytes || 0;
  const disk = early ? (seed.disk ?? 0) : stats?.diskBytes || 0;

  return (
    <Card className={className}>
      <div className='grid grid-cols-3 gap-2'>
        <Gauge
          label={t('common.stat.cpuLoad', {})}
          value={offline ? NONE : `${cpu.toFixed(1)}%`}
          used={offline ? null : cpu}
          limit={server.limits.cpu}
          limitLabel={`${server.limits.cpu}%`}
        />
        <Gauge
          label={t('common.stat.memoryLoad', {})}
          value={offline ? NONE : bytesToString(memory)}
          used={offline ? null : memory}
          limit={mbToBytes(server.limits.memory)}
          limitLabel={bytesToString(mbToBytes(server.limits.memory))}
        />
        <Gauge
          label={t('common.stat.diskUsage', {})}
          value={bytesToString(disk)}
          used={disk}
          limit={mbToBytes(server.limits.disk)}
          limitLabel={bytesToString(mbToBytes(server.limits.disk))}
        />
      </div>
    </Card>
  );
}

/**
 * The theme's quick commands, then the visitor's own command snippets for this server's egg (core's server store
 * list, `snippetCommands`), as buttons sent over the server's websocket like core's console input, for the users core
 * gives that input (`control.console`) and only while it would be enabled. Nothing while both lists are empty.
 */
export function CommandsWidget({ placement, className }: WidgetProps) {
  const { t } = useExtTranslations();
  const { consoleCommands } = useNebulaTheme();
  const { socketInstance, socketConnected, state, snippets, egg } = useServerStore(
    useShallow((s) => ({
      socketInstance: s.socketInstance,
      socketConnected: s.socketConnected,
      state: s.state,
      snippets: s.commandSnippets,
      // core's own snippet query reads it as `server.egg?.uuid` too: the store's server is empty until it loads
      egg: s.server.egg?.uuid ?? '',
    })),
  );
  const mine = snippetCommands(snippets, egg, consoleCommands);
  if (consoleCommands.length === 0 && mine.length === 0) return null;
  const disabled = !socketConnected || state === 'offline';
  const list = placement === 'row' ? 'flex flex-wrap gap-2' : 'grid gap-2';
  const heading = 'mb-2 block text-xs font-semibold uppercase tracking-wider text-(--mantine-color-dimmed)';
  const send = (command: string) =>
    guardLive({ command }, () => socketInstance?.send(SocketRequest.SEND_COMMAND, command));

  return (
    <ServerCan action='control.console'>
      <Card className={className} p='sm'>
        {consoleCommands.length > 0 && (
          <>
            <span className={heading}>{t('console.commands', {})}</span>
            <div className={list}>
              {consoleCommands.map(({ label, command }, index) => (
                // the operator's list, only changed in the theme editor; labels may repeat
                <Tooltip key={index} label={command}>
                  <Button
                    variant='light'
                    size='xs'
                    className='nebula-touch-target'
                    disabled={disabled}
                    leftSection={<FontAwesomeIcon icon={faTerminal} />}
                    onClick={() => send(command)}
                  >
                    {label}
                  </Button>
                </Tooltip>
              ))}
            </div>
          </>
        )}
        {mine.length > 0 && (
          <div
            className={
              consoleCommands.length > 0 ? 'mt-3 border-t border-(--mantine-color-default-border) pt-3' : undefined
            }
          >
            <span className={heading}>{t('console.snippets', {})}</span>
            <div className={list}>
              {mine.map(({ key, label, command }) => (
                // a snippet's command runs up to 1024 characters, so its tooltip wraps
                <Tooltip key={key} label={command} multiline maw={360} className='break-words leading-snug!'>
                  <Button
                    variant='default'
                    size='xs'
                    className='nebula-touch-target'
                    disabled={disabled}
                    leftSection={<FontAwesomeIcon icon={faCode} />}
                    onClick={() => send(command)}
                  >
                    {label}
                  </Button>
                </Tooltip>
              ))}
            </div>
          </div>
        )}
      </Card>
    </ServerCan>
  );
}

/** The allocation and the SFTP details with copy buttons and an `sftp://` link; addresses masked like the other cards. */
export function ConnectWidget({ className }: WidgetProps) {
  const { t } = useExtTranslations();
  const { t: core } = useTranslations();
  const server = useServerStore((s) => s.server);
  const { user } = useAuth();
  const redact = useRedactAddresses();

  const address = server.allocation
    ? formatAllocation(server.allocation, server.egg.separatePort)
    : core('common.server.noAllocation', {});
  const username = `${user?.username ?? ''}.${server.uuidShort}`;
  const copy = <FontAwesomeIcon icon={faCopy} className='ml-1.5 text-xs text-(--mantine-color-dimmed)' />;

  return (
    <div className={className}>
      <TitleCard title={t('console.connect', {})}>
        <Row label={t('home.address', {})}>
          <CopyValue content={address} enabled={!!server.allocation}>
            {server.allocation ? shownAddress(address, redact) : address}
            {server.allocation && copy}
          </CopyValue>
        </Row>
        <Row label={core('common.form.host', {})}>
          <CopyValue content={server.sftpHost}>
            {shownAddress(server.sftpHost, redact)}
            {copy}
          </CopyValue>
        </Row>
        <Row label={core('common.form.port', {})}>
          <CopyValue content={String(server.sftpPort)}>
            <span className='tabular-nums'>{server.sftpPort}</span>
            {copy}
          </CopyValue>
        </Row>
        <Row label={core('common.form.username', {})}>
          <CopyValue content={username}>
            {username}
            {copy}
          </CopyValue>
        </Row>
        <MantineButton
          component='a'
          href={`sftp://${username}@${server.sftpHost}:${server.sftpPort}`}
          variant='light'
          fullWidth
          mt='sm'
          leftSection={<FontAwesomeIcon icon={faExternalLink} />}
        >
          {core('pages.server.files.modal.sftpDetails.launch', {})}
        </MantineButton>
      </TitleCard>
    </div>
  );
}
