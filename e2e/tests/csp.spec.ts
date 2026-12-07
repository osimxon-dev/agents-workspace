import { dismissWelcome } from '../helpers/app';
import { chooseLanguage } from '../helpers/i18n';
import { expect, test } from '../helpers/test';

declare global {
  interface Window {
    __cspViolations?: string[];
    __inlineRan?: boolean;
  }
}

const POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'";

test('the built page keeps its Content-Security-Policy and nothing in normal use violates it', async ({ launch }) => {
  const { page, consoleErrors } = await launch();
  // Record violations from the very start of a load: install the listener, then load the page again.
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__cspViolations!.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  await page.reload();
  await expect(page.locator('#btn-add')).not.toHaveText('');
  await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', POLICY);

  // Normal use: welcome, every language, the three menu panels, the add-worker form.
  await dismissWelcome(page);
  for (const l of ['en', 'ru', 'uz'] as const) await chooseLanguage(page, l);
  for (const item of ['#menu-about', '#menu-doctor', '#menu-changes']) {
    await page.locator('#btn-menu').click();
    await page.locator(item).click();
    await expect(page.locator('#panel')).toHaveAttribute('open', '');
    await page.locator('#panel [data-panel-close]').click();
    await expect(page.locator('#panel')).not.toHaveAttribute('open');
  }
  await page.locator('#btn-add').click();
  await page.locator('#add-dialog [data-cancel]').click();
  await expect(page.locator('#add-dialog')).not.toHaveAttribute('open');

  expect(await page.evaluate(() => window.__cspViolations)).toEqual([]);
  expect(consoleErrors.filter((e) => /Content Security Policy|Refused to/i.test(e))).toEqual([]);

  // Control: the detector does see a violation, and the policy really blocks an inline script.
  await page.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.__inlineRan = true';
    document.head.append(s);
  });
  await expect.poll(() => page.evaluate(() => window.__cspViolations!.length)).toBe(1);
  expect(await page.evaluate(() => window.__cspViolations![0])).toMatch(/^script-src(-elem)? inline$/);
  expect(await page.evaluate(() => window.__inlineRan)).toBeUndefined();
});
