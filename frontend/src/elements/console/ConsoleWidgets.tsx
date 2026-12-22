import {
  faClock,
  faClockRotateLeft,
  faCloudArrowDown,
  faCloudArrowUp,
  faCloudDownload,
  faCopy,
  faHardDrive,
  faMemory,
  faMicrochip,
  faPowerOff,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import type { ChartHeight, ConsoleWidget } from '../../lib/theme.ts';
import { useNebulaTheme } from '../../lib/apply.ts';
import {
  axiosInstance,
  bytesToString,
  Card,
  ChartBlock,
  ChartLegend,
  type ChartLegendProps,
  ExtensionSlot,
  formatAllocation,
  formatBytes,
  formatBytesRate,
  formatMilliseconds,
  formatPercent,
  Group,
  mbToBytes,
  StatCard,
  StreamChart,
  type StreamChartProps,
  serverStatusInfo,
  Title,
  TitleCard,
  Tooltip,
  useServerStore,
  useStreamChart,
  useTranslations,
} from '../../lib/core.ts';
import { shownAddress, useRedactAddresses } from '../../lib/redact.ts';
import { parseSeed, type SeedPoint, seedChart, seedRequest } from '../../lib/resourceSeed.ts';
import { useExtTranslations } from '../../translations.ts';
import HeroCard, { Pill } from '../home/HeroCard.tsx';
import Indicators from '../home/Indicators.tsx';
import PowerButtons from '../home/PowerButtons.tsx';
import CopyValue from '../page/CopyValue.tsx';
import ServerState from '../ServerState.tsx';

const NONE = '--';

export type ChartWidget = Extract<ConsoleWidget, 'cpuChart' | 'memoryChart' | 'networkChart'>;

/** Narrows a widget id to a chart, so a slot's consecutive charts can share one grid. */
export function isChartWidget(id: ConsoleWidget): id is ChartWidget {
  return id === 'cpuChart' || id === 'memoryChart' || id === 'networkChart';
}

/** Where a widget sits: the full width rows above and below the terminal, or a side column beside it. */
export type Placement = 'row' | 'side';

export interface WidgetProps {
  placement: Placement;
  className?: string;
}

/** Network throughput from successive samples; the socket only reports running totals. */
function useNetworkRate() {
  const stats = useServerStore((s) => s.stats);
  const sample = useRef<{ rx: number; tx: number; at: number } | null>(null);
  const [rate, setRate] = useState({ rx: 0, tx: 0 });

  useEffect(() => {
    if (!stats) return;
    const now = Date.now();
    const prev = sample.current;
    if (prev && now - prev.at < 500) return;

    sample.current = { rx: stats.network.rxBytes, tx: stats.network.txBytes, at: now };
    if (prev) {
      const seconds = (now - prev.at) / 1000;
      setRate({
        rx: Math.max(0, (stats.network.rxBytes - prev.rx) / seconds),
        tx: Math.max(0, (stats.network.txBytes - prev.tx) / seconds),
      });
    }
  }, [stats]);

  return rate;
}

/** The banner widget in the theme's `consoleBanner` shape. */
export function BannerWidget(props: WidgetProps) {
  const { consoleBanner } = useNebulaTheme();
  if (consoleBanner === 'compact') return <CompactBanner {...props} />;
  if (consoleBanner === 'minimal') return <MinimalBanner {...props} />;
  return <FullBanner {...props} />;
}

/**
 * A live value that always takes the room of `digits` digits (and of `rest`, which follows it), so the pills do not wrap
 * onto another line, or back, as it changes.
 */
function Steady({ digits, rest = '', children }: { digits: number; rest?: string; children: string }) {
  return (
    <span className='inline-grid text-start'>
      <span aria-hidden className='invisible [grid-area:1/1]'>
        {'0'.repeat(digits) + rest}
      </span>
      <span className='[grid-area:1/1]'>{children + rest}</span>
    </span>
  );
}

/** The Home banner with the live stats as pills and the power buttons. */
function FullBanner({ className }: WidgetProps) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const theme = useNebulaTheme();
  const { server, stats, state } = useServerStore(
    useShallow((s) => ({ server: s.server, stats: s.stats, state: s.state })),
  );
  const offline = state === 'offline' && server.status !== 'installing';
  const rate = useNetworkRate();

  const eggImages = theme.eggs[server.egg.uuid];
  const unlimited = t('common.unlimited', {});
  const live = (value: string) => (offline ? NONE : value);

  return (
    <div className={className}>
      <HeroCard banner={eggImages?.banner || theme.homeBanner} icon={eggImages?.icon} compactOnPhone>
        <Pill icon={faClock} label={t('common.stat.uptime', {})}>
          <Steady digits={9}>{live(formatMilliseconds(stats?.uptime || 0))}</Steady>
        </Pill>
        <Pill icon={faMicrochip} label={t('common.stat.cpuLoad', {})}>
          <Steady digits={7} rest={` / ${server.limits.cpu ? `${server.limits.cpu}%` : unlimited}`}>
            {live(`${(stats?.cpuAbsolute || 0).toFixed(2)}%`)}
          </Steady>
        </Pill>
        <Pill icon={faMemory} label={t('common.stat.memoryLoad', {})}>
          <Steady
            digits={9}
            rest={` / ${server.limits.memory ? bytesToString(mbToBytes(server.limits.memory)) : unlimited}`}
          >
            {live(bytesToString(stats?.memoryBytes || 0))}
          </Steady>
        </Pill>
        <Pill icon={faHardDrive} label={t('common.stat.diskUsage', {})}>
          <Steady
            digits={8}
            rest={` / ${server.limits.disk ? bytesToString(mbToBytes(server.limits.disk)) : unlimited}`}
          >
            {bytesToString(stats?.diskBytes || 0)}
          </Steady>
        </Pill>
        <Pill icon={faCloudArrowDown} label={tExt('console.networkIn', {})}>
          <Steady digits={10}>{live(`${bytesToString(Math.round(rate.rx))}/s`)}</Steady>
        </Pill>
        <Pill icon={faCloudArrowUp} label={tExt('console.networkOut', {})}>
          <Steady digits={10}>{live(`${bytesToString(Math.round(rate.tx))}/s`)}</Steady>
        </Pill>
      </HeroCard>
    </div>
  );
}

