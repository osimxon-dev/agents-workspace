// Minimal SQLite persistence (node:sqlite, no extra dependency): saved workers, projects, settings.
// Every write is synchronous, so a crash or kill of the app never loses more than the statement in flight.
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  workerPermissionMode,
  type AgentProvider,
  type AgentSession,
  type Locale,
  type WorkerPermissionMode,
} from '@teamhouse/shared';

export interface StoredMessage {
  n: number;
  id: string;
  from: string;
  to: string;
  text: string;
  at: string;
  kind?: 'command';
  depth: number;
  key?: string;
  params?: Record<string, string | number>;
}

export type TaskStatus = 'proposed' | 'claimed' | 'running' | 'review' | 'done' | 'failed' | 'blocked' | 'cancelled';
export type PlanStatus = 'draft' | 'proposed' | 'approved' | 'done' | 'stopped' | 'cancelled';
export interface StoredPlan {
  id: string;
  status: PlanStatus;
  createdAt: string;
}
export interface StoredTask {
  id: string;
  planId: string;
  pos: number;
  key: string;
  title: string;
  brief: string;
  acceptance: string;
  dependsOn: string[];
  assignee?: string;
  status: TaskStatus;
  result?: string;
  /** How many times the task was handed to another worker because its worker ended while running it. */
  attempts?: number;
}
/** One file a worker changed through an editing tool: where its "before" copy is and what the file looked like right after the worker's last edit. */
export interface StoredChange {
  sessionId: string;
  path: string;
  /** Did the file exist before the worker first touched it? */
  existed: boolean;
  /** Path of the saved "before" copy (absent when the file did not exist or was too big to copy). */
  snapshot?: string;
  /** sha256 of the file after the worker's last edit (absent until PostToolUse arrived). */
  afterHash?: string;
  firstAt: string;
  lastAt: string;
  /** Seen through a Bash command (a `git status` diff), not an editing tool. */
  via?: 'bash';
  /**
   * How the "before" comes back. Absent (editing tools): from `snapshot`. 'head': the file was clean in git before the Bash
   * command, so it comes from `headRef` (copied into `snapshot` the first time it is needed). 'none': cannot be restored.
   */
  restore?: 'head' | 'none';
  /** `<commit>:<path relative to gitRoot>` of the file before the Bash command (restore 'head'). */
  headRef?: string;
  gitRoot?: string;
  /** Why it cannot be restored or needs a confirmation (`ChangeReason` in agents/changes.ts). */
  reason?: string;
  /** Another worker was busy in the same folder while the Bash command ran: who made this change is not certain. */
  uncertain?: boolean;
}

export interface StoredSession {
  id: string;
  name: string;
  role: string;
  projectPath: string;
  spriteKey: string;
  /** Missing = Claude (sessions saved before providers existed). */
  provider?: AgentProvider;
  isCoordinator: boolean;
  startedAt: string;
  /** True while the worker belongs in the list (alive, or alive when the app closed). False once it ended or was removed. */
  active: boolean;
  endedAt?: string;
  endReason?: string;
}
export interface StoredProject {
  path: string;
  name: string;
  lastUsedAt?: string;
}
/** `permissionMode`: what every worker `claude` gets as `--permission-mode` (owner's decision: `default`, Claude asks before risky actions). */
export interface Settings {
  locale: Locale;
  skipPermissions: boolean;
  permissionMode: WorkerPermissionMode;
  notifications: boolean;
  sounds: boolean;
  /** Language of the push-to-talk button; absent until the user picks one (then it follows `locale`). */
  voiceLang?: Locale;
  /** Send dictated text at once. Off when absent. */
  voiceAutoSend?: boolean;
}

