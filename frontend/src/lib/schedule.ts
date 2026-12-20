// Scheduled themes (backend/src/schedules.rs): a preset's or a saved theme's look that the server lays over the site
// theme for a date range, once or every year. The server's clock decides; this module reads its answers, builds what
// the editor sends and decides what a browser paints.
import { builtinId, type CustomPreset } from './library.ts';
import { normalizeTheme, withUserTheme } from './normalize.ts';
import { PRESETS } from './presets.ts';
import { type NebulaTheme, pickUserTheme } from './theme.ts';

/** The backend's limits (`backend/src/schedules.rs`). */
export const MAX_SCHEDULES = 20;
export const MIN_OFFSET = -12 * 60;
export const MAX_OFFSET = 14 * 60;

/** The UTC offsets in use somewhere, in minutes east of UTC: the editor's time zone choices. */
export const UTC_OFFSETS = [
  -720, -660, -600, -570, -540, -480, -420, -360, -300, -240, -210, -180, -150, -120, -60, 0, 60, 120, 180, 210, 240,
  270, 300, 330, 345, 360, 390, 420, 480, 525, 540, 570, 600, 630, 660, 720, 765, 780, 840,
] as const;

export type ScheduleSourceKind = 'builtin' | 'custom' | 'history';

/** Where the editor took a schedule's theme from: a built-in preset's id, a custom preset's uuid, a save's time. */
export interface ScheduleSource {
  kind: ScheduleSourceKind;
  id: string;
}

export interface Schedule {
  id: string;
  name: string;
  /** The snapshot, normalized: only its look (`USER_THEME_FIELDS`) is laid over the site theme. */
  theme: Partial<NebulaTheme>;
  source: ScheduleSource | null;
  /** `YYYY-MM-DDTHH:MM` at `offset`, included. */
  start: string;
  /** `YYYY-MM-DDTHH:MM` at `offset`, excluded. */
  end: string;
  /** Minutes east of UTC. */
  offset: number;
  /** Every year, the years ignored; an end before the start in the year runs over New Year. */
  yearly: boolean;
  enabled: boolean;
}

/** `GET .../schedules`: every schedule and the one showing now by the server's clock. */
export interface ScheduleList {
  schedules: Schedule[];
  active: { id: string; until: number } | null;
  /** The server's clock, unix milliseconds. */
  now: number;
}

/** The schedule `GET /mint/theme` says is showing now. */
export interface ActiveSchedule {
  id: string;
  name: string;
  /** When its current run ends, unix milliseconds. */
  until: number;
  theme: Partial<NebulaTheme>;
}

const record = (v: unknown) =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

const WALL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const SOURCE_KINDS: readonly ScheduleSourceKind[] = ['builtin', 'custom', 'history'];
const SOURCE_ID = /^[A-Za-z0-9-]{0,64}$/;

/**
 * The site theme with the schedule's look over it, as a user's pick is laid (withUserTheme(): only
 * `USER_THEME_FIELDS`, through normalizeTheme()).
 */
export function scheduledSite(saved: NebulaTheme, scheduled: Partial<NebulaTheme> | null): NebulaTheme {
  return scheduled ? withUserTheme(saved, scheduled) : saved;
}

/** The `scheduled` of `GET /mint/theme`, or null for none or anything unreadable. */
export function parseScheduled(raw: unknown): ActiveSchedule | null {
  const r = record(raw);
  const theme = record(r?.theme);
  if (!r || !theme || typeof r.id !== 'string' || typeof r.name !== 'string') return null;
  if (typeof r.until !== 'number' || !Number.isFinite(r.until)) return null;
  return { id: r.id, name: r.name, until: r.until, theme: pickUserTheme(theme) };
}

/**
 * What the editor stores for a source theme: normalized, keeping only the fields the source sets (a full theme for
 * custom presets and saved themes, a built-in preset's own fields), so a colours only preset leaves the rest of the
 * site theme's look alone, as a user's pick of it does.
 */
export function snapshotOf(theme: unknown): Partial<NebulaTheme> {
  const r = record(theme) ?? {};
  const full = normalizeTheme(r);
  return Object.fromEntries(Object.entries(full).filter(([key]) => key in r)) as Partial<NebulaTheme>;
}

/** Whether two snapshots lay the same look. */
export const sameLook = (a: Partial<NebulaTheme>, b: Partial<NebulaTheme>) =>
  JSON.stringify(pickUserTheme(a)) === JSON.stringify(pickUserTheme(b));

/**
 * The snapshot a schedule's source would give today: a built-in preset as this version ships it, a custom preset as
 * last saved; null for a saved theme (it never changes) or a preset that is gone.
 */
