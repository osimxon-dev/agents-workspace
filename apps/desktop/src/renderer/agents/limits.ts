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
