// SqliteStore against databases written by older versions and against values someone edited by hand.
// Every database lives in a temp folder; node:sqlite is used directly to build the "old" files.
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { SqliteStore, type StoredChange, type StoredTask } from '../src/main/store.js';

const open: SqliteStore[] = [];
afterEach(() => {
  for (const s of open.splice(0)) s.close();
});
const store = (file: string): SqliteStore => {
  const s = new SqliteStore(file);
  open.push(s);
  return s;
};
const tmpDb = async (): Promise<string> => join(await mkdtemp(join(tmpdir(), 'agentlounge-store-')), 'agentlounge.db');

const columns = (file: string, table: string): string[] => {
  const db = new DatabaseSync(file);
  try {
    return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((r) => r.name);
  } finally {
    db.close();
  }
};

/** The schema of the first release: messages without kind/depth/i18n, tasks without attempts, no changes table. */
function writeOldDb(file: string): void {
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, project_path TEXT NOT NULL,
      sprite_key TEXT NOT NULL, is_coordinator INTEGER NOT NULL DEFAULT 0, started_at TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1, ended_at TEXT, end_reason TEXT
    );
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE messages (
      n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, from_id TEXT NOT NULL, to_id TEXT NOT NULL,
      text TEXT NOT NULL, at TEXT NOT NULL
    );
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, pos INTEGER NOT NULL, key TEXT NOT NULL, title TEXT NOT NULL,
      brief TEXT NOT NULL, acceptance TEXT NOT NULL, depends TEXT NOT NULL, assignee TEXT, status TEXT NOT NULL, result TEXT
    );
    INSERT INTO sessions VALUES ('s1', 'Ali', 'coder', '/p', 'a', 1, '2025-01-01T00:00:00Z', 1, NULL, NULL);
    INSERT INTO messages (id, from_id, to_id, text, at) VALUES ('m1', 'user', 'all', 'hello', '2025-01-01T00:00:01Z');
    INSERT INTO tasks VALUES ('t1', 'p1', 0, 'a', 'T', 'b', 'c', '["x"]', 's1', 'running', NULL);
    INSERT INTO settings VALUES ('locale', 'ru');
  `);
  db.close();
}

const task = (over: Partial<StoredTask> = {}): StoredTask => ({
  id: 't',
  planId: 'p',
  pos: 0,
  key: 'k',
  title: 'T',
  brief: '',
  acceptance: '',
  dependsOn: [],
  status: 'proposed',
  ...over,
});

describe('store: migrating an old database', () => {
  it('adds the new columns and the changes table, keeps every old row, and fills defaults', async () => {
    const file = await tmpDb();
    writeOldDb(file);
    const s = store(file);
    expect(columns(file, 'messages')).toEqual(expect.arrayContaining(['kind', 'depth', 'i18n_key', 'i18n_params']));
    expect(columns(file, 'tasks')).toContain('attempts');
    expect(columns(file, 'changes')).toEqual(
      expect.arrayContaining(['via', 'restore', 'head_ref', 'git_root', 'reason', 'uncertain']),
    );
    expect(s.getSession('s1')).toMatchObject({ name: 'Ali', isCoordinator: true, active: true });
    const [m] = s.recentMessages(10);
    expect(m).toEqual({ n: 1, id: 'm1', from: 'user', to: 'all', text: 'hello', at: '2025-01-01T00:00:01Z', depth: 0 });
    expect(s.getTask('t1')).toMatchObject({ dependsOn: ['x'], attempts: 0, status: 'running', assignee: 's1' });
    expect(s.getSettings().locale).toBe('ru');
    // the tables the old file lacked were created
    expect(s.listProjects()).toEqual([]);
    expect(s.openPlan()).toBeUndefined();
    expect(s.getCursor('s1')).toBeUndefined();
  });

  it('opening the same file again (every app start) changes nothing and does not throw', async () => {
    const file = await tmpDb();
    writeOldDb(file);
    store(file).close();
    open.length = 0;
    const before = columns(file, 'changes');
    const s = store(file);
    expect(columns(file, 'changes')).toEqual(before);
    expect(s.sessionCount()).toBe(1);
    expect(s.maxMessageN()).toBe(1);
  });

  it('message numbers keep growing after a migration and are never reused after the max row is gone', async () => {
    const file = await tmpDb();
    writeOldDb(file);
    const s = store(file);
    const n2 = s.addMessage({ id: 'm2', from: 'user', to: 'all', text: 'x', at: 't' });
    expect(n2).toBe(2);
    const db = new DatabaseSync(file);
    db.exec("DELETE FROM messages WHERE id = 'm2'");
    db.close();
    expect(s.addMessage({ id: 'm3', from: 'user', to: 'all', text: 'y', at: 't' })).toBe(3);
  });

  it('creates the parent folder of a new database file', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'agentlounge-store-'));
    const s = store(join(dir, 'a', 'b', 'agentlounge.db'));
    expect(s.sessionCount()).toBe(0);
  });
});

describe('store: values edited by hand or written by another version', () => {
  const raw = (s: SqliteStore): DatabaseSync => (s as unknown as { db: DatabaseSync }).db;

  it('unknown or loose settings fall back to the safe defaults', () => {
    const s = store(':memory:');
    const put = raw(s).prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
    put.run('locale', 'de');
    put.run('permissionMode', 'bypassPermissions');
    put.run('skipPermissions', 'TRUE');
    put.run('sounds', '1');
    put.run('notifications', '0');
    put.run('somethingNew', 'x');
    expect(s.getSettings()).toEqual({
      locale: 'uz',
      permissionMode: 'default',
      skipPermissions: false,
      sounds: false,
      // only the exact string 'false' turns notifications off
      notifications: true,
    });
  });

  it('every prompt-free mode in the database is read as default', () => {
    const s = store(':memory:');
    for (const mode of ['bypassPermissions', 'auto', 'dontAsk', '', 'Default', 'plan ']) {
      s.setSettings({ permissionMode: 'acceptEdits' });
      raw(s).prepare("UPDATE settings SET value = ? WHERE key = 'permissionMode'").run(mode);
      expect(s.getSettings().permissionMode, mode).toBe('default');
    }
  });

  it('setSettings refuses an invalid permission mode and writes nothing', () => {
    const s = store(':memory:');
    s.setSettings({ permissionMode: 'plan' });
    expect(() => s.setSettings({ permissionMode: 'bypassPermissions' as never })).toThrow();
    expect(s.getSettings().permissionMode).toBe('plan');
  });

  it('broken task dependencies read as [] or keep only the strings', () => {
    const s = store(':memory:');
    s.saveTask(task({ id: 'a' }));
    s.saveTask(task({ id: 'b', pos: 1 }));
    s.saveTask(task({ id: 'c', pos: 2 }));
    const set = raw(s).prepare('UPDATE tasks SET depends = ? WHERE id = ?');
    set.run('{not json', 'a');
    set.run('{"x":1}', 'b');
    set.run('[1, "k", null, "j"]', 'c');
    expect(s.getTask('a')!.dependsOn).toEqual([]);
    expect(s.getTask('b')!.dependsOn).toEqual([]);
    expect(s.getTask('c')!.dependsOn).toEqual(['k', 'j']);
  });

  it('broken i18n params are dropped, the message itself stays readable', () => {
    const s = store(':memory:');
    for (const [id, params] of [
      ['a', '{bad'],
      ['b', '[1,2]'],
      ['c', 'null'],
      ['d', '{"name":"Ali","n":2}'],
    ] as [string, string][])
      raw(s)
        .prepare(
          "INSERT INTO messages (id, from_id, to_id, text, at, i18n_key, i18n_params) VALUES (?, 'system', 'all', 'x', 't', 'k', ?)",
        )
        .run(id, params);
    const byId = new Map(s.recentMessages(10).map((m) => [m.id, m]));
    for (const id of ['a', 'b', 'c']) {
      expect(byId.get(id)).toMatchObject({ key: 'k', text: 'x' });
      expect(byId.get(id)).not.toHaveProperty('params');
    }
    expect(byId.get('d')!.params).toEqual({ name: 'Ali', n: 2 });
  });

  it('an empty i18n key and a kind other than command are not passed on', () => {
    const s = store(':memory:');
    raw(s)
      .prepare(
        "INSERT INTO messages (id, from_id, to_id, text, at, kind, i18n_key) VALUES ('m', 'u', 'all', 'x', 't', 'shout', '')",
      )
      .run();
    const [m] = s.recentMessages(1);
    expect(m).not.toHaveProperty('kind');
    expect(m).not.toHaveProperty('key');
  });

  it('a change row with an unknown restore/via value reads as an editing-tool change', () => {
    const s = store(':memory:');
    s.saveChange({ sessionId: 's', path: '/f', existed: true, firstAt: '1', lastAt: '1' });
    raw(s).prepare("UPDATE changes SET restore = 'later', via = 'ssh', uncertain = 7").run();
    const c = s.getChange('s', '/f')!;
    expect(c).not.toHaveProperty('restore');
    expect(c).not.toHaveProperty('via');
    expect(c).not.toHaveProperty('uncertain');
  });
});

describe('store: behaviour the team and the change panel rely on', () => {
  it('claimTask: taken (wrong worker or status), busy (already running one), full (plan limit), ok', () => {
    const s = store(':memory:');
    s.saveTask(task({ id: 'a', key: 'a', status: 'claimed', assignee: 'w1' }));
    s.saveTask(task({ id: 'b', key: 'b', pos: 1, status: 'claimed', assignee: 'w1' }));
    s.saveTask(task({ id: 'c', key: 'c', pos: 2, status: 'claimed', assignee: 'w2' }));
    s.saveTask(task({ id: 'd', key: 'd', pos: 3, status: 'blocked', assignee: 'w3' }));
    expect(s.claimTask('a', 'w2', 3)).toBe('taken');
    expect(s.claimTask('d', 'w3', 3)).toBe('taken');
    expect(s.claimTask('missing', 'w1', 3)).toBe('taken');
    expect(s.claimTask('a', 'w1', 3)).toBe('ok');
    expect(s.claimTask('a', 'w1', 3)).toBe('taken'); // already running
    expect(s.claimTask('b', 'w1', 3)).toBe('busy');
    expect(s.claimTask('c', 'w2', 1)).toBe('full');
    expect(s.getTask('c')!.status).toBe('claimed');
    expect(s.claimTask('c', 'w2', 2)).toBe('ok');
  });

  it('claimTask counts running tasks per plan, not across plans', () => {
    const s = store(':memory:');
    s.saveTask(task({ id: 'a', planId: 'p1', status: 'running', assignee: 'w1' }));
    s.saveTask(task({ id: 'b', planId: 'p2', status: 'claimed', assignee: 'w1' }));
    expect(s.claimTask('b', 'w1', 1)).toBe('ok');
  });

  it('a failed claim transaction is rolled back and the store stays usable', () => {
    const s = store(':memory:');
    s.saveTask(task({ id: 'a', status: 'claimed', assignee: 'w1' }));
    const db = (s as unknown as { db: DatabaseSync }).db;
    db.exec('DROP TABLE tasks');
    expect(() => s.claimTask('a', 'w1', 3)).toThrow();
    // no transaction is left open: a new one can start
    expect(() => db.exec('BEGIN IMMEDIATE; COMMIT;')).not.toThrow();
  });

  it('unreadFor skips own messages and private messages to others; recentMessages(viewer) shows own private ones', () => {
    const s = store(':memory:');
    s.addMessage({ id: '1', from: 'user', to: 'all', text: 'a', at: 't' });
    s.addMessage({ id: '2', from: 'w1', to: 'all', text: 'b', at: 't' });
    s.addMessage({ id: '3', from: 'user', to: 'w2', text: 'c', at: 't' });
    s.addMessage({ id: '4', from: 'w2', to: 'w1', text: 'd', at: 't' });
    expect(s.unreadFor('w1', 0).map((m) => m.id)).toEqual(['1', '4']);
    expect(s.unreadFor('w1', 1).map((m) => m.id)).toEqual(['4']);
    expect(s.recentMessages(10, 'w2').map((m) => m.id)).toEqual(['1', '2', '3', '4']);
    expect(s.recentMessages(10, 'w3').map((m) => m.id)).toEqual(['1', '2']);
    expect(s.recentMessages(2).map((m) => m.id)).toEqual(['3', '4']);
  });

  it('saveChange keeps the first "before" facts, moves after/last forward, and uncertain never goes back to false', () => {
    const s = store(':memory:');
    const base: StoredChange = {
      sessionId: 's',
      path: '/f',
      existed: true,
      snapshot: '/snap/1',
      firstAt: '1',
      lastAt: '1',
    };
    s.saveChange({ ...base, uncertain: true });
    s.saveChange({ ...base, existed: false, snapshot: '/snap/2', afterHash: 'h2', firstAt: '9', lastAt: '2' });
    expect(s.getChange('s', '/f')).toMatchObject({
      existed: true,
      snapshot: '/snap/1',
      afterHash: 'h2',
      firstAt: '1',
      lastAt: '2',
      uncertain: true,
    });
  });

  it('setChangeRestore: head stores the snapshot and clears the reason; none clears the snapshot', () => {
    const s = store(':memory:');
    s.saveChange({ sessionId: 's', path: '/f', existed: true, firstAt: '1', lastAt: '1', via: 'bash', reason: 'x' });
    s.setChangeRestore('s', '/f', { restore: 'head', snapshot: '/snap' });
    expect(s.getChange('s', '/f')).toMatchObject({ restore: 'head', snapshot: '/snap' });
    expect(s.getChange('s', '/f')).not.toHaveProperty('reason');
    s.setChangeRestore('s', '/f', { restore: 'none', reason: 'too_big' });
    expect(s.getChange('s', '/f')).toMatchObject({ restore: 'none', reason: 'too_big' });
    expect(s.getChange('s', '/f')).not.toHaveProperty('snapshot');
  });

  it('touchProject keeps the first name and only moves lastUsedAt; list is newest first', () => {
    const s = store(':memory:');
    s.touchProject('/a', 'a', '2025-01-01');
    s.touchProject('/b', 'b', '2025-01-02');
    s.touchProject('/a', 'renamed', '2025-01-03');
    expect(s.listProjects()).toEqual([
      { path: '/a', name: 'a', lastUsedAt: '2025-01-03' },
      { path: '/b', name: 'b', lastUsedAt: '2025-01-02' },
    ]);
  });

  it('saveSession on a deactivated worker brings it back and clears the end fields', () => {
    const s = store(':memory:');
    const session = {
      id: 's1',
      name: 'Ali',
      role: 'r',
      projectPath: '/p',
      spriteKey: 'a',
      isCoordinator: false,
      startedAt: '2025',
    } as never;
    s.saveSession(session);
    s.deactivate('s1', 'killed');
    expect(s.getSession('s1')).toMatchObject({ active: false, endReason: 'killed' });
    expect(s.activeSessions()).toEqual([]);
    s.saveSession(session);
    const back = s.getSession('s1')!;
    expect(back.active).toBe(true);
    expect(back).not.toHaveProperty('endReason');
    expect(back).not.toHaveProperty('endedAt');
  });
});
