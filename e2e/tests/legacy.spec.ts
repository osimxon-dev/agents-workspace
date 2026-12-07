import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { storageGet } from '../helpers/app';
import { tr } from '../helpers/i18n';
import { expect, test } from '../helpers/test';
import type { Page } from '@playwright/test';

/** Leaves only the given keys in the page's browser storage, as an install from before the rename would have them. */
async function seedStorage(page: Page, keys: Record<string, string>): Promise<void> {
  await page.evaluate((k) => {
    localStorage.clear();
    for (const [key, v] of Object.entries(k)) localStorage.setItem(key, v);
  }, keys);
}

test('olam.* settings in browser storage are copied to agentlounge.* and used on the next start', async ({
  launch,
  close,
  profile,
}) => {
  const project = join(profile.root, 'old-project');
  mkdirSync(project);
  const first = await launch();
  // Wait for the welcome dialog to have opened, so nothing writes agentlounge.welcomed after the seed (it is not closed).
  await expect(first.page.locator('#welcome')).toHaveAttribute('open', '');
  await seedStorage(first.page, { 'olam.locale': 'en', 'olam.welcomed': '1', 'olam.lastFolder': project });
  await close(first);

  const second = await launch();
  const { page } = second;
  expect(await storageGet(page, 'agentlounge.locale')).toBe('en');
  expect(await storageGet(page, 'agentlounge.welcomed')).toBe('1');
  expect(await storageGet(page, 'agentlounge.lastFolder')).toBe(project);
  // The old keys stay where they were.
  expect(await storageGet(page, 'olam.locale')).toBe('en');
  expect(await storageGet(page, 'olam.lastFolder')).toBe(project);
  // And the app uses them: English, no first-open dialog, last folder filled in.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('#btn-add')).toHaveText(tr('en', 'bar.add'));
  await expect(page.locator('#welcome')).not.toHaveAttribute('open');
  await page.locator('#btn-add').click();
  await expect(page.locator('#add-folder')).toHaveValue(project);
});

test('an agentlounge.* value that already exists is not overwritten by the old olam.* one', async ({
  launch,
  close,
}) => {
  const first = await launch();
  await expect(first.page.locator('#welcome')).toHaveAttribute('open', '');
  await seedStorage(first.page, { 'olam.locale': 'en', 'agentlounge.locale': 'ru', 'olam.welcomed': '1' });
  await close(first);

  const second = await launch();
  expect(await storageGet(second.page, 'agentlounge.locale')).toBe('ru');
  expect(await storageGet(second.page, 'agentlounge.welcomed')).toBe('1');
  await expect(second.page.locator('html')).toHaveAttribute('lang', 'ru');
  await expect(second.page.locator('#btn-add')).toHaveText(tr('ru', 'bar.add'));
});
