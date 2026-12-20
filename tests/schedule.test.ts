// Scheduled themes (lib/schedule.ts, backend/src/schedules.rs): the server says which schedule shows now; a browser
// lays its look over the saved site theme like a user's pick, the user's own pick goes over that, and a theme applied
// in this browser stands in for both.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { builtinId, normalizeChoices } from '../frontend/src/lib/library.ts';
import { paintedTheme } from '../frontend/src/lib/localTheme.ts';
import { normalizeTheme } from '../frontend/src/lib/normalize.ts';
import { PRESETS } from '../frontend/src/lib/presets.ts';
import {
  formatWall,
  hasEnded,
  normalizeSchedules,
  offsetLabel,
  parseScheduled,
  parseWall,
  rangeProblem,
  sameLook,
  type Schedule,
  scheduledSite,
  snapshotOf,
  sourceSnapshot,
  wallInstant,
} from '../frontend/src/lib/schedule.ts';
import { DEFAULT_THEME, USER_THEME_FIELDS } from '../frontend/src/lib/theme.ts';

const ID_A = '00000000-0000-4000-8000-00000000000a';

const SAVED = normalizeTheme({
  accent: '#112233',
  font: 'outfit',
  homeBanner: '/saved-banner.png',
  loginLogo: '/saved.png',
  allowPureBlack: true,
});
const SCHEDULED = snapshotOf({ ...SAVED, accent: '#c0392b', background: '#140b0b', homeBanner: '/xmas.png' });
const LOCAL = normalizeTheme({ accent: '#445566', homeBanner: '/local.png' });
const choices = normalizeChoices({
  custom: [{ id: ID_A, name: 'Ocean', theme: { accent: '#abcdef', loginLogo: '/x.png' } }],
});

describe('what a browser paints', () => {
  test('the schedule lays only its look over the saved theme; content and site wide fields stay', () => {
    const painted = paintedTheme(SAVED, null, choices, '', SCHEDULED);
    assert.equal(painted.accent, '#c0392b');
    assert.equal(painted.background, '#140b0b');
    assert.equal(painted.homeBanner, '/saved-banner.png');
    assert.equal(painted.loginLogo, '/saved.png');
    assert.equal(painted.allowPureBlack, true);
    assert.deepEqual(painted, scheduledSite(SAVED, SCHEDULED));
  });

  test("the user's pick goes over the schedule", () => {
    const painted = paintedTheme(SAVED, null, choices, ID_A, SCHEDULED);
    assert.equal(painted.accent, '#abcdef');
    assert.equal(painted.homeBanner, '/saved-banner.png');
    // a pick no longer offered: the scheduled look again
    assert.equal(paintedTheme(SAVED, null, choices, 'gone', SCHEDULED).accent, '#c0392b');
  });

  test('a theme applied in this browser stands in for the saved theme and its schedule; a pick still goes over it', () => {
    assert.deepEqual(paintedTheme(SAVED, LOCAL, [], '', SCHEDULED), LOCAL);
    assert.equal(paintedTheme(SAVED, LOCAL, choices, ID_A, SCHEDULED).accent, '#abcdef');
  });

  test('no schedule, or one held back (the editor), paints the saved theme as before', () => {
    assert.deepEqual(paintedTheme(SAVED, null, [], '', null), SAVED);
    assert.deepEqual(scheduledSite(SAVED, null), SAVED);
  });

  test("a colours only preset's schedule leaves the saved theme's other look fields alone", () => {
    const daylight = PRESETS.find((p) => !('font' in p.theme));
    assert.ok(daylight);
    const painted = scheduledSite(SAVED, snapshotOf(daylight.theme));
    assert.equal(painted.font, 'outfit');
    assert.equal(painted.accent, normalizeTheme(daylight.theme).accent);
  });

  test("what does not pass normalizeTheme falls back to the site's value", () => {
    const painted = scheduledSite(SAVED, { accent: 'red;}', backgroundImage: '//evil.example/x.png' } as never);
    assert.equal(painted.accent, SAVED.accent);
    assert.equal(painted.backgroundImage, SAVED.backgroundImage);
  });
});

