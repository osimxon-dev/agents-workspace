import { claudeCalls, OPTIONAL_ART, splitMissingArt } from '../helpers/app';
import { expect, test } from '../helpers/test';

test('opens the real app window with the right title and an error-free console', async ({ launch, profile }) => {
  const { app, page, consoleErrors, pageErrors } = await launch();
  // paint() sets the title to "AgentLounge · <workers>"; Electron copies it to the window.
  await expect(page).toHaveTitle('AgentLounge · 0');
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getTitle())).toBe('AgentLounge · 0');
  // Real preload bridge, not the browser demo: the header has no "· demo" suffix and the page has no Node.
  await expect(page.locator('#room-name')).toHaveText('AgentLounge');
  expect(await page.evaluate(() => ({ bridge: typeof window.agentlounge?.agents.invoke, node: typeof (globalThis as { require?: unknown }).require }))).toEqual({ bridge: 'function', node: 'undefined' });
  // The first-open check has run (through the fake claude) once the welcome dialog enables "Add worker".
  await expect(page.locator('#welcome [data-welcome-add]')).toBeEnabled();
  expect(claudeCalls(profile)).toContain('--version');

  expect(pageErrors).toEqual([]);
  const { missingArt, other } = splitMissingArt(consoleErrors);
  expect(other).toEqual([]);
  // Only the optional art the page itself reports as missing may have logged a load failure.
  const assets = await page.locator('html').getAttribute('data-assets');
  const loaded = Number(assets?.split('/')[0]);
  expect(assets).toBe(`${loaded}/${OPTIONAL_ART.length}`);
  expect(missingArt).toHaveLength(OPTIONAL_ART.length - loaded);
});