/** The allocation, masked like the other cards and copied raw. */
function useAddress() {
  const { t } = useTranslations();
  const server = useServerStore((s) => s.server);
  const redact = useRedactAddresses();
  const address = server.allocation
    ? formatAllocation(server.allocation, server.egg.separatePort)
    : t('common.server.noAllocation', {});
  return { address, shown: server.allocation ? shownAddress(address, redact) : address, copyable: !!server.allocation };
}

/** One row: the name, the state pill and the address, with smaller power buttons on the right. */
function CompactBanner({ className }: WidgetProps) {
  const server = useServerStore((s) => s.server);
  const { address, shown, copyable } = useAddress();

  return (
    <Card className={className} p='md'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <div className='flex flex-wrap items-center gap-2 min-w-0'>
          <Title order={3} className='wrap-break-word min-w-0'>
            {server.name}
          </Title>
          <Indicators at='prepended' />
          <ServerState />
          <CopyValue content={address} enabled={copyable} className='max-w-full'>
            <Pill right={copyable && <FontAwesomeIcon icon={faCopy} />}>{shown}</Pill>
          </CopyValue>
          <Indicators at='appended' />
        </div>
        <PowerButtons size='xs' />
      </div>
    </Card>
  );
}

/** A slim status line: the state as a dot, the name and the address, then compact power buttons. */
function MinimalBanner({ className }: WidgetProps) {
  const { t } = useTranslations();
  const { server, state } = useServerStore(useShallow((s) => ({ server: s.server, state: s.state })));
  const { address, shown, copyable } = useAddress();
  const status = server.isSuspended
    ? t('common.server.state.suspended', {})
    : server.status
      ? serverStatusInfo[server.status].label()
      : t(`common.enum.serverState.${state}`, {});

  return (
    <Card className={className} px='md' py='xs'>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <div className='nebula-touch-row flex items-center gap-2.5 min-w-0 text-sm'>
          <span
            role='img'
            aria-label={status}
            title={status}
            className={`size-2.5 shrink-0 rounded-full bg-server-status-${server.isSuspended ? 'offline' : state}`}
          />
          <span className='font-semibold truncate'>{server.name}</span>
          <CopyValue content={address} enabled={copyable} className='min-w-0 text-left!'>
            <span className='block truncate text-(--mantine-color-dimmed) tabular-nums'>{shown}</span>
          </CopyValue>
          <Indicators at='appended' />
        </div>
        <PowerButtons size='compact-sm' />
      </div>
    </Card>
  );
}

