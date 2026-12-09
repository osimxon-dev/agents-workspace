import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main } from '../src/cli.js';
import { APP_NAME, readControlFile, userDataDir } from '../src/client.js';
import { json, makeRig, worker, type Rig } from './helpers.js';

const desktopPackage = JSON.parse(
  await readFile(join(dirname(fileURLToPath(import.meta.url)), '../../desktop/package.json'), 'utf8'),
) as { name: string; productName?: string };

describe('the profile folder is the one the app really uses', () => {
  it('APP_NAME is the app name Electron derives its userData folder from', () => {
    // Electron prefers a top-level productName over name. If one is ever added, the folder moves and this test says so.
    expect(desktopPackage.productName).toBeUndefined();
    expect(desktopPackage.name).toBe(APP_NAME);
  });

  it('builds <appData>/<name> on each platform', () => {
    const home = '/h';
    expect(userDataDir({ env: {}, platform: 'linux', home })).toBe('/h/.config/@agentlounge/desktop');
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '' }, platform: 'linux', home })).toBe(
      '/h/.config/@agentlounge/desktop',
    );
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '/x' }, platform: 'linux', home })).toBe('/x/@agentlounge/desktop');
    expect(userDataDir({ env: {}, platform: 'darwin', home })).toBe(
      '/h/Library/Application Support/@agentlounge/desktop',
    );
    expect(userDataDir({ env: {}, platform: 'win32', home })).toBe(
      join('/h', 'AppData', 'Roaming', '@agentlounge', 'desktop'),
    );
    expect(userDataDir({ env: { APPDATA: '/a' }, platform: 'win32', home })).toBe('/a/@agentlounge/desktop');
  });

  it('AGENTLOUNGE_USER_DATA wins over the default on every platform', () => {
    for (const platform of ['linux', 'darwin', 'win32'] as const)
      expect(
        userDataDir({
          env: { AGENTLOUNGE_USER_DATA: '/custom', XDG_CONFIG_HOME: '/x', APPDATA: '/a' },
          platform,
          home: '/h',
        }),
      ).toBe('/custom');
  });
});

describe('default profile (no AGENTLOUNGE_USER_DATA, temporary HOME)', () => {
  let rig: Rig;
  beforeEach(async () => {
    rig = await makeRig({ env: {} });
  });
  afterEach(async () => {
    await rig.close();
  });

  /** The app writes cli.json here: ~/.config/@agentlounge/desktop/cli.json (the folder a running app really has). */
  const appFolder = () => join(rig.env.home, '.config', '@agentlounge', 'desktop');
  async function appWritesControlFile(): Promise<void> {
    await rig.writeControl();
    await mkdir(appFolder(), { recursive: true });
    await writeFile(join(appFolder(), 'cli.json'), await readFile(join(rig.dir, 'data', 'cli.json')));
  }

  it('reads the file from where the app wrote it', async () => {
    await appWritesControlFile();
    expect(readControlFile(rig.env).token).toBe('test-token');
  });

  it('`list` reaches the app through the default folder', async () => {
    await appWritesControlFile();
    rig.setHandler((_req, _body, res) =>
      json(res, 200, { agents: [worker('3f9a1c2e-0000-4000-8000-000000000001', 'Ada')] }),
    );
    expect(await main(['list'], rig.env, '0.1.0')).toBe(0);
    expect(rig.out.join('\n')).toContain('Ada');
  });

  it('does not look in the old, wrong folder', async () => {
    await mkdir(join(rig.env.home, '.config', 'AgentLounge'), { recursive: true });
    await rig.writeControl();
    await writeFile(
      join(rig.env.home, '.config', 'AgentLounge', 'cli.json'),
      await readFile(join(rig.dir, 'data', 'cli.json')),
    );
    expect(await main(['list'], rig.env, '0.1.0')).toBe(3);
  });
});
