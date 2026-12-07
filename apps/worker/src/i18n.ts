import { readFileSync } from 'node:fs';
import type { Locale } from './domain.js';

const load = (locale: Locale): Record<string, string> =>
  JSON.parse(readFileSync(new URL(`../locales/${locale}.json`, import.meta.url), 'utf8'));

const tables: Record<Locale, Record<string, string>> = { uz: load('uz'), en: load('en'), ru: load('ru') };

export type Translate = (key: string, values?: Record<string, string>) => string;

export const translator =
  (locale: Locale): Translate =>
  (key, values = {}) =>
    (tables[locale][key] ?? tables.en[key] ?? key).replace(/\{(\w+)\}/g, (_, name: string) => values[name] ?? '');
