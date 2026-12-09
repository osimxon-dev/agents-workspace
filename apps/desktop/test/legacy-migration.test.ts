// Renames Olam -> AgentLounge -> TeamHouse: data written under the old names is read under the new names (plan R).
// Every folder is a temp folder; nothing under the real ~/.config is touched.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AgentSession } from '@teamhouse/shared';
import { SqliteStore } from '../src/main/store.js';
import { createLogger } from '../src/main/log.js';
import { applyLegacyEnv, legacyProfileDirs, migrateProfile, migrateUserData } from '../src/main/legacy.js';
import { migrateStorageKeys } from '../src/renderer/legacy/legacy';

const worker: AgentSession = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Mira',
  role: 'backend',
  projectPath: '/p/site',
  spriteKey: 'a',
  status: 'idle',
  isCoordinator: false,
  startedAt: '2026-12-01T10:00:00.000Z',
} as AgentSession;
const tmp = (): Promise<string> => mkdtemp(join(tmpdir(), 'teamhouse-mig-'));

/** An old profile as the previous version left it: olam.db with a worker and a setting, logs/olam.log, a session file. */
async function oldProfile(dir: string): Promise<void> {
  await mkdir(join(dir, 'logs'), { recursive: true });
  await mkdir(join(dir, 'sessions'), { recursive: true });
  const s = new SqliteStore(join(dir, 'olam.db'));
  s.saveSession(worker);
  s.touchProject('/p/site', 'site');
  s.setSettings({ locale: 'ru' });
  s.close();
  await writeFile(join(dir, 'logs', 'olam.log'), '{"msg":"old line"}\n');
  await writeFile(join(dir, 'sessions', 'x.json'), '{"keep":1}');
  await writeFile(join(dir, 'SingletonLock'), 'lock');
}

describe('R: old env variables', () => {
  it('OLAM_* is taken over as TEAMHOUSE_*, a set TEAMHOUSE_* wins, the old name stays', () => {
    const env: NodeJS.ProcessEnv = { OLAM_USER_DATA: '/old', OLAM_REAL: '1', TEAMHOUSE_REAL: '0', OTHER: 'x' };
    expect(applyLegacyEnv(env).sort()).toEqual(['OLAM_USER_DATA']);
    expect(env['TEAMHOUSE_USER_DATA']).toBe('/old');
    expect(env['TEAMHOUSE_REAL']).toBe('0');
    expect(env['OLAM_USER_DATA']).toBe('/old');
    expect(env['TEAMHOUSE_OTHER']).toBeUndefined();
  });

  it('AGENTLOUNGE_* is taken over as TEAMHOUSE_*, beats OLAM_*, and a set TEAMHOUSE_* beats both', () => {
    const env: NodeJS.ProcessEnv = {
      AGENTLOUNGE_USER_DATA: '/agentlounge',
      OLAM_USER_DATA: '/olam',
      AGENTLOUNGE_REAL: '1',
      OLAM_REAL: '2',
      TEAMHOUSE_REAL: '0',
      OLAM_ONLY: 'o',
    };
    expect(applyLegacyEnv(env).sort()).toEqual(['AGENTLOUNGE_USER_DATA', 'OLAM_ONLY']);
    expect(env['TEAMHOUSE_USER_DATA']).toBe('/agentlounge');
    expect(env['TEAMHOUSE_REAL']).toBe('0');
    expect(env['TEAMHOUSE_ONLY']).toBe('o');
    expect(env['AGENTLOUNGE_USER_DATA']).toBe('/agentlounge'); // the old name stays
  });
});