const DEFAULT_SETTINGS: Settings = {
  locale: 'uz',
  skipPermissions: false,
  permissionMode: 'default',
  notifications: true,
  sounds: false,
};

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
      CREATE TABLE IF NOT EXISTS messages (
        n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, from_id TEXT NOT NULL, to_id TEXT NOT NULL,
        text TEXT NOT NULL, at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS read_cursors (session_id TEXT PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS plans (id TEXT PRIMARY KEY, status TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY, plan_id TEXT NOT NULL, pos INTEGER NOT NULL, key TEXT NOT NULL, title TEXT NOT NULL,
        brief TEXT NOT NULL, acceptance TEXT NOT NULL, depends TEXT NOT NULL, assignee TEXT, status TEXT NOT NULL, result TEXT
      );
    `);
    try {
      this.db.exec('ALTER TABLE messages ADD COLUMN kind TEXT');
    } catch {
      /* column already there */
    }
    try {
      this.db.exec('ALTER TABLE messages ADD COLUMN depth INTEGER NOT NULL DEFAULT 0');
    } catch {
      /* column already there */
    }
    try {
      this.db.exec('ALTER TABLE messages ADD COLUMN i18n_key TEXT');
    } catch {
      /* column already there */
    }
    try {
      this.db.exec('ALTER TABLE messages ADD COLUMN i18n_params TEXT');
    } catch {
      /* column already there */
    }
    try {
      this.db.exec('ALTER TABLE tasks ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0');
    } catch {
      /* column already there */
    }
    try {
      // 1 = the user took the worker out of the history. The row stays (owns(), chat names, changes still use it).
      this.db.exec('ALTER TABLE sessions ADD COLUMN forgotten INTEGER NOT NULL DEFAULT 0');
    } catch {
      /* column already there */
    }
    try {
      // Which terminal AI tool the worker runs. NULL = Claude (rows from before providers existed).
      this.db.exec('ALTER TABLE sessions ADD COLUMN provider TEXT');
    } catch {
      /* column already there */
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS changes (
        session_id TEXT NOT NULL, path TEXT NOT NULL, existed INTEGER NOT NULL, snapshot TEXT, after_hash TEXT,
        first_at TEXT NOT NULL, last_at TEXT NOT NULL, PRIMARY KEY (session_id, path)
      );
    `);
    for (const col of [
      'via TEXT',
      'restore TEXT',
      'head_ref TEXT',
      'git_root TEXT',
      'reason TEXT',
      'uncertain INTEGER NOT NULL DEFAULT 0',
    ])
      try {
        this.db.exec(`ALTER TABLE changes ADD COLUMN ${col}`);
      } catch {
        /* column already there */
      }
  }

  close(): void {
    this.db.close();
  }

  // ---- sessions ----
  saveSession(s: AgentSession): void {
    this.db
      .prepare(
        `INSERT INTO sessions (id, name, role, project_path, sprite_key, is_coordinator, started_at, active, provider)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT(id) DO UPDATE SET name = excluded.name, role = excluded.role, project_path = excluded.project_path,
         sprite_key = excluded.sprite_key, is_coordinator = excluded.is_coordinator, provider = excluded.provider,
         active = 1, ended_at = NULL, end_reason = NULL, forgotten = 0`,
      )
      .run(
        s.id,
        s.name,
        s.role,
        s.projectPath,
        s.spriteKey,
        s.isCoordinator ? 1 : 0,
        s.startedAt,
        s.provider ?? 'claude',
      );
  }

  /** Takes a worker out of the list (killed, closed itself, session ended). The row stays: `agent.resume` can still use it. */
  deactivate(id: string, reason: string): void {
    this.db
      .prepare('UPDATE sessions SET active = 0, ended_at = ?, end_reason = ? WHERE id = ?')
      .run(new Date().toISOString(), reason, id);
  }

  /** The app is closing while this worker runs: remember when it was last active. It stays active until the next start archives it. */
  markClosed(id: string): void {
    this.db.prepare('UPDATE sessions SET ended_at = ? WHERE id = ? AND active = 1').run(new Date().toISOString(), id);
  }

  getSession(id: string): StoredSession | undefined {
    const row = this.db.prepare('SELECT * FROM sessions WHERE id = ?').get(id) as Row | undefined;
    return row ? toSession(row) : undefined;
  }

  /** Workers that were in the list when the app last stopped, oldest first. */
  activeSessions(): StoredSession[] {
    return (this.db.prepare('SELECT * FROM sessions WHERE active = 1 ORDER BY started_at, rowid').all() as Row[]).map(
      toSession,
    );
  }

  /**
   * App start: every worker still marked active belongs to an earlier run (closed or crashed). Takes them out of the list
   * so the office starts empty; they stay in the history. `ended_at` keeps the close time when it was written.
   * Returns the rows it moved.
   */
  archiveActive(reason = 'app_closed'): StoredSession[] {
    const rows = this.activeSessions();
    this.db
      .prepare('UPDATE sessions SET active = 0, ended_at = COALESCE(ended_at, ?), end_reason = ? WHERE active = 1')
      .run(new Date().toISOString(), reason);
    return rows;
  }

  /** Workers that are not in the list and not taken out of the history, last active first. */
  historySessions(limit = 200): StoredSession[] {
    return (
      this.db
        .prepare(
          `SELECT * FROM sessions WHERE active = 0 AND forgotten = 0
           ORDER BY COALESCE(ended_at, started_at) DESC, rowid DESC LIMIT ?`,
        )
        .all(limit) as Row[]
    ).map(toSession);
  }

  /** Hides a worker from the history. Returns false when there is no such inactive worker. */
  forgetSession(id: string): boolean {
    const r = this.db
      .prepare('UPDATE sessions SET forgotten = 1 WHERE id = ? AND active = 0 AND forgotten = 0')
      .run(id);
    return Number(r.changes) > 0;
  }

  sessionCount(): number {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM sessions').get() as Row | undefined)?.['n'] ?? 0);
  }

  // ---- team chat ----
  /** Saves a message and returns its order number `n` (grows with every message, never reused). */
  addMessage(m: {
    id: string;
    from: string;
    to: string;
    text: string;
    at: string;
    kind?: 'command';
    depth?: number;
    key?: string;
    params?: Record<string, string | number>;
  }): number {
    const r = this.db
      .prepare(
        'INSERT INTO messages (id, from_id, to_id, text, at, kind, depth, i18n_key, i18n_params) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(
        m.id,
        m.from,
        m.to,
        m.text,
        m.at,
        m.kind ?? null,
        m.depth ?? 0,
        m.key ?? null,
        m.params ? JSON.stringify(m.params) : null,
      );
    return Number(r.lastInsertRowid);
  }

  /** Oldest first. `limit` newest messages. */
  recentMessages(limit: number, viewer?: string): StoredMessage[] {
    const rows =
      viewer === undefined
        ? this.db.prepare('SELECT * FROM messages ORDER BY n DESC LIMIT ?').all(limit)
        : this.db
            .prepare("SELECT * FROM messages WHERE to_id = 'all' OR to_id = ? OR from_id = ? ORDER BY n DESC LIMIT ?")
            .all(viewer, viewer, limit);
    return (rows as Row[]).map(toMessage).reverse();
  }

  /** Messages addressed to `viewer` (or everyone) written by someone else after `after`. */
  unreadFor(viewer: string, after: number): StoredMessage[] {
    const rows = this.db
      .prepare("SELECT * FROM messages WHERE n > ? AND from_id != ? AND (to_id = 'all' OR to_id = ?) ORDER BY n")
      .all(after, viewer, viewer);
    return (rows as Row[]).map(toMessage);
  }

  maxMessageN(): number {
    return Number(
      (this.db.prepare('SELECT COALESCE(MAX(n), 0) AS m FROM messages').get() as Row | undefined)?.['m'] ?? 0,
    );
  }

  getCursor(sessionId: string): number | undefined {
    const r = this.db.prepare('SELECT n FROM read_cursors WHERE session_id = ?').get(sessionId) as Row | undefined;
    return r ? Number(r['n']) : undefined;
  }

  setCursor(sessionId: string, n: number): void {
    this.db
      .prepare(
        'INSERT INTO read_cursors (session_id, n) VALUES (?, ?) ON CONFLICT(session_id) DO UPDATE SET n = excluded.n',
      )
      .run(sessionId, n);
  }

  // ---- plans and tasks ----
  savePlan(p: StoredPlan): void {
    this.db
      .prepare(
        'INSERT INTO plans (id, status, created_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET status = excluded.status',
      )
      .run(p.id, p.status, p.createdAt);
  }

  /** The plan that is not finished yet (draft, proposed or approved), newest first. */
  openPlan(): StoredPlan | undefined {
    const r = this.db
      .prepare("SELECT * FROM plans WHERE status IN ('draft','proposed','approved') ORDER BY rowid DESC LIMIT 1")
      .get() as Row | undefined;
    return r
      ? { id: str(r['id']), status: str(r['status']) as PlanStatus, createdAt: str(r['created_at']) }
      : undefined;
  }

  saveTask(t: StoredTask): void {
    this.db
      .prepare(
        `INSERT INTO tasks (id, plan_id, pos, key, title, brief, acceptance, depends, assignee, status, result, attempts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET pos = excluded.pos, key = excluded.key, title = excluded.title, brief = excluded.brief, acceptance = excluded.acceptance,
         depends = excluded.depends, assignee = excluded.assignee, status = excluded.status, result = excluded.result, attempts = excluded.attempts`,
      )
      .run(
        t.id,
        t.planId,
        t.pos,
        t.key,
        t.title,
        t.brief,
        t.acceptance,
        JSON.stringify(t.dependsOn),
        t.assignee ?? null,
        t.status,
        t.result ?? null,
        t.attempts ?? 0,
      );
  }

  getPlan(id: string): StoredPlan | undefined {
    const r = this.db.prepare('SELECT * FROM plans WHERE id = ?').get(id) as Row | undefined;
    return r
      ? { id: str(r['id']), status: str(r['status']) as PlanStatus, createdAt: str(r['created_at']) }
      : undefined;
  }

  latestPlan(): StoredPlan | undefined {
    const r = this.db.prepare('SELECT * FROM plans ORDER BY rowid DESC LIMIT 1').get() as Row | undefined;
    return r
      ? { id: str(r['id']), status: str(r['status']) as PlanStatus, createdAt: str(r['created_at']) }
      : undefined;
  }

  getTask(id: string): StoredTask | undefined {
    const r = this.db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as Row | undefined;
    return r ? toTask(r) : undefined;
  }

  deleteTask(id: string): void {
    this.db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  }

  tasksOf(planId: string): StoredTask[] {
    return (this.db.prepare('SELECT * FROM tasks WHERE plan_id = ? ORDER BY pos').all(planId) as Row[]).map(toTask);
  }

  /**
   * Atomic claim: one transaction checks that the task is still `claimed` for this worker, that the worker has nothing running
   * and that fewer than `maxRunning` tasks run in the plan, then marks it `running`. Two callers can never both win.
   */
  claimTask(taskId: string, sessionId: string, maxRunning: number): 'ok' | 'taken' | 'busy' | 'full' {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const t = this.db.prepare('SELECT plan_id, status, assignee FROM tasks WHERE id = ?').get(taskId) as
        Row | undefined;
      let out: 'ok' | 'taken' | 'busy' | 'full' = 'taken';
      if (t && str(t['status']) === 'claimed' && str(t['assignee']) === sessionId) {
        const mine = Number(
          (
            this.db
              .prepare("SELECT COUNT(*) AS n FROM tasks WHERE plan_id = ? AND status = 'running' AND assignee = ?")
              .get(String(t['plan_id']), sessionId) as Row
          )['n'],
        );
        const all = Number(
          (
            this.db
              .prepare("SELECT COUNT(*) AS n FROM tasks WHERE plan_id = ? AND status = 'running'")
              .get(String(t['plan_id'])) as Row
          )['n'],
        );
        if (mine > 0) out = 'busy';
        else if (all >= maxRunning) out = 'full';
        else {
          this.db.prepare("UPDATE tasks SET status = 'running' WHERE id = ? AND status = 'claimed'").run(taskId);
          out = 'ok';
        }
      }
      this.db.exec('COMMIT');
      return out;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }

  // ---- file changes (change.list / change.revert) ----
  getChange(sessionId: string, path: string): StoredChange | undefined {
    const r = this.db.prepare('SELECT * FROM changes WHERE session_id = ? AND path = ?').get(sessionId, path) as
      Row | undefined;
    return r ? toChange(r) : undefined;
  }

  saveChange(c: StoredChange): void {
    this.db
      .prepare(
        `INSERT INTO changes (session_id, path, existed, snapshot, after_hash, first_at, last_at, via, restore, head_ref, git_root, reason, uncertain)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(session_id, path) DO UPDATE SET after_hash = excluded.after_hash, last_at = excluded.last_at,
         uncertain = MAX(uncertain, excluded.uncertain)`,
      )
      .run(
        c.sessionId,
        c.path,
        c.existed ? 1 : 0,
        c.snapshot ?? null,
        c.afterHash ?? null,
        c.firstAt,
        c.lastAt,
        c.via ?? null,
        c.restore ?? null,
        c.headRef ?? null,
        c.gitRoot ?? null,
        c.reason ?? null,
        c.uncertain ? 1 : 0,
      );
  }

  /** A Bash row's "before" copy was made from git, or turned out impossible (too big, gone). */
  setChangeRestore(
    sessionId: string,
    path: string,
    v: { restore: 'head'; snapshot: string } | { restore: 'none'; reason: string },
  ): void {
    this.db
      .prepare('UPDATE changes SET restore = ?, snapshot = ?, reason = ? WHERE session_id = ? AND path = ?')
      .run(
        v.restore,
        v.restore === 'head' ? v.snapshot : null,
        v.restore === 'none' ? v.reason : null,
        sessionId,
        path,
      );
  }

  changesOf(sessionId?: string): StoredChange[] {
    const rows =
      sessionId === undefined
        ? this.db.prepare('SELECT * FROM changes ORDER BY first_at, rowid').all()
        : this.db.prepare('SELECT * FROM changes WHERE session_id = ? ORDER BY first_at, rowid').all(sessionId);
    return (rows as Row[]).map(toChange);
  }

  deleteChange(sessionId: string, path: string): void {
    this.db.prepare('DELETE FROM changes WHERE session_id = ? AND path = ?').run(sessionId, path);
  }

  // ---- projects ----
  /** Inserts the project, or only refreshes `last_used_at`. */
  touchProject(path: string, name: string, at = new Date().toISOString()): void {
    this.db
      .prepare(
        'INSERT INTO projects (path, name, last_used_at) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET last_used_at = excluded.last_used_at',
      )
      .run(path, name, at);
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
      // Anything else in the database (a hand edit, an older or newer app) falls back to `default`, never to a looser mode.
      if (key === 'permissionMode') {
        const m = workerPermissionMode.safeParse(value);
        if (m.success) out.permissionMode = m.data;
      }
      if (key === 'notifications') out.notifications = value !== 'false';
      if (key === 'sounds') out.sounds = value === 'true';
      if (key === 'voiceLang' && (value === 'uz' || value === 'en' || value === 'ru')) out.voiceLang = value;
      if (key === 'voiceAutoSend') out.voiceAutoSend = value === 'true';
    }
    return out;
  }

  setSettings(patch: Partial<Settings>): void {
    const put = this.db.prepare(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    );
    if (patch.locale !== undefined) put.run('locale', patch.locale);
    if (patch.skipPermissions !== undefined) put.run('skipPermissions', String(patch.skipPermissions));
    if (patch.permissionMode !== undefined) put.run('permissionMode', workerPermissionMode.parse(patch.permissionMode));
    if (patch.notifications !== undefined) put.run('notifications', String(patch.notifications));
    if (patch.sounds !== undefined) put.run('sounds', String(patch.sounds));
    if (patch.voiceLang !== undefined) put.run('voiceLang', patch.voiceLang);
    if (patch.voiceAutoSend !== undefined) put.run('voiceAutoSend', String(patch.voiceAutoSend));
  }
}

