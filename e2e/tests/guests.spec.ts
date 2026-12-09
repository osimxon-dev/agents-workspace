// A `claude` session started in a terminal shows up in the office as a guest. A transcript file in the test's own HOME
// (~/.claude/projects) stands in for that session: no real claude runs and the real ~/.claude is never read.
import { mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AgentEvent } from '@agentlounge/shared';
import { dismissWelcome } from '../helpers/app';
import { tr } from '../helpers/i18n';
import { expect, test } from '../helpers/test';

const ID = '7c2e9b14-5a3d-4f60-8e21-9d0c4b7a1e90';
const SECRET = 'SECRET-e2e-guest-text';

test('a terminal session is shown as an external guest: info only, and no transcript text reaches the page', async ({
  profile,
  launch,
}) => {
  const dir = join(profile.home, '.claude', 'projects', '-home-demo-site');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${ID}.jsonl`);
  const lines = [
    { type: 'summary', summary: `title ${SECRET}` },
    { type: 'user', cwd: '/home/demo/site', message: { role: 'user', content: `hello ${SECRET}` } },
  ];
  writeFileSync(file, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');

  const { page } = await launch();
  await dismissWelcome(page);
  // Record every event the page gets from main, from the next load on.
  await page.addInitScript(() => {
    const w = window as unknown as { __events: unknown[] };
    w.__events = [];
    window.agentlounge?.agents.onEvent((e) => w.__events.push(e));
  });
  await page.reload();

  // The team list is in the Chat tab.
  await page.locator('#view-chat').click();
  // The team list names the guest with the "external" tag; it is not counted as a worker.
  const row = page.locator(`#team [data-guest="${ID}"]`);
  await expect(row).toContainText('site');
  await expect(row).toContainText(tr('uz', 'guest.tag'));
  await expect(page.locator('#team [data-summary-text]')).toHaveText(tr('uz', 'summary.none'));

  // A click opens the information view: name, folder, last activity. No control at all (only the close button).
  await row.click();
  const panel = page.locator('#panel');
  await expect(panel).toHaveAttribute('open', '');
  await expect(panel.locator('[data-panel-title]')).toHaveText('site');
  await expect(panel.locator('.guest-facts')).toContainText('/home/demo/site');
  await expect(panel.locator('.guest-facts')).toContainText(tr('uz', 'guest.lastActive'));
  await expect(panel.locator('button')).toHaveCount(1);
  await expect(page.locator('#btn-stop')).toBeHidden();

  // What crossed from main to the page: metadata only.
  const events = (await page.evaluate(() => (window as unknown as { __events: AgentEvent[] }).__events)) ?? [];
  const guests = events.filter((e) => e.type === 'guests.updated');
  expect(guests.length).toBeGreaterThan(0);
  const last = guests.at(-1)!;
  expect(last.type === 'guests.updated' && last.payload.guests.map((g) => Object.keys(g).sort())).toEqual([
    ['id', 'lastActiveAt', 'name', 'projectPath'],
  ]);
  expect(JSON.stringify(events)).not.toContain(SECRET);
  expect(await page.content()).not.toContain(SECRET);

  // Once the transcript is older than 10 minutes, the next refresh (every 10 s) takes the guest out.
  await panel.locator('[data-panel-close]').click();
  const old = (Date.now() - 20 * 60_000) / 1000;
  utimesSync(file, old, old);
  await expect(row).toHaveCount(0, { timeout: 20_000 });
});
