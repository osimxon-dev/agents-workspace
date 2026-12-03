// Owns every worker session: spawns the real `claude`, turns pty + hook activity into AgentEvents.
import { randomUUID } from 'node:crypto';
import { readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import {
  agentCommands, statusForHook, type AgentCommandInput, type AgentEvent, type AgentSession, type AgentStatus,
} from '@olam/shared';
import { cleanEnv } from './env.js';
import {
  removeSessionDir, startHookServer, writeSessionSettings, type HookEvent, type HookPayload, type HookServer,
} from './hooks.js';
import type { SqliteStore, StoredSession } from '../store.js';
import type { PtyProc, SpawnPty } from './pty.js';

export class AgentError extends Error {
  constructor(readonly code: 'validation' | 'not_found' | 'conflict' | 'internal', message: string) { super(message); }
}

export interface ManagerOptions {
  /** Where per-session settings files live (userData/sessions). */
  dataDir: string;
  spawnPty: SpawnPty;
  emit: (event: AgentEvent) => void;
  /** Saved workers, projects and settings. Without it the manager is memory-only (unit tests of stage A). */
  store?: SqliteStore;
  /** Does Claude hold a transcript for this session id? Default: look for ~/.claude/projects/<any>/<id>.jsonl. */
  transcriptExists?: (sessionId: string) => Promise<boolean>;
  /** Raw hook feed for diagnostics (smoke tests). Not used for state. */
  onHookRaw?: (sessionId: string, event: string, payload: HookPayload) => void;
  claudeBin?: string;
  env?: NodeJS.ProcessEnv;
  cols?: number;
  rows?: number;
}

interface Live {
  session: AgentSession;
  pty: PtyProc;
  dir: string;
  replay: string;
  removed: boolean;
  killRequested: boolean;
  /** Replay buffer holds every `terminal.data` up to this event seq. */
  replaySeq: number;
}

const REPLAY_LIMIT = 200_000;
const SPRITES = ['worker-1', 'worker-2', 'worker-3', 'worker-4'];

/** True when `~/.claude/projects/<encoded cwd>/<id>.jsonl` exists. The encoding of the folder name is Claude's, so we scan. */
async function claudeTranscriptExists(sessionId: string): Promise<boolean> {
  const root = join(homedir(), '.claude', 'projects');
  try {
    for (const dir of await readdir(root)) {
      try { await stat(join(root, dir, `${sessionId}.jsonl`)); return true; } catch { /* not in this folder */ }
    }
  } catch { /* no projects folder yet */ }
  return false;
}

/** realpath of an existing directory, or a `not_found` error that names only the folder, not the full path. */
export async function resolveFolder(path: string): Promise<string> {
  try {
    const real = await realpath(path);
    if (!(await stat(real)).isDirectory()) throw new Error('not a directory');
    return real;
  } catch {
    throw new AgentError('not_found', `project folder not found: ${basename(path)}`);
  }
}

const short = (s: unknown, n = 200): string | undefined => (typeof s === 'string' && s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : undefined);

function targetOf(payload: HookPayload): string | undefined {
  const i = payload.tool_input ?? {};
  return short(i['file_path'] ?? i['path'] ?? i['command'] ?? i['pattern'] ?? i['url']);
}

export class AgentManager {
  private readonly live = new Map<string, Live>();
  private seq = 0;
  private count = 0;
  private hook: HookServer | null = null;
  /** Set while the app is closing: workers stay in the saved list so they come back on the next start. */
  private disposing = false;

  constructor(private readonly opts: ManagerOptions) {}

  async start(): Promise<void> {
    if (this.hook) return;
    this.hook = await startHookServer((id, event, payload) => this.onHook(id, event, payload));
    // New default names continue after the saved ones ("Agent 3" is never reused).
    this.count = this.opts.store?.sessionCount() ?? 0;
  }

  /** Live workers with their hook-driven status, plus saved workers that are not running (status `exited`) until resumed or removed. */
  list(): AgentSession[] {
    const out = [...this.live.values()].map((l) => l.session);
    for (const s of this.opts.store?.activeSessions() ?? []) {
      if (!this.live.has(s.id)) out.push(toSession(s, 'exited'));
    }
    return out;
  }

  snapshot(): AgentEvent { return this.build('agents.snapshot', { agents: this.list() }); }

  async spawn(raw: AgentCommandInput<'agent.spawn'>): Promise<AgentSession> {
    const input = agentCommands['agent.spawn'].input.parse(raw);
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    const projectPath = await this.checkProject(input.projectPath);
    const id = randomUUID();
    this.count += 1;
    const session: AgentSession = {
      id,
      name: input.name?.trim() || `Agent ${this.count}`,
      role: input.role?.trim() || 'worker',
      projectPath,
      spriteKey: input.spriteKey ?? SPRITES[(this.count - 1) % SPRITES.length] ?? 'worker-1',
      status: 'starting',
      isCoordinator: false,
      startedAt: new Date().toISOString(),
    };
    return this.launch(session, ['--session-id', id], !!input.role?.trim());
  }

  /** Continues a saved session with `claude --resume <id>` in its original folder. The id stays the same. */
  async resume(sessionId: string): Promise<AgentSession> {
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    if (this.live.has(sessionId)) throw new AgentError('conflict', 'this worker is already running');
    const saved = this.opts.store?.getSession(sessionId);
    if (!saved) throw new AgentError('not_found', `no saved worker ${sessionId}`);
    const projectPath = await this.checkProject(saved.projectPath);
    const exists = await (this.opts.transcriptExists ?? claudeTranscriptExists)(sessionId);
    if (!exists) throw new AgentError('not_found', 'Claude has no conversation saved for this worker (nothing was ever sent to it), so it cannot be resumed');
    const session = toSession({ ...saved, projectPath }, 'starting');
    return this.launch(session, ['--resume', sessionId], saved.role !== 'worker');
  }

  private async launch(session: AgentSession, sessionArgs: string[], withRole: boolean): Promise<AgentSession> {
    const hook = this.hook;
    if (!hook) throw new AgentError('internal', 'hook server is not running');
    const { id, projectPath, role } = session;
    const { settingsPath, dir } = await writeSessionSettings({ dir: this.opts.dataDir, sessionId: id, port: hook.port, token: hook.token });
    // No shell and no user text in a command line except as separate argv items. No permission flags, ever
    // (the `skipPermissions` setting is stored but never turned into a flag).
    const args = [...sessionArgs, '--settings', settingsPath];
    if (withRole) args.push('--append-system-prompt', `Your role in this team: ${role}.`);
    let pty: PtyProc;
    try {
      pty = this.opts.spawnPty(this.opts.claudeBin ?? 'claude', args, {
        cwd: projectPath, env: cleanEnv(this.opts.env ?? process.env), cols: this.opts.cols ?? 120, rows: this.opts.rows ?? 30,
      });
    } catch (e) {
      await removeSessionDir(dir);
      throw new AgentError('internal', `could not start claude: ${e instanceof Error ? e.message : String(e)}`);
    }
    const entry: Live = { session, pty, dir, replay: '', removed: false, killRequested: false, replaySeq: 0 };
    this.live.set(id, entry);
    this.opts.store?.saveSession(session);
    this.opts.store?.touchProject(projectPath, basename(projectPath));
    pty.onData((data) => {
      entry.replay = (entry.replay + data).slice(-REPLAY_LIMIT);
      const event = this.build('terminal.data', { id, data });
      entry.replaySeq = event.seq;
      this.opts.emit(event);
    });
    pty.onExit(() => void this.remove(entry, entry.killRequested ? 'killed' : 'terminal_closed'));
    this.opts.emit(this.build('agent.added', session));
    return session;
  }

  /** Stops a running worker, or removes a saved (not running) one from the list. Either way it leaves the saved list. */
  kill(id: string): void {
    const entry = this.live.get(id);
    if (entry) { entry.killRequested = true; entry.pty.kill(); return; }
    const saved = this.opts.store?.getSession(id);
    if (!saved?.active) throw new AgentError('not_found', `no such agent ${id}`);
    this.opts.store?.deactivate(id, 'killed');
    this.opts.emit(this.build('agent.removed', { id, reason: 'killed' }));
  }

  input(id: string, data: string): void { this.get(id).pty.write(data); }

  resize(id: string, cols: number, rows: number): void { this.get(id).pty.resize(cols, rows); }

  /** Output so far and the seq of the last `terminal.data` inside it (the UI drops queued data with seq <= this). */
  replay(id: string): { data: string; seq: number } {
    const e = this.get(id);
    return { data: e.replay, seq: e.replaySeq };
  }

  async dispose(): Promise<void> {
    this.disposing = true;
    for (const entry of this.live.values()) { entry.killRequested = true; try { entry.pty.kill(); } catch { /* already gone */ } }
    await Promise.all([...this.live.values()].map((e) => this.remove(e, 'killed')));
    await this.hook?.close();
    this.hook = null;
  }

  // ---- internals ----
  private get(id: string): Live {
    const entry = this.live.get(id);
    if (!entry) throw new AgentError('not_found', `no such agent ${id}`);
    return entry;
  }

  private checkProject(path: string): Promise<string> { return resolveFolder(path); }

  private async remove(entry: Live, reason: 'terminal_closed' | 'killed' | 'session_end' | 'error'): Promise<void> {
    if (entry.removed) return;
    entry.removed = true;
    this.live.delete(entry.session.id);
    // Closing the app is not the user removing a worker: the row stays active and the worker returns next start.
    if (!this.disposing) this.opts.store?.deactivate(entry.session.id, reason);
    this.opts.emit(this.build('agent.removed', { id: entry.session.id, reason }));
    await removeSessionDir(entry.dir);
  }

  private onHook(sessionId: string, event: HookEvent, payload: HookPayload): unknown {
    this.opts.onHookRaw?.(sessionId, event, payload);
    const entry = this.live.get(sessionId);
    if (!entry || entry.removed) return {};
    const status = statusForHook(event, payload);
    const patch: Partial<Omit<AgentSession, 'id'>> = {};
    if (status && status !== entry.session.status) patch.status = status as AgentStatus;
    if (event === 'PreToolUse' && typeof payload.tool_name === 'string') {
      const target = targetOf(payload);
      patch.activity = target ? { tool: payload.tool_name, target } : { tool: payload.tool_name };
    } else if (event === 'Stop' || event === 'UserPromptSubmit' || event === 'SessionEnd') {
      if (entry.session.activity) patch.activity = undefined;
    }
    if (Object.keys(patch).length > 0) {
      entry.session = { ...entry.session, ...patch };
      if (patch.activity === undefined && 'activity' in patch) delete entry.session.activity;
      this.opts.emit(this.build('agent.updated', { id: sessionId, patch }));
    }
    if (event === 'SessionEnd') void this.remove(entry, entry.killRequested ? 'killed' : 'session_end');
    return {}; // no decision: Claude shows its own permission prompt in the terminal (B adds answers)
  }

  private build<T extends AgentEvent['type']>(type: T, payload: Extract<AgentEvent, { type: T }>['payload']): AgentEvent {
    this.seq += 1;
    return { v: 1, seq: this.seq, ts: new Date().toISOString(), type, payload } as AgentEvent;
  }
}


function toSession(s: StoredSession, status: AgentStatus): AgentSession {
  return {
    id: s.id, name: s.name, role: s.role, projectPath: s.projectPath, spriteKey: s.spriteKey,
    status, isCoordinator: s.isCoordinator, startedAt: s.startedAt,
  };
}