describe('parseScheduled', () => {
  test("reads the theme route's `scheduled`, keeping only the look", () => {
    const parsed = parseScheduled({
      id: ID_A,
      name: 'Christmas',
      until: 1_798_675_200_000,
      theme: { accent: '#c0392b', homeBanner: '/x.png' },
    });
    assert.deepEqual(parsed, { id: ID_A, name: 'Christmas', until: 1_798_675_200_000, theme: { accent: '#c0392b' } });
  });

  test('none, or anything unreadable, is no schedule', () => {
    for (const raw of [
      undefined,
      null,
      [],
      'x',
      { id: ID_A, name: 'x', until: 1 },
      { id: ID_A, name: 'x', until: '1', theme: {} },
      { id: 1, name: 'x', until: 1, theme: {} },
      { id: ID_A, name: 'x', until: Number.NaN, theme: {} },
      { id: ID_A, name: 'x', until: 1, theme: [1] },
    ]) {
      assert.equal(parseScheduled(raw), null, JSON.stringify(raw));
    }
  });
});

describe('snapshotOf', () => {
  test('a built-in preset keeps its own fields, normalized; a full theme stays full', () => {
    const preset = PRESETS[1];
    assert.deepEqual(Object.keys(snapshotOf(preset.theme)).sort(), Object.keys(preset.theme).sort());
    assert.deepEqual(snapshotOf(SAVED), SAVED);
    assert.deepEqual(snapshotOf({ accent: '#ABCDEF', nope: 1 }), { accent: '#abcdef' });
    assert.deepEqual(snapshotOf(null), {});
  });

  test('sameLook compares the look only', () => {
    assert.ok(sameLook({ accent: '#111111', homeBanner: '/a.png' }, { accent: '#111111', homeBanner: '/b.png' }));
    assert.ok(!sameLook({ accent: '#111111' }, { accent: '#222222' }));
  });

  test('sourceSnapshot: a preset as it is now, nothing for saved themes or a deleted preset', () => {
    const preset = PRESETS[0];
    const id = builtinId(preset.name);
    assert.deepEqual(sourceSnapshot({ kind: 'builtin', id }, []), snapshotOf(preset.theme));
    assert.equal(sourceSnapshot({ kind: 'builtin', id: 'gone' }, []), null);
    const custom = [{ id: ID_A, name: 'Ocean', theme: normalizeTheme({ accent: '#abcdef' }), users: false }];
    assert.equal(sourceSnapshot({ kind: 'custom', id: ID_A }, custom)?.accent, '#abcdef');
    assert.equal(sourceSnapshot({ kind: 'custom', id: 'x' }, custom), null);
    assert.equal(sourceSnapshot({ kind: 'history', id: '1' }, custom), null);
    assert.equal(sourceSnapshot(null, custom), null);
  });
});

