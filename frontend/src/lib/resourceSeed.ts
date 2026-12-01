// The console's live charts and gauges start from core's resource history (panel 1.2.9+) instead of empty. Core's
// `useStreamChart` stamps every sample with the time it is pushed, so the history cannot go in through it: the charts
// draw these points in front of the live ones until the live ones fill the window.

/** One point per second over core's 20s chart window, its 2s delay and a little more. */
export const SEED_SECONDS = 24;

/** A second of history; `rx` and `tx` are bytes per second like the live network chart, null where none was sampled. */
export interface SeedPoint {
  t: number;
  cpu: number | null;
  memory: number | null;
  disk: number | null;
  rx: number | null;
  tx: number | null;
}

/** What to ask core's `GET /api/client/servers/<uuid>/resources/history` for: the last seconds up to `now`. */
export function seedRequest(now: number) {
  const end = Math.ceil(now / 1000) * 1000;
  return { start: new Date(end - SEED_SECONDS * 1000), end: new Date(end), points: SEED_SECONDS };
}

const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null);

/**
 * The points of a history answer (`{ history: { points: [{ start, cpu_average, ... }] } }`, the API's snake case),
 * each stamped at its second's end, so none is newer than the request, oldest first. Points without a time or
 * without any value are left out, and anything that is not such an answer gives none.
 */
export function parseSeed(data: unknown, width = 1000): SeedPoint[] {
  const history = data && typeof data === 'object' && 'history' in data ? data.history : null;
  const points = history && typeof history === 'object' && 'points' in history ? history.points : null;
  if (!Array.isArray(points)) return [];

  const out: SeedPoint[] = [];
  for (const raw of points) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const start = typeof r.start === 'string' ? Date.parse(r.start) : NaN;
    if (Number.isNaN(start)) continue;

    const seconds = width / 1000;
    const rx = num(r.network_rx_bytes);
    const tx = num(r.network_tx_bytes);
    const point: SeedPoint = {
      t: start + width,
      cpu: num(r.cpu_average),
      memory: num(r.memory_average_bytes),
      disk: num(r.disk_bytes),
      rx: rx === null ? null : rx / seconds,
      tx: tx === null ? null : tx / seconds,
    };
    if (point.cpu !== null || point.memory !== null || point.rx !== null || point.tx !== null) out.push(point);
  }
  return out.sort((a, b) => a.t - b.t);
}

/** What `seedChart` needs of core's `StreamChartProps`. */
export interface SeedableChart {
  data: Record<string, number | null>[];
  domain: [number, number];
  ticks: number[];
  yMax: number;
  series: { key: string; hidden?: boolean }[];
}

/** A round ceiling for the y axis: a power of two for bytes, 1, 2, 4 or 5 times a power of ten otherwise. */
function roundUp(value: number, scale: 'decimal' | 'binary'): number {
  if (scale === 'binary') return 2 ** Math.ceil(Math.log2(value));
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return ([1, 2, 4, 5, 10].find((step) => magnitude * step >= value) ?? 10) * magnitude;
}

/**
 * `chart` with the seed's values (`values(point)`, one per series in order) drawn in front of its live samples: only
 * points inside the window and older than the first live sample, so the history scrolls out as live data comes in.
 * The y axis grows when a shown series' history peaks above it, with core's 25% headroom.
 */
export function seedChart<P extends SeedableChart>(
  chart: P,
  seed: SeedPoint[],
  values: (point: SeedPoint) => (number | null)[],
  scale: 'decimal' | 'binary',
): P {
  const before = chart.data[0]?.t ?? Infinity;
  const from = chart.domain[0] - 2000;
  const rows: Record<string, number | null>[] = [];
  let peak = 0;

  for (const point of seed) {
    if (point.t < from || point.t >= before) continue;
    const row: Record<string, number | null> = { t: point.t };
    values(point).forEach((value, i) => {
      const key = chart.series[i]?.key ?? `v${i}`;
      row[key] = value;
      if (value !== null && !chart.series[i]?.hidden) peak = Math.max(peak, value);
    });
    rows.push(row);
  }
  if (rows.length === 0) return chart;

  const yMax = peak > chart.yMax ? roundUp(peak * 1.25, scale) : chart.yMax;
  const ticks = yMax === chart.yMax ? chart.ticks : chart.ticks.map((_, i, all) => (yMax * i) / (all.length - 1));
  return { ...chart, data: [...rows, ...chart.data], yMax, ticks };
}