/** Core's stat cards for uptime, CPU, memory, disk and network; a grid in a row, a stack beside the terminal. */
export function StatsWidget({ placement, className }: WidgetProps) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const { server, stats, state } = useServerStore(
    useShallow((s) => ({ server: s.server, stats: s.stats, state: s.state })),
  );
  const offline = state === 'offline' && server.status !== 'installing';
  const rate = useNetworkRate();

  const unlimited = t('common.unlimited', {});
  const offlineLabel = t('common.enum.serverState.offline', {});
  const memoryLimit = mbToBytes(server.limits.memory);
  const diskLimit = mbToBytes(server.limits.disk);
  const grid = placement === 'row' ? 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'grid gap-4';

  return (
    <div className={`${grid} ${className ?? ''}`}>
      <StatCard
        icon={faClock}
        label={t('common.stat.uptime', {})}
        value={offline ? offlineLabel : formatMilliseconds(stats?.uptime || 0)}
      />
      <StatCard
        icon={faMicrochip}
        label={t('common.stat.cpuLoad', {})}
        value={offline ? offlineLabel : `${(stats?.cpuAbsolute || 0).toFixed(2)}%`}
        limit={server.limits.cpu ? `${server.limits.cpu}%` : unlimited}
        progress={offline ? null : stats?.cpuAbsolute}
        total={server.limits.cpu}
      />
      <StatCard
        icon={faMemory}
        label={t('common.stat.memoryLoad', {})}
        value={offline ? offlineLabel : bytesToString(stats?.memoryBytes || 0)}
        limit={memoryLimit ? bytesToString(memoryLimit) : unlimited}
        progress={offline ? null : stats?.memoryBytes}
        total={memoryLimit}
      />
      <StatCard
        icon={faHardDrive}
        label={t('common.stat.diskUsage', {})}
        value={bytesToString(stats?.diskBytes || 0)}
        limit={diskLimit ? bytesToString(diskLimit) : unlimited}
        progress={stats?.diskBytes}
        total={diskLimit}
      />
      <StatCard
        icon={faCloudArrowDown}
        label={tExt('console.networkIn', {})}
        value={offline ? offlineLabel : `${bytesToString(Math.round(rate.rx))}/s`}
      />
      <StatCard
        icon={faCloudArrowUp}
        label={tExt('console.networkOut', {})}
        value={offline ? offlineLabel : `${bytesToString(Math.round(rate.tx))}/s`}
      />
    </div>
  );
}

/** A label and value line of a titled card, as on the Home information card. */
export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='nebula-touch-row flex items-center justify-between gap-4 py-2.5 border-b border-(--mantine-color-default-border) last:border-0'>
      <span className='shrink-0 text-sm text-(--mantine-color-dimmed)'>{label}</span>
      {/* the padding keeps a copy button's focus ring and touch area inside what `truncate` clips */}
      <div className='-mx-1 -my-3 min-w-0 px-1 py-3 text-sm text-right truncate'>{children}</div>
    </div>
  );
}

