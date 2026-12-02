// Owns every worker session: spawns the real `claude`, turns pty + hook activity into AgentEvents.
import { randomUUID } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import {
  agentCommands, statusForHook, type AgentCommandInput, type AgentEvent, type AgentSession, type AgentStatus,
} from '@olam/shared';
import { cleanEnv } from './env.js';
import {
  removeSessionDir, startHookServer, writeSessionSettings, type HookEvent, type HookPayload, type HookServer,
} from './hooks.js';
import type { PtyProc, SpawnPty } from './pty.js';

export class AgentError extends Error {
  constructor(readonly code: 'validation' | 'not_found' | 'conflict' | 'internal', message: string) { super(message); }
}

export interface ManagerOptions {
  /** Where per-session settings files live (userData/sessions). */
  dataDir: string;
  spawnPty: SpawnPty;
  emit: (event: AgentEvent) => void;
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
}

const REPLAY_LIMIT = 200_000;
const SPRITES = ['worker-1', 'worker-2', 'worker-3', 'worker-4'];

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

  constructor(private readonly opts: ManagerOptions) {}

  async start(): Promise<void> {
    if (this.hook) return;
    this.hook = await startHookServer((id, event, payload) => this.onHook(id, event, payload));
  }

  list(): AgentSession[] { return [...this.live.values()].map((l) => l.session); }

  snapshot(): AgentEvent { return this.build('agents.snapshot', { agents: this.list() }); }

  async spawn(raw: AgentCommandInput<'agent.spawn'>): Promise<AgentSession> {
    const input = agentCommands['agent.spawn'].input.parse(raw);
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    const projectPath = await this.checkProject(input.projectPath);
    const id = randomUUID();
    this.count += 1;
    const role = input.role?.trim() || 'worker';
    const session: AgentSession = {
      id,
      name: input.name?.trim() || `Agent ${this.count}`,
      role,
      projectPath,
      spriteKey: input.spriteKey ?? SPRITES[(this.count - 1) % SPRITES.length] ?? 'worker-1',
      status: 'starting',
      isCoordinator: false,
      startedAt: new Date().toISOString(),
    };
    const { settingsPath, dir } = await writeSessionSettings({ dir: this.opts.dataDir, sessionId: id, port: this.hook.port, token: this.hook.token });
    // No shell and no user text in a command line except as separate argv items. No permission flags, ever.
    const args = ['--session-id', id, '--settings', settingsPath];
    if (input.role?.trim()) args.push('--append-system-prompt', `Your role in this team: ${role}.`);
    let pty: PtyProc;
    try {
      pty = this.opts.spawnPty(this.opts.claudeBin ?? 'claude', args, {
        cwd: projectPath, env: cleanEnv(this.opts.env ?? process.env), cols: this.opts.cols ?? 120, rows: this.opts.rows ?? 30,
      });
    } catch (e) {
      await removeSessionDir(dir);
      throw new AgentError('internal', `could not start claude: ${e instanceof Error ? e.message : String(e)}`);
    }
    const entry: Live = { session, pty, dir, replay: '', removed: false, killRequested: false };
    this.live.set(id, entry);
    pty.onData((data) => {
      entry.replay = (entry.replay + data).slice(-REPLAY_LIMIT);
      this.opts.emit(this.build('terminal.data', { id, data }));
    });
    pty.onExit(() => void this.remove(entry, entry.killRequested ? 'killed' : 'terminal_closed'));
    this.opts.emit(this.build('agent.added', session));
    return session;
  }

  kill(id: string): void {
    const entry = this.get(id);
    entry.killRequested = true;
    entry.pty.kill();
  }

  input(id: string, data: string): void { this.get(id).pty.write(data); }

  resize(id: string, cols: number, rows: number): void { this.get(id).pty.resize(cols, rows); }

  replay(id: string): string { return this.get(id).replay; }

  async dispose(): Promise<void> {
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

  private async checkProject(path: string): Promise<string> {
    try {
      const real = await realpath(path);
      if (!(await stat(real)).isDirectory()) throw new Error('not a directory');
      return real;
    } catch {
      throw new AgentError('not_found', `project folder not found: ${basename(path)}`);
    }
  }

  private async remove(entry: Live, reason: 'terminal_closed' | 'killed' | 'session_end' | 'error'): Promise<void> {
    if (entry.removed) return;
    entry.removed = true;
    this.live.delete(entry.session.id);
    this.opts.emit(this.build('agent.removed', { id: entry.session.id, reason }));
    await removeSessionDir(entry.dir);
  }

  private onHook(sessionId: string, event: HookEvent, payload: HookPayload): unknown {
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

