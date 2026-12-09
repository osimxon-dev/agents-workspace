// Olam -> AgentLounge carry-over: edge cases of the env takeover and the profile/file migration.
// Every folder is a temp folder; nothing under the real userData or ~/.config is touched.
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyLegacyEnv, LEGACY_USER_DATA_NAMES, migrateUserData } from '../src/main/legacy.js';

const tmp = (): Promise<string> => mkdtemp(join(tmpdir(), 'agentlounge-legacy-'));
async function put(dir: string, files: Record<string, string>): Promise<void> {
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(dir, name, '..'), { recursive: true });
    await writeFile(join(dir, name), text);
  }
}
const read = (dir: string, name: string): Promise<string> => readFile(join(dir, name), 'utf8');

describe('applyLegacyEnv edge cases', () => {
  it('an empty OLAM_ value is still taken over; an empty AGENTLOUNGE_ value still wins', () => {
    const env: NodeJS.ProcessEnv = { OLAM_A: '', OLAM_B: 'old', AGENTLOUNGE_B: '' };
    expect(applyLegacyEnv(env)).toEqual(['OLAM_A']);
    expect(env).toEqual({ OLAM_A: '', AGENTLOUNGE_A: '', OLAM_B: 'old', AGENTLOUNGE_B: '' });
  });

  it('only the exact upper-case OLAM_ prefix counts', () => {
    const env: NodeJS.ProcessEnv = { olam_x: '1', XOLAM_Y: '2', OLAMZ: '3', Olam_W: '4' };
    expect(applyLegacyEnv(env)).toEqual([]);
    expect(Object.keys(env).sort()).toEqual(['OLAMZ', 'Olam_W', 'XOLAM_Y', 'olam_x']);
  });

  it('a bare OLAM_ maps to a bare AGENTLOUNGE_ and a second call takes nothing again', () => {
    const env: NodeJS.ProcessEnv = { OLAM_: 'v', OLAM_USER_DATA: '/x' };
    expect(applyLegacyEnv(env).sort()).toEqual(['OLAM_', 'OLAM_USER_DATA']);
    expect(env['AGENTLOUNGE_']).toBe('v');
    expect(env['AGENTLOUNGE_USER_DATA']).toBe('/x');
    expect(applyLegacyEnv(env)).toEqual([]);
  });

  it('undefined OLAM_ values are skipped', () => {
    const env: NodeJS.ProcessEnv = { OLAM_U: undefined };
    expect(applyLegacyEnv(env)).toEqual([]);
    expect('AGENTLOUNGE_U' in env).toBe(false);
  });

  it('the old folder names are the package name first, then the product name', () => {
    expect(LEGACY_USER_DATA_NAMES).toEqual(['@olam/desktop', 'Olam']);
  });
});

describe('migrateUserData edge cases', () => {
  it("Chromium's single-instance lock files are never copied; files that only look alike are", async () => {
    const root = await tmp();
    const old = join(root, 'Olam');
    const next = join(root, 'AgentLounge');
    await put(old, {
      'olam.db': 'db',
      SingletonLock: 'l',
      SingletonCookie: 'c',
      SingletonSocket: 's',
      lockfile: 'x',
      'sub/lockfile': 'x',
      'lockfile.bak': 'keep',
      'MySingletonLock.txt': 'keep',
    });
    const r = migrateUserData(next, [old]);
    expect(r.copiedFrom).toBe(old);
    const all = (await readdir(next, { recursive: true })).map(String).sort();
    expect(all).toEqual(['MySingletonLock.txt', 'agentlounge.db', 'lockfile.bak', 'sub'].sort());
  });

  it('a legacy dir that resolves to userData itself is skipped (no self-copy), the next one is used', async () => {
    const root = await tmp();
    const next = join(root, 'AgentLounge');
    const old = join(root, '@olam', 'desktop');
    await put(old, { 'olam.db': 'from-old' });
    await mkdir(next, { recursive: true });
    const r = migrateUserData(next, [join(root, 'x', '..', 'AgentLounge'), old]);
    expect(r.copiedFrom).toBe(old);
    expect(await read(next, 'agentlounge.db')).toBe('from-old');
  });

  it('relative legacy paths are resolved before use', async () => {
    const root = await tmp();
    const old = join(root, 'Olam');
    await put(old, { 'olam.db': 'db' });
    const r = migrateUserData(join(root, 'AgentLounge'), [relative(process.cwd(), old)]);
    expect(r.copiedFrom).toBe(old);
  });

  it('files already in userData are never overwritten by the folder copy', async () => {
    const root = await tmp();
    const old = join(root, 'Olam');
    const next = join(root, 'AgentLounge');
    await put(old, { 'olam.db': 'db', Preferences: 'old prefs' });
    await put(next, { Preferences: 'new prefs' });
    migrateUserData(next, [old]);
    expect(await read(next, 'Preferences')).toBe('new prefs');
  });

  it('after a folder copy the old folder still has every file, unchanged', async () => {
    const root = await tmp();
    const old = join(root, 'Olam');
    await put(old, { 'olam.db': 'db', 'olam.db-wal': 'w', 'logs/olam.log': 'l' });
    migrateUserData(join(root, 'AgentLounge'), [old]);
    expect((await readdir(old, { recursive: true })).map(String).sort()).toEqual(
      ['logs', 'logs/olam.log', 'olam.db', 'olam.db-wal'].sort(),
    );
    expect(await read(old, 'olam.db')).toBe('db');
  });

  it('a -wal or -shm file without olam.db is not renamed (it must never pair with another database)', async () => {
    const dir = await tmp();
    await put(dir, { 'olam.db-wal': 'w', 'olam.db-shm': 's' });
    const r = migrateUserData(dir, []);
    expect(r.renamed).toEqual([]);
    expect(existsSync(join(dir, 'agentlounge.db-wal'))).toBe(false);
  });

  it('olam.db is taken but an existing agentlounge.db-wal is not replaced by the old one', async () => {
    const dir = await tmp();
    await put(dir, { 'olam.db': 'db', 'olam.db-wal': 'old-wal', 'agentlounge.db-wal': 'new-wal' });
    const r = migrateUserData(dir, []);
    expect(r.renamed).toEqual(['olam.db']);
    expect(await read(dir, 'agentlounge.db-wal')).toBe('new-wal');
  });

  it('when the new database exists, no old folder is copied, but a lone old log is still taken (copied)', async () => {
    const root = await tmp();
    const old = join(root, 'Olam');
    const next = join(root, 'AgentLounge');
    await put(old, { 'olam.db': 'old', Preferences: 'p' });
    await put(next, { 'agentlounge.db': 'new', 'logs/olam.log': 'old log' });
    const r = migrateUserData(next, [old]);
    expect(r).toEqual({ copiedFrom: null, renamed: [join('logs', 'olam.log')] });
    expect(existsSync(join(next, 'Preferences'))).toBe(false);
    expect(await read(next, 'logs/agentlounge.log')).toBe('old log');
    expect(await read(next, 'logs/olam.log')).toBe('old log');
  });

  it('a legacy path that is a file, not a folder, throws (src/main/index.ts:36-45 catches it and starts without migrating)', async () => {
    const root = await tmp();
    const notDir = join(root, 'Olam');
    await writeFile(notDir, 'i am a file');
    expect(() => migrateUserData(join(root, 'AgentLounge'), [notDir])).toThrow();
  });
});
