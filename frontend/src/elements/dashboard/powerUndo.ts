// The servers pages' undo for Stop and Restart: the request waits UNDO_DELAY_MS, and Undo cancels it before
// anything reaches the server. No runtime imports, so tests/powerUndo.test.ts can load it with a fake clock.

export type PowerAction = 'start' | 'stop' | 'restart' | 'kill';

export const UNDO_DELAY_MS = 4000;
/** How often the toast's countdown moves. */
export const UNDO_TICK_MS = 100;

/**
 * Stop and Restart wait for Undo: a Start sent back after a Stop would not bring back players a stop already threw
 * off, and a Restart has no inverse at all. Start needs no undo (Stop is right there) and Kill is confirmed already.
 */
export const isUndoable = (action: PowerAction): action is 'stop' | 'restart' =>
  action === 'stop' || action === 'restart';

export interface Clock {
  now: () => number;
  setTimeout: (run: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
  setInterval: (run: () => void, ms: number) => unknown;
  clearInterval: (handle: unknown) => void;
}

export type EndReason = 'sent' | 'undone' | 'replaced';

export interface PendingHooks {
  /** Sends the action to these servers; called once, when the delay is over or on `sendNow`. */
  run: (uuids: string[]) => void;
  /** The countdown moved, or the servers it covers changed. */
  tick: (remainingMs: number, uuids: string[]) => void;
  /** The entry is over (its toast goes). */
  end: (reason: EndReason) => void;
}

interface Entry {
  uuids: string[];
  due: number;
  timer: unknown;
  ticker: unknown;
  hooks: PendingHooks;
}

/** Remaining time of a countdown, never below 0. */
export const remainingMs = (due: number, now: number): number => Math.max(0, due - now);

/** Whole seconds left as the toast shows them: 4 right after the click, 1 in the last second. */
export const secondsLeft = (remaining: number): number => Math.ceil(remaining / 1000);

/**
 * Pending Stop and Restart requests. A server is in at most one: a newer power action for it (any, Start and Kill
 * included, through `release`) takes it out of the older one, which ends ('replaced') once it covers none.
 */
export class PendingPower {
  private readonly entries = new Map<number, Entry>();
  private nextId = 1;

  private readonly clock: Clock;
  private readonly delay: number;

  constructor(clock: Clock, delay = UNDO_DELAY_MS) {
    this.clock = clock;
    this.delay = delay;
  }

  /** How many requests are waiting. */
  get size(): number {
    return this.entries.size;
  }

  /** Whether a request for this server is waiting. */
  pending(uuid: string): boolean {
    for (const entry of this.entries.values()) if (entry.uuids.includes(uuid)) return true;
    return false;
  }

  /** Waits `delay` and then runs; returns the id `undo` and `sendNow` take. */
  schedule(uuids: string[], hooks: PendingHooks): number {
    this.release(uuids);
    const id = this.nextId++;
    const entry: Entry = {
      uuids: [...new Set(uuids)],
      due: this.clock.now() + this.delay,
      timer: null,
      ticker: null,
      hooks,
    };
    entry.timer = this.clock.setTimeout(() => this.sendNow(id), this.delay);
    entry.ticker = this.clock.setInterval(
      () => hooks.tick(remainingMs(entry.due, this.clock.now()), entry.uuids),
      UNDO_TICK_MS,
    );
    this.entries.set(id, entry);
    return id;
  }

  /** Cancels a waiting request; false once it was sent or is gone. */
  undo(id: number): boolean {
    return this.finish(id, 'undone') !== null;
  }

  /** Sends a waiting request at once; false once it was sent or is gone. */
  sendNow(id: number): boolean {
    const entry = this.finish(id, 'sent');
    if (!entry) return false;
    entry.hooks.run(entry.uuids);
    return true;
  }

  /** Takes these servers out of every waiting request, ending the ones left empty. */
  release(uuids: readonly string[]): void {
    // deleting the entry being visited is safe in a Map's iteration
    for (const [id, entry] of this.entries) {
      const left = entry.uuids.filter((uuid) => !uuids.includes(uuid));
      if (left.length === entry.uuids.length) continue;
      if (left.length === 0) {
        this.finish(id, 'replaced');
        continue;
      }
      entry.uuids = left;
      entry.hooks.tick(remainingMs(entry.due, this.clock.now()), left);
    }
  }

  private finish(id: number, reason: EndReason): Entry | null {
    const entry = this.entries.get(id);
    if (!entry) return null;
    this.entries.delete(id);
    this.clock.clearTimeout(entry.timer);
    this.clock.clearInterval(entry.ticker);
    entry.hooks.end(reason);
    return entry;
  }
}
