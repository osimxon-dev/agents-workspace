import { dismissWelcome, savedSettings, storageGet } from '../helpers/app';
import { chooseLanguage, tr } from '../helpers/i18n';
import { expect, test } from '../helpers/test';

test('the chosen language is saved and comes back after the app is closed and opened again', async ({
  launch,
  close,
}) => {
  const first = await launch();
  await dismissWelcome(first.page);
  await chooseLanguage(first.page, 'ru');
  await expect(first.page.locator('#btn-add')).toHaveText(tr('ru', 'bar.add'));
  // Saved twice: browser storage right away, the database through a fire-and-forget IPC call (wait for it).
  expect(await storageGet(first.page, 'agentlounge.locale')).toBe('ru');
  await expect.poll(async () => (await savedSettings(first.page)).locale).toBe('ru');
  await close(first);

  const second = await launch();
  await expect(second.page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(second.page.locator('#btn-add')).toHaveText(tr('ru', 'bar.add'));
  await expect(second.page.locator('#menu [data-lang="ru"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await storageGet(second.page, 'agentlounge.locale')).toBe('ru');
  expect((await savedSettings(second.page)).locale).toBe('ru');
  // The first-open dialog was seen before the restart and does not come back.
  await expect(second.page.locator('#welcome')).not.toHaveAttribute('open');
});

test('the language saved in the database is used when browser storage has none', async ({ launch, close }) => {
  const first = await launch();
  await dismissWelcome(first.page);
  await chooseLanguage(first.page, 'en');
  await expect.poll(async () => (await savedSettings(first.page)).locale).toBe('en');
  // Only the browser copy goes away (as after clearing site data); the database keeps "en".
  await first.page.evaluate(() => localStorage.removeItem('agentlounge.locale'));
  await close(first);

  const second = await launch();
  expect(await storageGet(second.page, 'agentlounge.locale')).toBeNull();
  await expect(second.page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(second.page.locator('#btn-add')).toHaveText(tr('en', 'bar.add'));
});
