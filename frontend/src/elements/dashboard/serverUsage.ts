// A server's usage against its limits, for the detailed card's bars. No runtime imports, so
// tests/serverBoard.test.ts can load it.

export type UsageLevel = 'normal' | 'high' | 'limit';

/** Percent of the limit from which a bar takes the warning and the danger colour. */
export const HIGH_USAGE = 80;
export const LIMIT_USAGE = 95;

export interface UsageShare {
  /** 0 to 100: a server may pass its limit for a moment, its bar cannot. */
  percent: number;
  level: UsageLevel;
}

/** How much of the limit is used; null without a limit (the panel's 0 is unlimited), which no bar can show. */
export function usageShare(used: number, limit: number): UsageShare | null {
  if (!(limit > 0)) return null;
  const percent = Math.min(100, Math.max(0, (used / limit) * 100));
  return { percent, level: percent >= LIMIT_USAGE ? 'limit' : percent >= HIGH_USAGE ? 'high' : 'normal' };
}
