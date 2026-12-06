// The app's own translation files, so the tests compare what is on screen with the exact text a language should show.
import type { Page } from '@playwright/test';
import uz from '../../apps/desktop/src/renderer/i18n/locales/uz.json';
import en from '../../apps/desktop/src/renderer/i18n/locales/en.json';
import ru from '../../apps/desktop/src/renderer/i18n/locales/ru.json';

export type Locale = 'uz' | 'en' | 'ru';
export type Key = keyof typeof uz;
const DICTS: Record<Locale, Record<Key, string>> = { uz, en, ru };

/** The text of `key` in `locale`, with `{name}` placeholders filled in, the way the app's t() does it. */
export function tr(locale: Locale, key: Key, vars: Record<string, string> = {}): string {
  return DICTS[locale][key].replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? `{${k}}`);
}

/** Opens the ⋯ menu and presses a language button, like a person would. */
export async function chooseLanguage(page: Page, locale: Locale): Promise<void> {
  await page.locator('#btn-menu').click();
  await page.locator(`#menu [data-lang="${locale}"]`).click();
}