describe('R: old profile folder (userData)', () => {
  it('first start: the old folder is copied, the database opens under the new name with the old workers and settings', async () => {
    const root = await tmp();
    const old = join(root, '@olam', 'desktop');
    const next = join(root, '@teamhouse', 'desktop');
    await oldProfile(old);

    const r = migrateUserData(next, [old]);
    expect(r.copiedFrom).toBe(old);
    expect(r.renamed).toEqual(expect.arrayContaining(['olam.db', join('logs', 'olam.log')]));

    const s = new SqliteStore(join(next, 'teamhouse.db'));
    expect(s.getSession(worker.id)?.name).toBe('Mira');
    expect(s.activeSessions().map((x) => x.id)).toEqual([worker.id]);
    expect(s.getSettings().locale).toBe('ru');
    s.close();
    expect(await readFile(join(next, 'sessions', 'x.json'), 'utf8')).toBe('{"keep":1}');
    expect(existsSync(join(next, 'SingletonLock'))).toBe(false);
    // nothing of the old profile was removed or renamed
    expect(existsSync(join(old, 'olam.db'))).toBe(true);
    expect(readFileSync(join(old, 'logs', 'olam.log'), 'utf8')).toBe('{"msg":"old line"}\n');
    expect(existsSync(join(old, 'teamhouse.db'))).toBe(false);
  });

  it('the journal keeps its old lines under teamhouse.log and new lines are appended', async () => {
    const root = await tmp();
    const old = join(root, 'old');
    const next = join(root, 'new');
    await oldProfile(old);
    migrateUserData(next, [old]);
    createLogger(join(next, 'logs', 'teamhouse.log')).info('app', 'after the rename');
    const lines = (await readFile(join(next, 'logs', 'teamhouse.log'), 'utf8')).trim().split('\n');
    expect(lines[0]).toBe('{"msg":"old line"}');
    expect(lines.length).toBe(2);
    expect(lines[1]).toContain('after the rename');
  });

  it('runs again without changing anything: the new database is never replaced by the old one', async () => {
    const root = await tmp();
    const old = join(root, 'old');
    const next = join(root, 'new');
    await oldProfile(old);
    migrateUserData(next, [old]);
    const s = new SqliteStore(join(next, 'teamhouse.db'));
    s.saveSession({ ...worker, id: '22222222-2222-4222-8222-222222222222', name: 'New' });
    s.close();
    const again = migrateUserData(next, [old]);
    expect(again).toEqual({ copiedFrom: null, renamed: [] });
    const s2 = new SqliteStore(join(next, 'teamhouse.db'));
    expect(
      s2
        .activeSessions()
        .map((x) => x.name)
        .sort(),
    ).toEqual(['Mira', 'New']);
    s2.close();
  });

  it('a fresh install (no old folder) changes nothing', async () => {
    const root = await tmp();
    expect(migrateUserData(join(root, 'new'), [join(root, 'none')])).toEqual({ copiedFrom: null, renamed: [] });
    expect(existsSync(join(root, 'new'))).toBe(false);
  });

  it('an explicit userData folder that holds old files (TEAMHOUSE_USER_DATA / OLAM_USER_DATA) gets copies; the originals stay', async () => {
    const dir = await tmp();
    await oldProfile(dir);
    const r = migrateUserData(dir, []);
    expect(r.copiedFrom).toBeNull();
    expect(r.renamed).toEqual(expect.arrayContaining(['olam.db', join('logs', 'olam.log')]));
    const s = new SqliteStore(join(dir, 'teamhouse.db'));
    expect(s.getSession(worker.id)?.name).toBe('Mira');
    s.close();
    expect(existsSync(join(dir, 'olam.db'))).toBe(true);
    expect(existsSync(join(dir, 'logs', 'olam.log'))).toBe(true);
  });

  it('the second old folder name is used when the first does not exist', async () => {
    const root = await tmp();
    const second = join(root, 'Olam');
    await oldProfile(second);
    const r = migrateUserData(join(root, 'new'), [join(root, '@olam', 'desktop'), second]);
    expect(r.copiedFrom).toBe(second);
    expect(existsSync(join(root, 'new', 'teamhouse.db'))).toBe(true);
  });
});

/** Minimal in-memory Storage. */
function memoryStorage(init: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(init));
  return {
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, String(v));
    },
    removeItem: (k) => {
      m.delete(k);
    },
    clear: () => m.clear(),
  };
}