describe('ranges (the checks of schedules.rs Window::new)', () => {
  const range = (start: string, end: string, offset = 0, yearly = false) =>
    rangeProblem({ start, end, offset, yearly });

  test('wall clock times are strict', () => {
    assert.deepEqual(parseWall('2028-02-29T23:59'), { year: 2028, month: 2, day: 29, hour: 23, minute: 59 });
    for (const bad of [
      '',
      '2026-12-24',
      '2026-12-24T18:30:00',
      '2027-02-29T00:00',
      '2026-04-31T00:00',
      '2026-12-24T24:00',
      '1969-12-31T23:59',
    ]) {
      assert.equal(parseWall(bad), null, bad);
    }
  });

  test('one-off: the end after the start in time; yearly: any other moment of the year', () => {
    assert.equal(range('2026-12-24T00:00', '2026-12-27T00:00'), null);
    assert.equal(range('2026-12-24T00:00', '2026-12-24T00:00'), 'order');
    assert.equal(range('2026-12-27T00:00', '2026-12-24T00:00'), 'order');
    // over New Year, the years ignored
    assert.equal(range('2026-12-20T00:00', '2026-01-06T00:00', 0, true), null);
    assert.equal(range('2026-12-24T00:00', '2031-12-24T00:00', 0, true), 'order');
    assert.equal(range('nope', '2026-12-24T00:00'), 'start');
    assert.equal(range('2026-12-24T00:00', 'nope'), 'end');
    assert.equal(range('2026-12-24T00:00', '2026-12-25T00:00', 841), 'offset');
    assert.equal(range('2026-12-24T00:00', '2026-12-25T00:00', -721), 'offset');
    assert.equal(range('2026-12-24T00:00', '2026-12-25T00:00', 1.5), 'offset');
  });

  test('instants follow the offset', () => {
    const wall = parseWall('2026-12-24T00:00');
    assert.ok(wall);
    assert.equal(wallInstant(wall, 60), Date.UTC(2026, 11, 23, 23, 0));
    assert.equal(wallInstant(wall, -330), Date.UTC(2026, 11, 24, 5, 30));
  });

  test('labels', () => {
    assert.equal(offsetLabel(0), 'UTC');
    assert.equal(offsetLabel(330), 'UTC+05:30');
    assert.equal(offsetLabel(-150), 'UTC-02:30');
    assert.equal(offsetLabel(840), 'UTC+14:00');
    // the wall clock as written, whatever this machine's time zone
    const once = formatWall('2026-12-24T18:30', false, 'en-GB');
    const yearly = formatWall('2026-12-24T18:30', true, 'en-GB');
    assert.match(once, /24 Dec.*2026.*18:30/);
    assert.match(yearly, /24 Dec.*18:30/);
    assert.ok(!yearly.includes('2026'));
  });

  test('a one-off schedule has ended once its end passed by the server clock; a yearly one never', () => {
    const schedule = (yearly: boolean): Schedule => ({
      id: ID_A,
      name: 'x',
      theme: {},
      source: null,
      start: '2026-12-24T00:00',
      end: '2026-12-25T00:00',
      offset: 60,
      yearly,
      enabled: true,
    });
    assert.ok(!hasEnded(schedule(false), Date.UTC(2026, 11, 24, 22, 59)));
    assert.ok(hasEnded(schedule(false), Date.UTC(2026, 11, 24, 23, 0)));
    assert.ok(!hasEnded(schedule(true), Date.UTC(2030, 0, 1)));
  });
});

describe('normalizeSchedules', () => {
  test('keeps what the backend keeps, with defaults for missing flags', () => {
    const list = normalizeSchedules({
      schedules: [
        {
          id: ID_A,
          name: 'Christmas',
          theme: { accent: '#C0392B', homeBanner: '/x.png' },
          source: { kind: 'builtin', id: 'snow' },
          start: '2026-12-24T00:00',
          end: '2026-12-27T00:00',
          offset: 60,
          yearly: true,
        },
        { id: 'b', name: 'Backwards', theme: {}, start: '2026-12-27T00:00', end: '2026-12-24T00:00' },
        { id: 'c', name: 'No theme', start: '2026-12-24T00:00', end: '2026-12-27T00:00' },
        {
          id: 'd',
          name: 'Odd source',
          theme: {},
          source: { kind: 'other' },
          start: '2026-12-24T00:00',
          end: '2026-12-27T00:00',
        },
      ],
      active: { id: ID_A, until: 5 },
      now: 4,
    });
    assert.deepEqual(list.schedules[0], {
      id: ID_A,
      name: 'Christmas',
      theme: { accent: '#c0392b', homeBanner: '/x.png' },
      source: { kind: 'builtin', id: 'snow' },
      start: '2026-12-24T00:00',
      end: '2026-12-27T00:00',
      offset: 60,
      yearly: true,
      enabled: true,
    });
    assert.deepEqual(
      list.schedules.map((s) => [s.name, s.source, s.enabled]),
      [
        ['Christmas', { kind: 'builtin', id: 'snow' }, true],
        ['Odd source', null, true],
      ],
    );
    assert.deepEqual(list.active, { id: ID_A, until: 5 });
    assert.equal(list.now, 4);
  });

  test('anything else is an empty list', () => {
    assert.deepEqual(normalizeSchedules(null).schedules, []);
    assert.equal(normalizeSchedules({ schedules: 'x', active: { id: 1 } }).active, null);
  });
});

test('the look a schedule lays is the users’ picks field list', () => {
  // a field added to USER_THEME_FIELDS later is scheduled too, and nothing else is
  const everything = Object.fromEntries(Object.keys(DEFAULT_THEME).map((key) => [key, (SAVED as never)[key]]));
  assert.deepEqual(Object.keys(parseScheduled({ id: 'x', name: 'x', until: 1, theme: everything })?.theme ?? {}), [
    ...USER_THEME_FIELDS,
  ]);
});