/** The Home page's server information card, without the rename button. */
export function InfoWidget({ className }: WidgetProps) {
  const { t } = useExtTranslations();
  const { t: core } = useTranslations();
  const { server, stats, state } = useServerStore(
    useShallow((s) => ({ server: s.server, stats: s.stats, state: s.state })),
  );
  const redact = useRedactAddresses();

  const address = server.allocation
    ? formatAllocation(server.allocation, server.egg.separatePort)
    : core('common.server.noAllocation', {});
  const statusLabel = server.isSuspended
    ? core('common.server.state.suspended', {})
    : server.status
      ? serverStatusInfo[server.status].label()
      : core(`common.enum.serverState.${state}`, {});
  const sftp = `${server.sftpHost}:${server.sftpPort}`;

  return (
    <div className={className}>
      <TitleCard title={t('home.information', {})}>
        <Row label={t('home.serverName', {})}>{server.name}</Row>
        <Row label={t('home.address', {})}>
          <CopyValue content={address} enabled={!!server.allocation}>
            <span>{server.allocation ? shownAddress(address, redact) : address}</span>
          </CopyValue>
        </Row>
        <Row label={t('home.status', {})}>{statusLabel}</Row>
        <Row label={t('home.uptime', {})}>{stats?.uptime ? formatMilliseconds(stats.uptime, true, false) : NONE}</Row>
        <Row label={t('home.location', {})}>
          <Group gap={6} wrap='nowrap' justify='flex-end'>
            {server.locationFlag && (
              <img src={`/flags/${server.locationFlag}.svg`} alt='' className='size-4 rounded-full' />
            )}
            <span className='truncate'>{server.locationName}</span>
          </Group>
        </Row>
        <Row label={t('home.node', {})}>{server.nodeName}</Row>
        <Row label={t('home.sftp', {})}>
          <CopyValue content={sftp}>
            <span>{shownAddress(sftp, redact)}</span>
          </CopyValue>
        </Row>
      </TitleCard>
    </div>
  );
}

/** Core's console stat block slot; it follows the charts, or the extension cards when no chart is shown. */
function StatBlocks() {
  return (
    <ExtensionSlot
      components={window.extensionContext.extensionRegistry.pages.server.console.statBlocks}
      name='console-stat-block'
    />
  );
}

/** What a chart widget draws from one of core's `useStreamChart` hooks. */
interface StreamChartData {
  props: StreamChartProps;
  legend: ChartLegendProps;
  value: string | null;
}

interface ConsoleCharts {
  cpu: StreamChartData;
  memory: StreamChartData;
  network: StreamChartData;
  offline: boolean;
  /** The newest second of resource history (panel 1.2.9+), standing in until the first live stats arrive. */
  seed: SeedPoint | null;
}

const ConsoleChartsContext = createContext<ConsoleCharts | null>(null);

/** The last second of resource history the page fetched, null without one (older panels, no history yet). */
export const useResourceSeed = () => useContext(ConsoleChartsContext)?.seed ?? null;

/**
 * The last seconds of core's resource history (panel 1.2.9+, the API behind its history page), fetched once per
 * page, so the charts and gauges start filled. A failed or refused fetch only loses that head start.
 */
