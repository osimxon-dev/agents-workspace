// Minimal SQLite persistence (node:sqlite, no extra dependency): saved workers, projects, settings.
// Every write is synchronous, so a crash or kill of the app never loses more than the statement in flight.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { AgentSession, Locale } from '@olam/shared';

export interface StoredSession {
  id: string;
  name: string;
  role: string;
  projectPath: string;
  spriteKey: string;
  isCoordinator: boolean;
  startedAt: string;
  /** True while the worker belongs in the list (alive, or alive when the app closed). False once it ended or was removed. */
  active: boolean;
  endedAt?: string;
  endReason?: string;
}
export interface StoredProject { path: string; name: string; lastUsedAt?: string }
export interface Settings { locale: Locale; skipPermissions: boolean }

const DEFAULT_SETTINGS: Settings = { locale: 'uz', skipPermissions: false };

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

export class SqliteStore {
  private readonly db: DatabaseSync;

  /** `file` = path of the database, or ':memory:' in tests. */
  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL, project_path TEXT NOT NULL,
        sprite_key TEXT NOT NULL, is_coordinator INTEGER NOT NULL DEFAULT 0, started_at TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1, ended_at TEXT, end_reason TEXT
      );
      CREATE TABLE IF NOT EXISTS projects (path TEXT PRIMARY KEY, name TEXT NOT NULL, last_used_at TEXT);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    `);
  }

  close(): void { this.db.close(); }

  // ---- sessions ----
  saveSession(s: AgentSession): void {
    this.db.prepare(
      `INSERT INTO sessions (id, name, role, project_path, sprite_key, is_coordinator, started_at, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, role = excluded.role, project_path = excluded.project_path,
         sprite_key = excluded.sprite_key, is_coordinator = excluded.is_coordinator, active = 1, ended_at = NULL, end_reason = NULL`,
    ).run(s.id, s.name, s.role, s.projectPath, s.spriteKey, s.isCoordinator ? 1 : 0, s.startedAt);
  }

  /** Takes a worker out of the list (killed, closed itself, session ended). The row stays: `agent.resume` can still use it. */
  deactivate(id: string, reason: string): void {
    this.db.prepare('UPDATE sessions SET active = 0, ended_at = ?, end_reason = ? WHERE id = ?').run(new Date().toISOString(), reason, id);
  }

  getSession(id: string): StoredSession | undefined {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as Row | undefined;
    return row ? toSession(row) : undefined;
  }

  /** Workers that were in the list when the app last stopped, oldest first. */
  activeSessions(): StoredSession[] {
    return (this.db.prepare('SELECT * FROM sessions WHERE active = 1 ORDER BY started_at, rowid').all() as Row[]).map(toSession);
  }

  sessionCount(): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as Row | undefined)?.['n'] ?? 0);
  }

  // ---- projects ----
  /** Inserts the project, or only refreshes `last_used_at`. */
  touchProject(path: string, name: string, at = new Date().toISOString()): void {
    this.db.prepare(
      'INSERT INTO projects (path, name, last_used_at) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET last_used_at = excluded.last_used_at',
    ).run(path, name, at);
  }

  listProjects(): StoredProject[] {
    const rows = this.db.prepare('SELECT * FROM projects ORDER BY last_used_at DESC, rowid DESC').all() as Row[];
    return rows.map((r) => {
      const last = r['last_used_at'];
      return { path: str(r['path']), name: str(r['name']), ...(typeof last === 'string' ? { lastUsedAt: last } : {}) };
    });
  }

  // ---- settings ----
  getSettings(): Settings {
    const out: Settings = { ...DEFAULT_SETTINGS };
    for (const r of this.db.prepare('SELECT key, value FROM settings').all() as Row[]) {
      const key = str(r['key']);
      const value = str(r['value']);
      if (key === 'locale' && (value === 'uz' || value === 'en' || value === 'ru')) out.locale = value;
      if (key === 'skipPermissions') out.skipPermissions = value === 'true';
    }
    return out;
  }

  setSettings(patch: Partial<Settings>): void {
    const put = this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    if (patch.locale !== undefined) put.run('locale', patch.locale);
    if (patch.skipPermissions !== undefined) put.run('skipPermissions', String(patch.skipPermissions));
  }
}

function toSession(r: Row): StoredSession {
  const endedAt = r['ended_at'];
  const endReason = r['end_reason'];
  return {
    id: str(r['id']), name: str(r['name']), role: str(r['role']), projectPath: str(r['project_path']),
    spriteKey: str(r['sprite_key']), isCoordinator: Number(r['is_coordinator']) === 1, startedAt: str(r['started_at']),
    active: Number(r['active']) === 1,
    ...(typeof endedAt === 'string' ? { endedAt } : {}),
    ...(typeof endReason === 'string' ? { endReason } : {}),
  };
}
