import { dismissWelcome } from '../helpers/app';
import { chooseLanguage, tr, type Locale } from '../helpers/i18n';
import { expect, test } from '../helpers/test';
import type { Page } from '@playwright/test';

async function expectLanguage(page: Page, l: Locale): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('lang', l);
  await expect(page.locator('#btn-add')).toHaveText(tr(l, 'bar.add'));
  await expect(page.locator('#view-office')).toHaveText(tr(l, 'tab.office'));
  await expect(page.locator('#view-terminal')).toHaveText(tr(l, 'tab.terminal'));
  await expect(page.locator('#view-chat')).toHaveText(tr(l, 'tab.chat'));
  await expect(page.locator('#menu-about')).toHaveText(tr(l, 'menu.about'));
  await expect(page.locator('#menu-lang-label')).toHaveText(tr(l, 'bar.language'));
  await expect(page.locator('#btn-menu')).toHaveAttribute('aria-label', tr(l, 'bar.menu'));
  for (const other of ['uz', 'en', 'ru'] as const) {
    await expect(page.locator(`#menu [data-lang="${other}"]`)).toHaveAttribute('aria-pressed', String(other === l));
  }
}

test('switching the language between uz, en and ru changes the texts on screen', async ({ launch }) => {
  const { page } = await launch();
  await dismissWelcome(page);
  // A fresh profile starts in Uzbek (the saved default), whatever the system language is.
  await expectLanguage(page, 'uz');
  // The three languages really differ for the checked label, so a switch is visible.
  expect(new Set([tr('uz', 'bar.add'), tr('en', 'bar.add'), tr('ru', 'bar.add')]).size).toBe(3);
  for (const l of ['en', 'ru', 'uz'] as const) {
    await chooseLanguage(page, l);
    await expectLanguage(page, l);
    // The menu closes and focus goes back to the ⋯ button.
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#btn-menu')).toBeFocused();
  }
});