function useSeed(uuid: string): SeedPoint[] {
  const [seed, setSeed] = useState<SeedPoint[]>([]);

  useEffect(() => {
    if (!resourceHistory) return;
    let current = true;
    const { start, end, points } = seedRequest(Date.now());
    axiosInstance
      .get(`/api/client/servers/${uuid}/resources/history`, {
        params: { start: start.toISOString(), end: end.toISOString(), points },
      })
      .then(({ data }) => current && setSeed(parseSeed(data)))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [uuid]);

  return seed;
}

/**
 * The data behind the chart widgets, fed exactly like core's `ServerStats` (which only exports all three at once).
 * It wraps the page instead of living in `ChartsWidget`, so a chart moved to another slot (a remount) comes back
 * with the history it already drew, and the feed runs once however the charts are split. The page unmounts when
 * the server changes, which starts the history over like core's.
 */
export function ConsoleChartsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslations();
  const server = useServerStore((state) => state.server);
  const stats = useServerStore((state) => state.stats);

  const networkPrevious = useRef<{ tx: number; rx: number; uptime: number; timestamp: number } | null>(null);
  const wasOffline = useRef(false);

  const cpu = useStreamChart({
    series: useMemo(() => [t('common.stat.cpuLoad', {})], [t]),
    format: formatPercent,
    min: 10,
  });
  const memory = useStreamChart({
    series: useMemo(() => [t('common.stat.memoryLoad', {})], [t]),
    format: formatBytes,
    scale: 'binary',
    min: mbToBytes(64),
  });
  const network = useStreamChart({
    series: useMemo(() => [t('common.stat.outbound', {}), t('common.stat.inbound', {})], [t]),
    format: formatBytesRate,
    scale: 'binary',
  });

  const offline = !stats?.state || (stats.state === 'offline' && server.status !== 'installing');

  useEffect(() => {
    if (offline) {
      networkPrevious.current = null;
      // nothing is known before the first stats (the overlay shows meanwhile), and a zero there would cut the
      // history's line in front of the live one
      if (!wasOffline.current && stats) {
        wasOffline.current = true;
        cpu.push(0);
        memory.push(0);
        network.push([0, 0]);
      }
      return;
    }

    wasOffline.current = false;
    cpu.push(stats.cpuAbsolute);
    memory.push(stats.memoryBytes);
    const now = performance.now();
    const previous = networkPrevious.current;
    const elapsedSeconds = previous ? (now - previous.timestamp) / 1000 : 0;
    const canCalculateRate =
      previous &&
      elapsedSeconds > 0 &&
      stats.uptime >= previous.uptime &&
      stats.network.txBytes >= previous.tx &&
      stats.network.rxBytes >= previous.rx;

    network.push(
      canCalculateRate
        ? [
            (stats.network.txBytes - previous.tx) / elapsedSeconds,
            (stats.network.rxBytes - previous.rx) / elapsedSeconds,
          ]
        : [0, 0],
    );

    networkPrevious.current = {
      tx: stats.network.txBytes,
      rx: stats.network.rxBytes,
      uptime: stats.uptime,
      timestamp: now,
    };
  }, [stats, offline, cpu.push, memory.push, network.push]);

  // the history goes in front of the live samples (core's hook stamps each push with the time it happens)
  const seed = useSeed(server.uuid);
  const last = seed.at(-1) ?? null;
  const charts: ConsoleCharts = {
    cpu: {
      props: seedChart(cpu.props, seed, (point) => [point.cpu], 'decimal'),
      legend: cpu.legend,
      value: cpu.value ?? (last?.cpu == null ? null : formatPercent(last.cpu)),
    },
    memory: {
      props: seedChart(memory.props, seed, (point) => [point.memory], 'binary'),
      legend: memory.legend,
      value: memory.value ?? (last?.memory == null ? null : formatBytes(last.memory)),
    },
    network: {
      props: seedChart(network.props, seed, (point) => [point.tx, point.rx], 'binary'),
      legend: network.legend,
      value: network.value,
    },
    offline,
    seed: last,
  };

  return <ConsoleChartsContext.Provider value={charts}>{children}</ConsoleChartsContext.Provider>;
}

/**
 * Core's resource history page (panel 1.2.9+). The server route interceptor reports it whenever the routes it gets
 * hold it; it never turns it off again, because core's quick actions palette (mounted on every page) also runs the
 * interceptors, with only the extension routes until it has loaded core's, which would hide the link on each of its
 * re-renders. The panel's routes never change while the page is open.
 */
export const RESOURCE_HISTORY_PATH = '/console/history';
let resourceHistory = false;
export function noteResourceHistory() {
  resourceHistory = true;
}

/** The clock core's own charts show beside their titles from 1.2.9, linking to the server's resource history. */
function HistoryLink() {
  const { t } = useExtTranslations();
  const server = useServerStore((state) => state.server);
  const label = t('console.history', {});

  return (
    <Tooltip label={label}>
      <NavLink
        to={`/server/${server.uuidShort}${RESOURCE_HISTORY_PATH}`}
        className='nebula-touch-slop inline-flex p-1 text-(--mantine-color-dimmed) hover:text-(--mantine-color-text)'
        aria-label={label}
      >
        <FontAwesomeIcon icon={faClockRotateLeft} size='sm' />
      </NavLink>
    </Tooltip>
  );
}

// ChartBlock's plot is its last div (`min-h-60`, 15rem); the arbitrary variant outranks it inside the layer
const CHART_HEIGHT_CLASS: Record<ChartHeight, string | undefined> = {
  small: '[&>div:last-child]:min-h-40',
  medium: undefined,
  large: '[&>div:last-child]:min-h-80',
};
/**
 * Core stacks the legend's entries under each other in a narrow chart header, which made the network chart's header
 * a line taller than the CPU and memory ones (title over value) and its plot start lower. One wrapping row instead.
 */
