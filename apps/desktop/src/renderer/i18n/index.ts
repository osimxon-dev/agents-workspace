// uz / en / ru. Every user-visible string of the renderer lives in locales/*.json; uz.json is the source of the key list.
// Parity is checked by unit tests (test/renderer-i18n-locales.test.ts reads the files themselves).
import type { AgentStatus } from '@teamhouse/shared';
import uz from './locales/uz.json';
import enJson from './locales/en.json';
import ruJson from './locales/ru.json';

export type Locale = 'uz' | 'en' | 'ru';
export const LOCALES: readonly Locale[] = ['uz', 'en', 'ru'];

/** The keys of uz.json. en and ru are checked against it, so a key missing there fails typecheck. */
type Dict = typeof uz;
const en: Dict = enJson;
const ru: Dict = ruJson;

export const DICTS: Record<Locale, Record<string, string>> = { uz, en, ru };

/** "{n} workers · {m} working", with each language's plural form. */
export function summaryText(locale: Locale, total: number, working: number): string {
  if (total === 0) return DICTS[locale]['summary.none'] as string;
  if (locale === 'uz') return `${total} ishchi · ${working} ishlayapti`;
  if (locale === 'en') return `${total} ${total === 1 ? 'worker' : 'workers'} · ${working} working`;
  const word = (n: number, one: string, few: string, many: string): string => {
    const m10 = n % 10,
      m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };
  return `${total} ${word(total, 'работник', 'работника', 'работников')} · ${working} ${word(working, 'работает', 'работают', 'работают')}`;
}

let current: Locale = 'uz';
export function setLocale(l: Locale): void {
  current = l;
}
export function getLocale(): Locale {
  return current;
}
export function detectLocale(stored: string | null | undefined, navLang: string | undefined): Locale {
  if (stored === 'uz' || stored === 'en' || stored === 'ru') return stored;
  const n = (navLang ?? '').slice(0, 2).toLowerCase();
  return n === 'ru' ? 'ru' : n === 'en' ? 'en' : 'uz';
}

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const raw = DICTS[current][key] ?? DICTS.en[key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}
export const statusLabel = (s: AgentStatus): string => t(`status.${s}`);
