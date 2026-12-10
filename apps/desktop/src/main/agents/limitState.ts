// The subscription limit windows (5 hours, 7 days) as Claude's status line reports them, and how reports from
// several sessions become one account-wide view. Pure, no I/O. Nothing is guessed: a number that cannot be
// trusted any more (its window already reset) is dropped, and the panel shows "unknown".
import type { LimitWindow } from '@teamhouse/shared';

export interface LimitWindows {
  fiveHour?: LimitWindow;
  weekly?: LimitWindow;
}
const KEYS = ['fiveHour', 'weekly'] as const;

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

function readWindow(raw: unknown): LimitWindow | undefined {
  const w = obj(raw);
  const used = num(w['used_percentage']);
  if (used === undefined) return undefined;
  // `resets_at` is Unix seconds per the status line docs. Anything else is left out.
  const at = num(w['resets_at']);
  const resetsAt = at !== undefined && at > 0 && at < 1e11 ? new Date(at * 1000).toISOString() : undefined;
  return { leftPct: Math.max(0, Math.min(100, Math.round(100 - used))), ...(resetsAt ? { resetsAt } : {}) };
}

/** `rate_limits` of one status line frame. Missing or malformed windows are absent. */
export function readRateLimits(rateLimits: unknown): LimitWindows {
  const rl = obj(rateLimits);
  const fiveHour = readWindow(rl['five_hour']);
  const weekly = readWindow(rl['seven_day']);
  return { ...(fiveHour ? { fiveHour } : {}), ...(weekly ? { weekly } : {}) };
}

const at = (w: LimitWindow): number | undefined => (w.resetsAt ? Date.parse(w.resetsAt) : undefined);

/** A window that said when it resets and that moment has passed: its number belongs to the previous window. */
export function isExpired(w: LimitWindow, nowMs: number): boolean {
  const r = at(w);
  return r !== undefined && r <= nowMs;
}

function pick(prev: LimitWindow | undefined, next: LimitWindow | undefined, nowMs: number): LimitWindow | undefined {
  const p = prev && !isExpired(prev, nowMs) ? prev : undefined;
  const n = next && !isExpired(next, nowMs) ? next : undefined;
  if (!n) return p?.resetsAt ? p : undefined; // carried over only while it can be checked against its reset time
  if (!p) return n;
  const [pr, nr] = [at(p), at(n)];
  if (pr !== undefined && nr !== undefined) {
    if (pr > nr) return p; // the report is from an older window: an idle session still holding it
    if (pr === nr) return p.leftPct < n.leftPct ? p : n; // same window: usage only rises, so less left is newer
  }
  return n;
}

/**
 * Folds one frame's windows into what is known for the account. A window the frame does not carry stays only while it
 * has not reset; a window from an older window period never overwrites a newer one.
 */
export function mergeLimits(
  prev: LimitWindows | undefined,
  reported: LimitWindows,
  nowMs: number,
): LimitWindows | undefined {
  const out: LimitWindows = {};
  for (const k of KEYS) {
    const w = pick(prev?.[k], reported[k], nowMs);
    if (w) out[k] = w;
  }
  return out.fiveHour || out.weekly ? out : undefined;
}

/** Drops windows that already reset. */
export function liveLimits(limits: LimitWindows | undefined, nowMs: number): LimitWindows | undefined {
  return limits ? mergeLimits(undefined, limits, nowMs) : undefined;
}

/** The tighter window, as one rounded number. Undefined when no window is known. */
export function lowestLeft(limits: LimitWindows | undefined): number | undefined {
  const lefts = KEYS.map((k) => limits?.[k]?.leftPct).filter((x): x is number => x !== undefined);
  return lefts.length > 0 ? Math.round(Math.min(...lefts)) : undefined;
}
