// Rename Olam -> AgentLounge: data written under the old names is read under the new names (plan R).
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AgentSession } from '@agentlounge/shared';
import { SqliteStore } from '../src/main/store.js';
import { createLogger } from '../src/main/log.js';
import { applyLegacyEnv, migrateUserData } from '../src/main/legacy.js';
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
const tmp = (): Promise<string> => mkdtemp(join(tmpdir(), 'agentlounge-mig-'));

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
  it('OLAM_* is taken over as AGENTLOUNGE_*, a set AGENTLOUNGE_* wins, the old name stays', () => {
    const env: NodeJS.ProcessEnv = { OLAM_USER_DATA: '/old', OLAM_REAL: '1', AGENTLOUNGE_REAL: '0', OTHER: 'x' };
    expect(applyLegacyEnv(env).sort()).toEqual(['OLAM_USER_DATA']);
    expect(env['AGENTLOUNGE_USER_DATA']).toBe('/old');
    expect(env['AGENTLOUNGE_REAL']).toBe('0');
    expect(env['OLAM_USER_DATA']).toBe('/old');
    expect(env['AGENTLOUNGE_OTHER']).toBeUndefined();
  });
});

describe('R: old profile folder (userData)', () => {
  it('first start: the old folder is copied, the database opens under the new name with the old workers and settings', async () => {
    const root = await tmp();
    const old = join(root, '@olam', 'desktop');
    const next = join(root, '@agentlounge', 'desktop');
    await oldProfile(old);

    const r = migrateUserData(next, [old]);
    expect(r.copiedFrom).toBe(old);
    expect(r.renamed).toEqual(expect.arrayContaining(['olam.db', join('logs', 'olam.log')]));

    const s = new SqliteStore(join(next, 'agentlounge.db'));
    expect(s.getSession(worker.id)?.name).toBe('Mira');
    expect(s.activeSessions().map((x) => x.id)).toEqual([worker.id]);
    expect(s.getSettings().locale).toBe('ru');
    s.close();
    expect(await readFile(join(next, 'sessions', 'x.json'), 'utf8')).toBe('{"keep":1}');
    expect(existsSync(join(next, 'SingletonLock'))).toBe(false);
    // nothing of the old profile was removed or renamed
    expect(existsSync(join(old, 'olam.db'))).toBe(true);
    expect(readFileSync(join(old, 'logs', 'olam.log'), 'utf8')).toBe('{"msg":"old line"}\n');
    expect(existsSync(join(old, 'agentlounge.db'))).toBe(false);
  });

  it('the journal keeps its old lines under agentlounge.log and new lines are appended', async () => {
    const root = await tmp();
    const old = join(root, 'old');
    const next = join(root, 'new');
    await oldProfile(old);
    migrateUserData(next, [old]);
    createLogger(join(next, 'logs', 'agentlounge.log')).info('app', 'after the rename');
    const lines = (await readFile(join(next, 'logs', 'agentlounge.log'), 'utf8')).trim().split('\n');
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
    const s = new SqliteStore(join(next, 'agentlounge.db'));
    s.saveSession({ ...worker, id: '22222222-2222-4222-8222-222222222222', name: 'New' });
    s.close();
    const again = migrateUserData(next, [old]);
    expect(again).toEqual({ copiedFrom: null, renamed: [] });
    const s2 = new SqliteStore(join(next, 'agentlounge.db'));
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

  it('an explicit userData folder that holds old files (AGENTLOUNGE_USER_DATA / OLAM_USER_DATA) gets copies; the originals stay', async () => {
    const dir = await tmp();
    await oldProfile(dir);
    const r = migrateUserData(dir, []);
    expect(r.copiedFrom).toBeNull();
    expect(r.renamed).toEqual(expect.arrayContaining(['olam.db', join('logs', 'olam.log')]));
    const s = new SqliteStore(join(dir, 'agentlounge.db'));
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
    expect(existsSync(join(root, 'new', 'agentlounge.db'))).toBe(true);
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
  it('olam.welcomed, olam.lastFolder and olam.locale are readable as agentlounge.*', () => {
    const st = memoryStorage({
      'olam.welcomed': '1',
      'olam.lastFolder': '/p/site',
      'olam.locale': 'uz',
      unrelated: 'x',
    });
    expect(migrateStorageKeys(st).sort()).toEqual([
      'agentlounge.lastFolder',
      'agentlounge.locale',
      'agentlounge.welcomed',
    ]);
    expect(st.getItem('agentlounge.welcomed')).toBe('1');
    expect(st.getItem('agentlounge.lastFolder')).toBe('/p/site');
    expect(st.getItem('agentlounge.locale')).toBe('uz');
    expect(st.getItem('olam.welcomed')).toBe('1'); // the old key stays
    expect(st.getItem('agentlounge.unrelated')).toBeNull();
  });
  it('a value already saved under the new key is kept, and a second run writes nothing', () => {
    const st = memoryStorage({ 'olam.locale': 'uz', 'agentlounge.locale': 'en' });
    expect(migrateStorageKeys(st)).toEqual([]);
    expect(st.getItem('agentlounge.locale')).toBe('en');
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
