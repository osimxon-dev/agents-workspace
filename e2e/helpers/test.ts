// The Playwright `test` every spec uses. Each test gets a fresh temporary profile (removed afterwards) and a `launch`
// that starts the app on it; `close` quits it (tests that reopen the app call launch again with the same profile).
// Playwright's own `use.trace` / `use.screenshot` only cover its built-in browser page, so for Electron this fixture
// records a trace per launch and, when a test fails, attaches the traces and a screenshot of every window still open.
import { test as base } from '@playwright/test';
import { rmSync } from 'node:fs';
import { closeApp, createProfile, launchApp, removeProfile, type Profile, type Running } from './app';

export { expect } from '@playwright/test';

interface Fixtures {
  profile: Profile;
  launch: () => Promise<Running>;
  close: (r: Running) => Promise<void>;
}

interface Session {
  r: Running;
  trace: string;
  closed: boolean;
}

export const test = base.extend<Fixtures & { sessions: Session[] }>({
  // Playwright reads a fixture's dependencies from this destructuring, so it must stay an (empty) object pattern.
  // eslint-disable-next-line no-empty-pattern
  profile: async ({}, use) => {
    const p = createProfile();
    await use(p);
    removeProfile(p);
  },
  // eslint-disable-next-line no-empty-pattern -- same as above
  sessions: async ({}, use, testInfo) => {
    const sessions: Session[] = [];
    await use(sessions);
    const failed = testInfo.status !== testInfo.expectedStatus;
    for (const [i, s] of sessions.entries()) {
      if (!s.closed) {
        if (failed) {
          const shot = testInfo.outputPath(`window-${i + 1}.png`);
          await s.r.page.screenshot({ path: shot }).then(
            () => testInfo.attachments.push({ name: `window-${i + 1}`, path: shot, contentType: 'image/png' }),
            () => {
              /* window already gone */
            },
          );
        }
        await s.r.app
          .context()
          .tracing.stop({ path: s.trace })
          .catch(() => {
            /* app already gone */
          });
        await closeApp(s.r).catch(() => {
          /* app already gone */
        });
      }
      if (failed) testInfo.attachments.push({ name: `trace-${i + 1}`, path: s.trace, contentType: 'application/zip' });
      else rmSync(s.trace, { force: true });
    }
  },
  launch: async ({ profile, sessions }, use, testInfo) => {
    await use(async () => {
      const r = await launchApp(profile);
      await r.app.context().tracing.start({ screenshots: true, snapshots: true, title: testInfo.title });
      sessions.push({ r, trace: testInfo.outputPath(`trace-${sessions.length + 1}.zip`), closed: false });
      return r;
    });
  },
  close: async ({ sessions }, use) => {
    await use(async (r) => {
      const s = sessions.find((x) => x.r === r);
      if (!s || s.closed) return;
      await r.app.context().tracing.stop({ path: s.trace });
      await closeApp(r);
      s.closed = true;
    });
  },
});