describe('R: old browser-storage keys', () => {
  it('olam.welcomed, olam.lastFolder and olam.locale are readable as teamhouse.*', () => {
    const st = memoryStorage({
      'olam.welcomed': '1',
      'olam.lastFolder': '/p/site',
      'olam.locale': 'uz',
      unrelated: 'x',
    });
    expect(migrateStorageKeys(st).sort()).toEqual(['teamhouse.lastFolder', 'teamhouse.locale', 'teamhouse.welcomed']);
    expect(st.getItem('teamhouse.welcomed')).toBe('1');
    expect(st.getItem('teamhouse.lastFolder')).toBe('/p/site');
    expect(st.getItem('teamhouse.locale')).toBe('uz');
    expect(st.getItem('olam.welcomed')).toBe('1'); // the old key stays
    expect(st.getItem('teamhouse.unrelated')).toBeNull();
  });
  it('a value already saved under the new key is kept, and a second run writes nothing', () => {
    const st = memoryStorage({ 'olam.locale': 'uz', 'teamhouse.locale': 'en' });
    expect(migrateStorageKeys(st)).toEqual([]);
    expect(st.getItem('teamhouse.locale')).toBe('en');
    const st2 = memoryStorage({ 'olam.welcomed': '1' });
    migrateStorageKeys(st2);
    expect(migrateStorageKeys(st2)).toEqual([]);
  });
  it('unavailable storage does not throw', () => {
    const broken = {
      get length(): number {
        throw new Error('denied');
      },
    } as unknown as Storage;
    expect(migrateStorageKeys(broken)).toEqual([]);
  });
});

/** Everything under a folder as `relative path -> text`, to compare a folder before and after. */
async function snapshot(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const name of (await readdir(dir, { recursive: true })).map(String).sort()) {
    const full = join(dir, name);
    out[name] = (await stat(full)).isDirectory() ? '<dir>' : await readFile(full, 'utf8');
  }
  return out;
}

/** The profile of the AgentLounge version: agentlounge.db with a worker and a setting, its journal, Local Storage. */
async function agentLoungeProfile(dir: string): Promise<void> {
  await mkdir(join(dir, 'logs'), { recursive: true });
  await mkdir(join(dir, 'sessions'), { recursive: true });
  await mkdir(join(dir, 'Local Storage', 'leveldb'), { recursive: true });
  const s = new SqliteStore(join(dir, 'agentlounge.db'));
  s.saveSession(worker);
  s.setSettings({ locale: 'uz' });
  s.close();
  await writeFile(join(dir, 'agentlounge.db-wal'), 'wal-bytes');
  await writeFile(join(dir, 'agentlounge.db-shm'), 'shm-bytes');
  await writeFile(join(dir, 'logs', 'agentlounge.log'), '{"msg":"agentlounge line"}\n');
  await writeFile(join(dir, 'sessions', 'x.json'), '{"keep":2}');
  await writeFile(join(dir, 'Local Storage', 'leveldb', '000003.log'), 'ls');
  await writeFile(join(dir, 'SingletonLock'), 'lock');
  await writeFile(join(dir, 'SingletonSocket'), 'sock');
}

