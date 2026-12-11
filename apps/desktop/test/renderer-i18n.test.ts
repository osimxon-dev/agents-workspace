import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DICTS, LOCALES, detectLocale, getLocale, setLocale, statusLabel, summaryText, t } from '../src/renderer/i18n';

const localesDir = join(__dirname, '../src/renderer/i18n/locales');
const readLocale = (locale: string): Record<string, string> =>
  JSON.parse(readFileSync(join(localesDir, `${locale}.json`), 'utf8')) as Record<string, string>;

const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

afterEach(() => {
  setLocale('uz');
});

describe('i18n placeholder parity across uz/en/ru', () => {
  it('has matching {param} placeholder names in uz, en, and ru for every key', () => {
    const uz = readLocale('uz');
    const en = readLocale('en');
    const ru = readLocale('ru');
    const mismatches: string[] = [];

    for (const key of Object.keys(uz)) {
      const uzVars = placeholders(uz[key]!);
      const enVars = placeholders(en[key] ?? '');
      const ruVars = placeholders(ru[key] ?? '');
      if (JSON.stringify(enVars) !== JSON.stringify(uzVars)) {
        mismatches.push(`en:${key} expected ${JSON.stringify(uzVars)}, got ${JSON.stringify(enVars)}`);
      }
      if (JSON.stringify(ruVars) !== JSON.stringify(uzVars)) {
        mismatches.push(`ru:${key} expected ${JSON.stringify(uzVars)}, got ${JSON.stringify(ruVars)}`);
      }
    }

    expect(mismatches).toEqual([]);
  });

  it('has no unclosed or empty braces in any locale value', () => {
    for (const locale of LOCALES) {
      const dict = readLocale(locale);
      for (const [key, value] of Object.entries(dict)) {
        expect(value, `${locale}:${key}`).not.toMatch(/\{\s*\}/);
        const opens = (value.match(/\{/g) ?? []).length;
        const closes = (value.match(/\}/g) ?? []).length;
        expect(opens, `${locale}:${key}`).toBe(closes);
      }
    }
  });
});

describe('i18n runtime helpers', () => {
  it('detectLocale prefers stored valid locale, then browser language, else uz', () => {
    expect(detectLocale('en', 'ru-RU')).toBe('en');
    expect(detectLocale('ru', 'en-US')).toBe('ru');
    expect(detectLocale('uz', 'en-US')).toBe('uz');
    expect(detectLocale('fr', 'ru-RU')).toBe('ru');
    expect(detectLocale(null, 'en-GB')).toBe('en');
    expect(detectLocale(undefined, 'de-DE')).toBe('uz');
    expect(detectLocale(undefined, undefined)).toBe('uz');
  });

  it('t() interpolates variables, keeps missing placeholders intact, and falls back to key', () => {
    setLocale('en');
    expect(getLocale()).toBe('en');
    expect(t('doctor.error', { msg: 'boom' })).toContain('boom');
    expect(t('doctor.error')).toContain('{msg}');
    expect(t('nonexistent.key.for.test')).toBe('nonexistent.key.for.test');
  });

  it('summaryText handles zero, singular, few, and many across uz, en, and ru', () => {
    expect(summaryText('uz', 0, 0)).toBe(DICTS.uz['summary.none']);
    expect(summaryText('en', 1, 0)).toBe('1 worker · 0 working');
    expect(summaryText('en', 3, 2)).toBe('3 workers · 2 working');
    expect(summaryText('uz', 2, 1)).toBe('2 ishchi · 1 ishlayapti');

    expect(summaryText('ru', 1, 1)).toBe('1 работник · 1 работает');
    expect(summaryText('ru', 2, 2)).toBe('2 работника · 2 работают');
    expect(summaryText('ru', 5, 5)).toBe('5 работников · 5 работают');
    expect(summaryText('ru', 11, 11)).toBe('11 работников · 11 работают');
    expect(summaryText('ru', 21, 21)).toBe('21 работник · 21 работает');
  });

  it('statusLabel maps agent statuses in the active locale', () => {
    setLocale('en');
    expect(statusLabel('idle')).toBe(DICTS.en['status.idle']);
    expect(statusLabel('typing')).toBe(DICTS.en['status.typing']);
    expect(statusLabel('error')).toBe(DICTS.en['status.error']);
  });
});