const LEGEND_ROW_CLASS =
  '[&>div:first-child>div>span]:flex-row [&>div:first-child>div>span]:flex-wrap [&>div:first-child>div>span]:items-center [&>div:first-child>div>span]:gap-x-3';
/**
 * A run of core's live charts; three in a row use core's own grid, so the default page is unchanged. `chartStyle`,
 * `chartHeight` and `chartArrangement` are classes on these elements only, so core's charts elsewhere keep theirs.
 */
export function ChartsWidget({
  charts,
  withBlocks,
  placement,
  className,
}: WidgetProps & { charts: ChartWidget[]; withBlocks: boolean }) {
  const { t } = useTranslations();
  const { t: tExt } = useExtTranslations();
  const { chartStyle, chartHeight, chartArrangement } = useNebulaTheme();
  const data = useContext(ConsoleChartsContext);
  if (!data) throw new Error('ChartsWidget renders inside ConsoleChartsProvider');
  const { cpu, memory, network, offline } = data;

  const overlayIcon = <FontAwesomeIcon icon={faPowerOff} className='text-2xl' />;
  const overlayLabel = offline ? tExt('console.offline', {}) : undefined;
  const blockClass = CHART_HEIGHT_CLASS[chartHeight];
  const action = resourceHistory ? <HistoryLink /> : undefined;

  const blocks: Record<ChartWidget, ReactNode> = {
    cpuChart: (
      <ChartBlock
        key='cpuChart'
        className={blockClass}
        icon={<FontAwesomeIcon icon={faMicrochip} />}
        title={t('common.stat.cpuLoad', {})}
        value={cpu.value}
        overlayIcon={overlayIcon}
        overlayLabel={overlayLabel}
        action={action}
      >
        <StreamChart {...cpu.props} />
      </ChartBlock>
    ),
    memoryChart: (
      <ChartBlock
        key='memoryChart'
        className={blockClass}
        icon={<FontAwesomeIcon icon={faMemory} />}
        title={t('common.stat.memoryLoad', {})}
        value={memory.value}
        overlayIcon={overlayIcon}
        overlayLabel={overlayLabel}
        action={action}
      >
        <StreamChart {...memory.props} />
      </ChartBlock>
    ),
    networkChart: (
      <ChartBlock
        key='networkChart'
        className={`${blockClass ?? ''} ${LEGEND_ROW_CLASS}`}
        icon={<FontAwesomeIcon icon={faCloudDownload} />}
        title={t('common.stat.network', {})}
        legend={<ChartLegend {...network.legend} />}
        overlayIcon={overlayIcon}
        overlayLabel={overlayLabel}
        action={action}
      >
        <StreamChart {...network.props} />
      </ChartBlock>
    ),
  };

  const grid =
    placement === 'side' || charts.length === 1 || chartArrangement === 'stacked'
      ? 'grid grid-cols-1 gap-4'
      : charts.length === 2
        ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
        : 'grid grid-cols-1 md:grid-cols-3 gap-4';
  // recharts draws the filled area as `.recharts-area-area` with a gradient fill attribute; 'line' leaves the stroke
  const style = chartStyle === 'line' ? '[&_.recharts-area-area]:fill-none' : '';

  return (
    <div className={[grid, style, className].filter(Boolean).join(' ')}>
      {charts.map((chart) => blocks[chart])}
      {withBlocks && <StatBlocks />}
    </div>
  );
}

/** Core's console stat card slot, where other extensions add their cards; hidden while empty. */
export function ExtensionCardsWidget({ placement, className, withBlocks }: WidgetProps & { withBlocks: boolean }) {
  const grid = placement === 'row' ? 'grid sm:grid-cols-2 xl:grid-cols-4 gap-4' : 'grid gap-4';

  return (
    <div className={`${grid} ${className ?? ''} empty:hidden`}>
      <ExtensionSlot
        components={window.extensionContext.extensionRegistry.pages.server.console.statCards}
        name='console-stat-card'
      />
      {withBlocks && <StatBlocks />}
    </div>
  );
}