function toSession(r: Row): StoredSession {
  const endedAt = r['ended_at'];
  const endReason = r['end_reason'];
  return {
    id: str(r['id']),
    name: str(r['name']),
    role: str(r['role']),
    projectPath: str(r['project_path']),
    spriteKey: str(r['sprite_key']),
    ...(typeof r['provider'] === 'string' ? { provider: r['provider'] as AgentProvider } : {}),
    isCoordinator: Number(r['is_coordinator']) === 1,
    startedAt: str(r['started_at']),
    active: Number(r['active']) === 1,
    ...(typeof endedAt === 'string' ? { endedAt } : {}),
    ...(typeof endReason === 'string' ? { endReason } : {}),
  };
}

function toMessage(r: Row): StoredMessage {
  const rawKey = r['i18n_key'];
  const rawParams = r['i18n_params'];
  let params: Record<string, string | number> | undefined;
  if (typeof rawParams === 'string') {
    try {
      const parsed = JSON.parse(rawParams) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
        params = parsed as Record<string, string | number>;
    } catch {
      /* ignore malformed params */
    }
  }
  return {
    n: Number(r['n']),
    id: str(r['id']),
    from: str(r['from_id']),
    to: str(r['to_id']),
    text: str(r['text']),
    at: str(r['at']),
    depth: Number(r['depth'] ?? 0),
    ...(r['kind'] === 'command' ? { kind: 'command' as const } : {}),
    ...(typeof rawKey === 'string' && rawKey ? { key: rawKey } : {}),
    ...(params ? { params } : {}),
  };
}