describe('TeamHouse: the AgentLounge profile folder is copied (temporary HOME, the real ~/.config is not touched)', () => {
  const layout = async (): Promise<{ home: string; appData: string; old: string; next: string }> => {
    const home = await tmp();
    const appData = join(home, '.config');
    return {
      home,
      appData,
      old: join(appData, '@agentlounge', 'desktop'),
      next: join(appData, '@teamhouse', 'desktop'),
    };
  };

  it('the old folders are looked for under appData, the AgentLounge one first', () => {
    expect(legacyProfileDirs('/h/.config')).toEqual([
      '/h/.config/@agentlounge/desktop',
      '/h/.config/@olam/desktop',
      '/h/.config/Olam',
    ]);
  });

  it('first start: the data is copied, the database and journal get their new names, the old folder is unchanged', async () => {
    const { appData, old, next } = await layout();
    await agentLoungeProfile(old);
    const before = await snapshot(old);

    const r = migrateProfile(appData, next);
    expect(r.copiedFrom).toBe(old);
    expect(r.error).toBeUndefined();
    expect(r.renamed.sort()).toEqual(
      ['agentlounge.db', 'agentlounge.db-shm', 'agentlounge.db-wal', join('logs', 'agentlounge.log')].sort(),
    );

    // read before the database is opened: SQLite removes its journal files when it closes
    expect(await readFile(join(next, 'teamhouse.db-wal'), 'utf8')).toBe('wal-bytes');
    expect(await readFile(join(next, 'teamhouse.db-shm'), 'utf8')).toBe('shm-bytes');
    const s = new SqliteStore(join(next, 'teamhouse.db'));
    expect(s.getSession(worker.id)?.name).toBe('Mira');
    expect(s.getSettings().locale).toBe('uz');
    s.close();
    expect(await readFile(join(next, 'logs', 'teamhouse.log'), 'utf8')).toBe('{"msg":"agentlounge line"}\n');
    expect(await readFile(join(next, 'sessions', 'x.json'), 'utf8')).toBe('{"keep":2}');
    expect(await readFile(join(next, 'Local Storage', 'leveldb', '000003.log'), 'utf8')).toBe('ls');
    // Chromium's lock files are never copied
    expect(existsSync(join(next, 'SingletonLock'))).toBe(false);
    expect(existsSync(join(next, 'SingletonSocket'))).toBe(false);
    // the old folder is exactly as it was: nothing removed, renamed or rewritten
    expect(await snapshot(old)).toEqual(before);
  });

  it('works when the new folder already exists but holds no database (Electron creates it before the app code runs)', async () => {
    const { appData, old, next } = await layout();
    await agentLoungeProfile(old);
    await mkdir(next, { recursive: true });
    await writeFile(join(next, 'SingletonLock'), 'mine');
    await writeFile(join(next, 'Preferences'), 'new prefs');
    const r = migrateProfile(appData, next);
    expect(r.copiedFrom).toBe(old);
    expect(existsSync(join(next, 'teamhouse.db'))).toBe(true);
    // files that were already there are not overwritten
    expect(await readFile(join(next, 'SingletonLock'), 'utf8')).toBe('mine');
    expect(await readFile(join(next, 'Preferences'), 'utf8')).toBe('new prefs');
  });

  it('a second run changes nothing and the new database is not replaced by the old one', async () => {
    const { appData, old, next } = await layout();
    await agentLoungeProfile(old);
    migrateProfile(appData, next);
    const s = new SqliteStore(join(next, 'teamhouse.db'));
    s.saveSession({ ...worker, id: '33333333-3333-4333-8333-333333333333', name: 'Later' });
    s.close();
    const after = await snapshot(next);
    expect(migrateProfile(appData, next)).toEqual({ copiedFrom: null, renamed: [] });
    expect(await snapshot(next)).toEqual(after);
  });

  it('a fresh install (no old folder) creates nothing', async () => {
    const { appData, next } = await layout();
    expect(migrateProfile(appData, next)).toEqual({ copiedFrom: null, renamed: [] });
    expect(existsSync(join(appData, '@teamhouse'))).toBe(false);
  });

  it('the AgentLounge profile wins over an Olam one; an agentlounge.db beats an olam.db in the same folder', async () => {
    const { appData, old, next } = await layout();
    await agentLoungeProfile(old);
    await oldProfile(join(appData, '@olam', 'desktop'));
    expect(migrateProfile(appData, next).copiedFrom).toBe(old);

    const both = join(appData, 'both');
    await mkdir(both, { recursive: true });
    await writeFile(join(both, 'olam.db'), 'olam');
    await writeFile(join(both, 'agentlounge.db'), 'agentlounge');
    const r = migrateUserData(both, []);
    expect(r.renamed).toEqual(['agentlounge.db']);
    expect(await readFile(join(both, 'teamhouse.db'), 'utf8')).toBe('agentlounge');
  });

  it('only an Olam profile is still carried over (olam.db -> teamhouse.db)', async () => {
    const { appData, next } = await layout();
    await oldProfile(join(appData, '@olam', 'desktop'));
    const r = migrateProfile(appData, next);
    expect(r.renamed).toEqual(expect.arrayContaining(['olam.db', join('logs', 'olam.log')]));
    expect(existsSync(join(next, 'teamhouse.db'))).toBe(true);
  });
});

describe('TeamHouse: browser-storage keys of the AgentLounge version', () => {
  it('agentlounge.* is readable as teamhouse.*, wins over olam.*, and the old keys stay', () => {
    const st = memoryStorage({
      'agentlounge.welcomed': '1',
      'agentlounge.locale': 'ru',
      'olam.locale': 'uz',
      'olam.lastFolder': '/p/site',
    });
    expect(migrateStorageKeys(st).sort()).toEqual(['teamhouse.lastFolder', 'teamhouse.locale', 'teamhouse.welcomed']);
    expect(st.getItem('teamhouse.locale')).toBe('ru');
    expect(st.getItem('teamhouse.welcomed')).toBe('1');
    expect(st.getItem('teamhouse.lastFolder')).toBe('/p/site');
    expect(st.getItem('agentlounge.locale')).toBe('ru');
    expect(migrateStorageKeys(st)).toEqual([]);
  });
});
