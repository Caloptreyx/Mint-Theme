// The servers pages' Stop/Restart undo: nothing may reach the server before the delay ends or after an Undo, a request
// is sent exactly once, and a newer action for a server takes it out of the waiting one.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  type Clock,
  type EndReason,
  isUndoable,
  PendingPower,
  secondsLeft,
  UNDO_DELAY_MS,
  UNDO_TICK_MS,
} from '../frontend/src/elements/dashboard/powerUndo.ts';

/** A clock whose time only moves through `advance`, firing due timers and intervals in order. */
function fakeClock() {
  let now = 0;
  let nextHandle = 1;
  const timers = new Map<number, { at: number; run: () => void; every: number | null }>();
  const clock: Clock = {
    now: () => now,
    setTimeout: (run, ms) => {
      timers.set(nextHandle, { at: now + ms, run, every: null });
      return nextHandle++;
    },
    clearTimeout: (handle) => void timers.delete(handle as number),
    setInterval: (run, ms) => {
      timers.set(nextHandle, { at: now + ms, run, every: ms });
      return nextHandle++;
    },
    clearInterval: (handle) => void timers.delete(handle as number),
  };
  const advance = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [handle, timer] = due;
      now = timer.at;
      if (timer.every === null) timers.delete(handle);
      else timer.at += timer.every;
      timer.run();
    }
    now = end;
  };
  return { clock, advance, active: () => timers.size };
}

function recorder() {
  const runs: string[][] = [];
  const ends: EndReason[] = [];
  const ticks: [number, string[]][] = [];
  return {
    runs,
    ends,
    ticks,
    hooks: {
      run: (uuids: string[]) => void runs.push(uuids),
      tick: (remaining: number, uuids: string[]) => void ticks.push([remaining, uuids]),
      end: (reason: EndReason) => void ends.push(reason),
    },
  };
}

describe('which actions wait', () => {
  test('only stop and restart', () => {
    assert.equal(isUndoable('stop'), true);
    assert.equal(isUndoable('restart'), true);
    assert.equal(isUndoable('start'), false);
    assert.equal(isUndoable('kill'), false);
  });
});

describe('PendingPower', () => {
  test('sends once when the delay is over, not a moment before, and stops its timers', () => {
    const { clock, advance, active } = fakeClock();
    const pending = new PendingPower(clock);
    const rec = recorder();
    pending.schedule(['a', 'b'], rec.hooks);
    advance(UNDO_DELAY_MS - 1);
    assert.deepEqual(rec.runs, []);
    assert.equal(pending.pending('a'), true);
    advance(1);
    assert.deepEqual(rec.runs, [['a', 'b']]);
    assert.deepEqual(rec.ends, ['sent']);
    assert.equal(active(), 0);
    advance(UNDO_DELAY_MS * 2);
    assert.equal(rec.runs.length, 1);
    assert.equal(pending.size, 0);
  });

  test('undo before the delay sends nothing; after it there is nothing left to undo', () => {
    const { clock, advance } = fakeClock();
    const pending = new PendingPower(clock);
    const rec = recorder();
    const id = pending.schedule(['a'], rec.hooks);
    advance(UNDO_DELAY_MS - 100);
    assert.equal(pending.undo(id), true);
    advance(UNDO_DELAY_MS);
    assert.deepEqual(rec.runs, []);
    assert.deepEqual(rec.ends, ['undone']);

    const late = recorder();
    const sentId = pending.schedule(['a'], late.hooks);
    advance(UNDO_DELAY_MS);
    assert.equal(pending.undo(sentId), false);
    assert.deepEqual(late.ends, ['sent']);
  });

  test('sendNow sends at once, and the timer does not send it again', () => {
    const { clock, advance } = fakeClock();
    const pending = new PendingPower(clock);
    const rec = recorder();
    const id = pending.schedule(['a'], rec.hooks);
    advance(500);
    assert.equal(pending.sendNow(id), true);
    assert.equal(pending.sendNow(id), false);
    advance(UNDO_DELAY_MS);
    assert.deepEqual(rec.runs, [['a']]);
  });

  test('the countdown ticks down to the end and the toast shows whole seconds', () => {
    const { clock, advance } = fakeClock();
    const pending = new PendingPower(clock);
    const rec = recorder();
    pending.schedule(['a'], rec.hooks);
    advance(UNDO_DELAY_MS);
    const remaining = rec.ticks.map(([ms]) => ms);
    assert.equal(remaining[0], UNDO_DELAY_MS - UNDO_TICK_MS);
    for (let i = 1; i < remaining.length; i++) assert.ok(remaining[i] < remaining[i - 1]);
    assert.equal(secondsLeft(UNDO_DELAY_MS), 4);
    assert.equal(secondsLeft(3001), 4);
    assert.equal(secondsLeft(3000), 3);
    assert.equal(secondsLeft(1), 1);
  });

  test('a newer action takes its servers out of a waiting one, which goes once empty', () => {
    const { clock, advance } = fakeClock();
    const pending = new PendingPower(clock);
    const bulk = recorder();
    pending.schedule(['a', 'b'], bulk.hooks);
    advance(1000);

    // Stop on 'a' alone: the bulk request now only covers 'b' and says so
    const single = recorder();
    pending.schedule(['a'], single.hooks);
    assert.deepEqual(bulk.ticks.at(-1)?.[1], ['b']);

    // Start on 'b' goes straight out: the bulk request has nothing left and ends without sending
    pending.release(['b']);
    assert.deepEqual(bulk.ends, ['replaced']);

    advance(UNDO_DELAY_MS);
    assert.deepEqual(bulk.runs, []);
    assert.deepEqual(single.runs, [['a']]);
  });
});