function toChange(r: Row): StoredChange {
  const snap = r['snapshot'];
  const h = r['after_hash'];
  const restore = r['restore'];
  const opt = (k: string): string | undefined => (typeof r[k] === 'string' ? (r[k] as string) : undefined);
  const headRef = opt('head_ref');
  const gitRoot = opt('git_root');
  const reason = opt('reason');
  return {
    ...(r['via'] === 'bash' ? { via: 'bash' as const } : {}),
    ...(restore === 'head' || restore === 'none' ? { restore } : {}),
    ...(headRef ? { headRef } : {}),
    ...(gitRoot ? { gitRoot } : {}),
    ...(reason ? { reason } : {}),
    ...(Number(r['uncertain']) === 1 ? { uncertain: true } : {}),
    sessionId: str(r['session_id']),
    path: str(r['path']),
    existed: Number(r['existed']) === 1,
    firstAt: str(r['first_at']),
    lastAt: str(r['last_at']),
    ...(typeof snap === 'string' ? { snapshot: snap } : {}),
    ...(typeof h === 'string' ? { afterHash: h } : {}),
  };
}

function toTask(r: Row): StoredTask {
  const a = r['assignee'];
  const res = r['result'];
  let dependsOn: string[] = [];
  try {
    const v = JSON.parse(str(r['depends'])) as unknown;
    if (Array.isArray(v)) dependsOn = v.filter((x): x is string => typeof x === 'string');
  } catch {
    /* keep [] */
  }
  return {
    id: str(r['id']),
    planId: str(r['plan_id']),
    pos: Number(r['pos']),
    key: str(r['key']),
    title: str(r['title']),
    brief: str(r['brief']),
    acceptance: str(r['acceptance']),
    dependsOn,
    status: str(r['status']) as TaskStatus,
    ...(typeof a === 'string' ? { assignee: a } : {}),
    ...(typeof res === 'string' ? { result: res } : {}),
    attempts: Number(r['attempts'] ?? 0),
  };
}