export function sourceSnapshot(source: ScheduleSource | null, custom: CustomPreset[]): Partial<NebulaTheme> | null {
  if (source?.kind === 'builtin') {
    const preset = PRESETS.find((p) => builtinId(p.name) === source.id);
    return preset ? snapshotOf(preset.theme) : null;
  }
  if (source?.kind === 'custom') {
    const preset = custom.find((p) => p.id === source.id);
    return preset ? snapshotOf(preset.theme) : null;
  }
  return null;
}

interface Wall {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const daysIn = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** backend/src/schedules.rs's `Wall::parse`: `YYYY-MM-DDTHH:MM`, a real date from 1970 on. */
export function parseWall(text: string): Wall | null {
  const m = WALL.exec(text);
  if (!m) return null;
  const [year, month, day, hour, minute] = m.slice(1).map(Number);
  const ok =
    year >= 1970 && month >= 1 && month <= 12 && day >= 1 && day <= daysIn(year, month) && hour < 24 && minute < 60;
  return ok ? { year, month, day, hour, minute } : null;
}

/** Unix milliseconds of a wall clock time at `offset` minutes east of UTC. */
export function wallInstant(wall: Wall, offset: number): number {
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute) - offset * 60_000;
}

const inYear = (w: Wall) => [w.month, w.day, w.hour, w.minute].join(',');

/** What the backend would refuse in a range, or null: the same checks as `Window::new`. */
export function rangeProblem(range: {
  start: string;
  end: string;
  offset: number;
  yearly: boolean;
}): 'start' | 'end' | 'offset' | 'order' | null {
  const start = parseWall(range.start);
  if (!start) return 'start';
  const end = parseWall(range.end);
  if (!end) return 'end';
  if (!Number.isInteger(range.offset) || range.offset < MIN_OFFSET || range.offset > MAX_OFFSET) return 'offset';
  const empty = range.yearly
    ? inYear(start) === inYear(end)
    : wallInstant(end, range.offset) <= wallInstant(start, range.offset);
  return empty ? 'order' : null;
}

/** `UTC`, `UTC+05:30`, `UTC-03:00`. */
export function offsetLabel(offset: number): string {
  if (offset === 0) return 'UTC';
  const abs = Math.abs(offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `UTC${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** A time in the browser's time zone as `<input type=datetime-local>` writes it, `YYYY-MM-DDTHH:MM`. */
export function localWall(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
}

/** The browser's UTC offset at a wall clock time (its own time zone, summer time included), else now. */
export function browserOffset(wall: string): number {
  const at = parseWall(wall) ? new Date(wall) : new Date();
  return -at.getTimezoneOffset();
}

/** A wall clock time as written, in `locale`, without the year for a yearly schedule. */
export function formatWall(text: string, yearly: boolean, locale?: string): string {
  const wall = parseWall(text);
  if (!wall) return text;
  return new Intl.DateTimeFormat(locale, {
    year: yearly ? undefined : 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute));
}

/** A one-off schedule whose end has passed by the server's clock; never for a yearly one. */
export function hasEnded(schedule: Schedule, now: number): boolean {
  const end = parseWall(schedule.end);
  return !schedule.yearly && !!end && wallInstant(end, schedule.offset) <= now;
}

function source(raw: unknown): ScheduleSource | null {
  const r = record(raw);
  if (!r || !SOURCE_KINDS.includes(r.kind as ScheduleSourceKind)) return null;
  const id = typeof r.id === 'string' && SOURCE_ID.test(r.id) ? r.id : '';
  return { kind: r.kind as ScheduleSourceKind, id };
}

/** `GET .../schedules` (and every change's answer); entries the backend would not have kept are dropped. */
export function normalizeSchedules(raw: unknown): ScheduleList {
  const r = record(raw) ?? {};
  const schedules: Schedule[] = [];
  for (const entry of Array.isArray(r.schedules) ? r.schedules.slice(0, MAX_SCHEDULES) : []) {
    const e = record(entry);
    if (!e || typeof e.id !== 'string' || typeof e.name !== 'string' || !record(e.theme)) continue;
    const range = {
      start: typeof e.start === 'string' ? e.start : '',
      end: typeof e.end === 'string' ? e.end : '',
      offset: typeof e.offset === 'number' ? e.offset : 0,
      yearly: e.yearly === true,
    };
    if (rangeProblem(range)) continue;
    schedules.push({
      id: e.id,
      name: e.name,
      theme: snapshotOf(e.theme),
      source: source(e.source),
      ...range,
      enabled: e.enabled !== false,
    });
  }
  const active = record(r.active);
  return {
    schedules,
    active:
      active && typeof active.id === 'string' && typeof active.until === 'number'
        ? { id: active.id, until: active.until }
        : null,
    now: typeof r.now === 'number' ? r.now : Date.now(),
  };
}
