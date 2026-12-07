import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { claudeCalls, dismissWelcome } from '../helpers/app';
import { tr } from '../helpers/i18n';
import { expect, test } from '../helpers/test';

test('an empty folder field shows "enter a folder" and adds nothing', async ({ launch }) => {
  const { page } = await launch();
  await dismissWelcome(page);
  await page.locator('#btn-add').click();
  const dlg = page.locator('#add-dialog');
  await expect(dlg).toHaveAttribute('open', '');
  await page.locator('#add-folder').fill('   ');
  await dlg.locator('button[type=submit]').click();
  await expect(dlg.locator('[data-error]')).toBeVisible();
  await expect(dlg.locator('[data-error]')).toHaveText(tr('uz', 'add.errorFolder'));
  await expect(page.locator('#add-folder')).toBeFocused();
  await expect(dlg).toHaveAttribute('open', '');
});

test('a folder that does not exist, or a file, shows the "folder not found" error with its path', async ({
  launch,
  profile,
}) => {
  const { page } = await launch();
  await dismissWelcome(page);
  await page.locator('#btn-add').click();
  const dlg = page.locator('#add-dialog');
  const error = dlg.locator('[data-error]');
  const missing = join(profile.root, 'no-such-project');
  const file = join(profile.root, 'not-a-folder.txt');
  writeFileSync(file, 'a file, not a folder\n');

  for (const path of [missing, file]) {
    await page.locator('#add-folder').fill(path);
    await dlg.locator('button[type=submit]').click();
    // main answers folder_not_found with the full path; the form shows it in the user's language.
    await expect(error).toHaveText(
      tr('uz', 'add.errorSpawn', { msg: tr('uz', 'err.folder_not_found', { detail: path }) }),
    );
    await expect(error).toBeVisible();
    await expect(dlg).toHaveAttribute('open', '');
    // The submit button is usable again for a corrected path.
    await expect(dlg.locator('button[type=submit]')).toHaveText(tr('uz', 'add.submit'));
  }
  // Nothing was added and no claude session was started (the fake only saw the first-open check).
  await expect(page).toHaveTitle('AgentLounge · 0');
  expect(claudeCalls(profile).every((c) => c === '--version' || c === 'auth status')).toBe(true);
});
