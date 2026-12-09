// The limit line in the left panel: each window Claude reported, with when it resets. Nothing is guessed: a window
// Claude did not report is left out, and with no data at all the line says "unknown".
import type { LimitWindow } from '@agentlounge/shared';
import { getLocale, t } from '../i18n';
import type { LimitWindows } from '../state/store';

export const LOCALE_TAG = { uz: 'uz-UZ', en: 'en-GB', ru: 'ru-RU' } as const;

/** Short month names. Our own, because Chromium's ICU has no Uzbek month names (it printed "M12 9"). */
const MONTHS = {
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
} as const;

/** Reset time in local time: clock time when it is within a day, otherwise the date. */
export function resetText(iso: string, now: Date): string {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return '';
  const l = getLocale();
  if (at.getTime() - now.getTime() < 24 * 3600 * 1000) {
    return new Intl.DateTimeFormat(LOCALE_TAG[l], { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at);
  }
  const d = at.getDate();
  const m = MONTHS[l][at.getMonth()]!;
  return l === 'uz' ? `${d}-${m}` : `${d} ${m}`;
}

function windowText(key: 'limit.fiveHour' | 'limit.weekly', w: LimitWindow, now: Date): string {
  const base = t(key, { pct: Math.round(w.leftPct) });
  const when = w.resetsAt ? resetText(w.resetsAt, now) : '';
  return when ? `${base} ${t('limit.resets', { time: when })}` : base;
}

/** Text and hint for the limit line. `pct` is the older single number (the lower window), used when windows are missing. */
export function limitLine(
  limits: LimitWindows | undefined,
  pct: number | undefined,
  now: Date = new Date(),
): { text: string; hint: string } {
  const parts: string[] = [];
  if (limits?.fiveHour) parts.push(windowText('limit.fiveHour', limits.fiveHour, now));
  if (limits?.weekly) parts.push(windowText('limit.weekly', limits.weekly, now));
  if (parts.length > 0) return { text: t('limit.windows', { list: parts.join(' · ') }), hint: t('limit.hintWindows') };
  if (pct !== undefined) return { text: t('limit.known', { pct: Math.round(pct) }), hint: t('limit.hintKnown') };
  return { text: t('limit.unknown'), hint: t('limit.hintUnknown') };
}

// ---- The limit gauges in the top bar: one coffee mug per window ----

/** How much is left, as a level. Colour is never the only sign: each level also has its own word and mark. */
export type LimitLevel = 'ok' | 'low' | 'critical' | 'unknown';
/** At or below these percentages a window is "low" (amber) or "critical" (red). */
export const LIMIT_LOW_PCT = 25;
export const LIMIT_CRITICAL_PCT = 10;
/** A mug holds this many pixel rows of coffee. */
export const MUG_CELLS = 8;

/** Level for a percent left. No number (or a broken one) is "unknown": nothing is guessed. */
export function limitLevel(pct: number | null | undefined): LimitLevel {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return 'unknown';
  if (pct <= LIMIT_CRITICAL_PCT) return 'critical';
  if (pct <= LIMIT_LOW_PCT) return 'low';
  return 'ok';
}

/** Filled rows of the mug: 0 only when nothing is left, otherwise at least one so "a little" stays visible. */
export function mugCells(pct: number | null | undefined): number {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return 0;
  const p = Math.min(100, Math.max(0, pct));
  return Math.ceil((p / 100) * MUG_CELLS);
}

/** The mark that goes with each level, for people who do not see the colour. */
export const LEVEL_MARK: Record<LimitLevel, string> = { ok: '✓', low: '!', critical: '!!', unknown: '?' };

export interface LimitMeter {
  id: 'fiveHour' | 'weekly' | 'any';
  name: string;
  /** Rounded percent left; undefined when Claude has not reported it. */
  pct: number | undefined;
  level: LimitLevel;
  cells: number;
  levelText: string;
  /** Tooltip: value, reset time (only when Claude reported it), and the "nothing is guessed" note. */
  tip: string;
}

function meter(
  id: LimitMeter['id'],
  w: LimitWindow | undefined,
  pct: number | undefined,
  hint: string,
  now: Date,
): LimitMeter {
  const p = w ? w.leftPct : pct;
  const rounded = p === undefined ? undefined : Math.round(p);
  const level = limitLevel(rounded);
  const name = t(`limit.name.${id}`);
  const levelText = t(`limit.level.${level}`);
  const head =
    rounded === undefined
      ? t('limit.tip.unknown', { name })
      : t('limit.tip.left', { name, pct: rounded, level: levelText });
  const lines = [head];
  if (rounded !== undefined && id !== 'any') {
    const when = w?.resetsAt ? resetText(w.resetsAt, now) : '';
    lines.push(when ? t('limit.tip.resets', { time: when }) : t('limit.tip.noReset'));
  }
  lines.push(rounded === undefined ? t('limit.hintUnknown') : hint);
  return { id, name, pct: rounded, level, cells: mugCells(rounded), levelText, tip: lines.join('\n') };
}

/**
 * The gauges to show. Windows Claude reported come with both mugs (a missing one reads "unknown"); with only the older
 * single number there is one mug; with nothing at all both mugs read "unknown".
 */
export function limitMeters(
  limits: LimitWindows | undefined,
  pct: number | undefined,
  now: Date = new Date(),
): LimitMeter[] {
  if (limits?.fiveHour || limits?.weekly) {
    const hint = t('limit.hintWindows');
    return [
      meter('fiveHour', limits.fiveHour, undefined, hint, now),
      meter('weekly', limits.weekly, undefined, hint, now),
    ];
  }
  if (pct !== undefined) return [meter('any', undefined, pct, t('limit.hintKnown'), now)];
  const hint = t('limit.hintUnknown');
  return [meter('fiveHour', undefined, undefined, hint, now), meter('weekly', undefined, undefined, hint, now)];
}
