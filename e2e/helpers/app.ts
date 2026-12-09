// Starts and stops the built desktop app (apps/desktop/out) for one test, fully isolated from the real machine:
// its own temporary profile folder, its own HOME and XDG folders, and a fake `claude` first on PATH.
import { _electron, expect, type ElectronApplication, type Page } from '@playwright/test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';

export const REPO_ROOT = resolve(__dirname, '../..');
export const DESKTOP_DIR = join(REPO_ROOT, 'apps/desktop');
export const MAIN_JS = join(DESKTOP_DIR, 'out/main/index.js');
export const FAKE_BIN = resolve(__dirname, '../fixtures/bin');

/** The Electron binary the desktop app is built against (the `electron` package exports its path). */
const electronBin = createRequire(join(DESKTOP_DIR, 'package.json'))('electron') as unknown as string;

/** One test's private world. Everything the app writes lands under `root`, which is removed after the test. */
export interface Profile {
  root: string;
  /** TEAMHOUSE_USER_DATA: database, journal, Local Storage. Reused when a test reopens the app. */
  userData: string;
  /** HOME and XDG_* point here, so neither the real ~/.claude nor ~/.config (old Olam profile) is ever read. */
  home: string;
  /** The fake claude appends each call's arguments here. */
  claudeLog: string;
}

export function createProfile(): Profile {
  const root = mkdtempSync(join(tmpdir(), 'teamhouse-e2e-'));
  const p: Profile = {
    root,
    userData: join(root, 'userData'),
    home: join(root, 'home'),
    claudeLog: join(root, 'claude-calls.log'),
  };
  mkdirSync(p.userData, { recursive: true });
  mkdirSync(join(p.home, '.config'), { recursive: true });
  return p;
}

export function removeProfile(p: Profile): void {
  rmSync(p.root, { recursive: true, force: true, maxRetries: 3 });
}

/** The arguments of every fake claude call so far, one entry per call. */
export function claudeCalls(p: Profile): string[] {
  if (!existsSync(p.claudeLog)) return [];
  return readFileSync(p.claudeLog, 'utf8')
    .split('\n')
    .filter((l) => l !== '');
}

/**
 * The inherited environment without anything that changes how the app starts (dev server URL, run-as-node, smoke
 * switches, old OLAM_* names that applyLegacyEnv would revive), plus the isolation variables.
 */
export function isolatedEnv(p: Profile): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined) continue;
    if (/^(TEAMHOUSE_|AGENTLOUNGE_|OLAM_|ELECTRON_|CLAUDE|ANTHROPIC_)/.test(k) || k === 'LC_ALL') continue;
    env[k] = v;
  }
  return {
    ...env,
    PATH: `${FAKE_BIN}${delimiter}${process.env['PATH'] ?? ''}`,
    HOME: p.home,
    XDG_CONFIG_HOME: join(p.home, '.config'),
    XDG_DATA_HOME: join(p.home, '.local/share'),
    XDG_CACHE_HOME: join(p.home, '.cache'),
    LANG: 'en_US.UTF-8',
    // A corepack shim must not fetch anything from the network under the empty HOME (the doctor runs `pnpm --version`).
    COREPACK_ENABLE_NETWORK: '0',
    TEAMHOUSE_USER_DATA: p.userData,
    TEAMHOUSE_E2E_CLAUDE_LOG: p.claudeLog,
  };
}

export interface Running {
  app: ElectronApplication;
  page: Page;
  /** Renderer console messages of level "error" (text and source), collected from the moment the app started. */
  consoleErrors: string[];
  /** Uncaught exceptions in the renderer. */
  pageErrors: string[];
}

/** Starts the app on `profile` and waits until the page has drawn its labels (main.ts start-up finished). */
export async function launchApp(p: Profile): Promise<Running> {
  if (!existsSync(MAIN_JS)) throw new Error(`${MAIN_JS} is missing: run \`pnpm build\` before \`pnpm e2e\``);
  const app = await _electron.launch({
    executablePath: electronBin,
    args: [DESKTOP_DIR],
    cwd: p.root,
    env: isolatedEnv(p),
    timeout: 30_000,
  });
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  // Attached as early as Playwright allows, but a fast machine can log the first load's earliest messages before this
  // runs (seen on CI). A test that asserts on the console reloads the page first and checks that load (launch.spec.ts).
  app.context().on('console', (m) => {
    if (m.type() !== 'error') return;
    const loc = m.location();
    consoleErrors.push(`${m.text()}${loc.url ? ` (${loc.url}:${loc.lineNumber})` : ''}`);
  });
  app.context().on('weberror', (e) => {
    pageErrors.push(e.error().message);
  });
  const page = await app.firstWindow();
  await waitForStartup(page);
  return { app, page, consoleErrors, pageErrors };
}

/** main.ts is done when the labels are set; the office has tried its optional art when <html data-assets> exists. */
export async function waitForStartup(page: Page): Promise<void> {
  await expect(page.locator('#btn-add')).not.toHaveText('');
  await expect(page.locator('html')).toHaveAttribute('data-assets', /^\d+\/\d+$/);
}

/** Quits through Electron (app.quit), so Local Storage and SQLite are flushed like on a normal close. */
export async function closeApp(r: Running): Promise<void> {
  await r.app.close();
}

/** The first-open dialog opens asynchronously on a fresh profile; close it with "Later" so it never blocks a click. */
export async function dismissWelcome(page: Page): Promise<void> {
  const dlg = page.locator('#welcome');
  await expect(dlg).toHaveAttribute('open', '');
  await dlg.locator('[data-welcome-later]').click();
  await expect(dlg).not.toHaveAttribute('open');
}

/**
 * The optional prototype art (apps/desktop/src/renderer/office/assets.ts, LICENSES.md) is git-ignored and absent from
 * the official build: the office then draws everything by code. Chromium still logs one "Failed to load resource" line
 * per missing image. Exactly those lines, and nothing else, are split off here; the caller checks their number
 * against what the page itself reports as missing (<html data-assets>).
 */
export const OPTIONAL_ART = [
  'body.png',
  'shadow.png',
  'hairs.png',
  'hairs2.png',
  'office-tilemap.png',
  'outfit1.png',
  'outfit2.png',
  'outfit3.png',
  'outfit4.png',
  'outfit5.png',
  'outfit6.png',
];
const missingArtLine = new RegExp(
  `^Failed to load resource: net::ERR_FILE_NOT_FOUND \\(file://.*/out/renderer/proto/(${OPTIONAL_ART.map((n) => n.replace('.', '\\.')).join('|')}):0\\)$`,
);
export function splitMissingArt(errors: readonly string[]): { missingArt: string[]; other: string[] } {
  const missingArt = errors.filter((e) => missingArtLine.test(e));
  return { missingArt, other: errors.filter((e) => !missingArtLine.test(e)) };
}

/** Reads one Local Storage value of the page. */
export function storageGet(page: Page, key: string): Promise<string | null> {
  return page.evaluate((k) => localStorage.getItem(k), key);
}

/** The settings saved in the app's SQLite database, read through the real preload bridge. */
export async function savedSettings(page: Page): Promise<{ locale: string }> {
  const r = await page.evaluate(() => window.teamhouse!.agents.invoke('settings.get', {}));
  if (!r.ok) throw new Error(`settings.get failed: ${r.error.code}`);
  return r.data;
}
