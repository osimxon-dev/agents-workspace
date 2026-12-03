// Owns every worker session: spawns the real `claude`, turns pty + hook activity into AgentEvents.
import { randomUUID } from 'node:crypto';
import { readdir, realpath, stat, writeFile } from 'node:fs/promises';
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
import type { Logger } from '../log.js';
import { nudgeLine, startTeamServer, teamApi, teamSystemPrompt, teamUpdateLine, TEAM_TOOLS, TeamChat, type ChatMessageOut, type TeamServer } from './team.js';
import { BoardError, TaskBoard } from './teamBoard.js';
import { LIMITS, TeamGuard, type NoticeKind } from './teamLimits.js';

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
  /** Chat delivery timings in ms (tests shorten them). */
  timing?: Partial<typeof DEFAULT_TIMING>;
  /** Error log (no keys, no file or chat content). */
  log?: Logger;
  /** Most workers alive at once. */
  maxWorkers?: number;
  /** Path of resources/team-mcp.cjs. Without it (or without a store) workers start without the team chat tools. */
  teamMcpPath?: string;
  /** Program that runs the MCP script: default is this process with ELECTRON_RUN_AS_NODE=1. */
  mcpCommand?: string;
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
  /** Remove from the live map but keep the saved row (Stop with kill). */
  keepOnRemove?: boolean;
  /** Replay buffer holds every `terminal.data` up to this event seq. */
  replaySeq: number;
  /** SessionStart arrived: Claude's input box is up and takes typed text. */
  ready: boolean;
  /** User messages not yet announced to this worker in its terminal. */
  nudgeDue: number;
  /** A nudge was typed and the worker has not started that turn yet. */
  awaitingTurn: boolean;
  lastInputAt: number;
  readyAt: number;
  lastNudgeAt: number;
  /** The waiting nudge is about tasks/team updates (not only a chat message). */
  teamNudge: boolean;
  retry?: NodeJS.Timeout;
}

const DEFAULT_TIMING = { typingQuietMs: 3000, readySettleMs: 1000, enterDelayMs: 300, turnTimeoutMs: 15_000, nudgeMinMs: LIMITS.nudgeMinMs as number };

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
  private team: TeamServer | null = null;
  private chat: TeamChat | null = null;

  private readonly t: typeof DEFAULT_TIMING;
  constructor(private readonly opts: ManagerOptions) { this.t = { ...DEFAULT_TIMING, ...opts.timing }; }

  async start(): Promise<void> {
    if (this.hook) return;
    this.hook = await startHookServer((id, event, payload) => this.onHook(id, event, payload));
    // New default names continue after the saved ones ("Agent 3" is never reused).
    this.count = this.opts.store?.sessionCount() ?? 0;
    if (this.opts.store && this.opts.teamMcpPath) {
      const store = this.opts.store;
      const guard = new TeamGuard();
      const board = new TaskBoard(store, guard, {
        workers: () => this.list().map((a) => ({ id: a.id, name: a.name, isCoordinator: a.isCoordinator })),
        emitPlan: (plan) => this.opts.emit(this.build('plan.updated', plan)),
        emitTask: (task) => this.opts.emit(this.build('task.updated', task)),
        nudge: (ids) => this.notifyTeam(ids),
        now: () => new Date().toISOString(),
      });
      this.chat = new TeamChat(store, {
        nameOf: (id) => this.list().find((a) => a.id === id)?.name ?? id,
        knows: (id) => this.list().some((a) => a.id === id),
        isCoordinator: (id) => this.list().some((a) => a.id === id && a.isCoordinator),
        notice: (kind, text) => this.notice(kind, text),
        log: (level, area, msg) => this.opts.log?.[level](area, msg),
        saved: (m, from) => { this.opts.emit(this.build('chat.message', m)); this.notifyChat(m, from); },
      }, guard, board);
      this.team = await startTeamServer(teamApi(this.chat), (msg) => this.opts.log?.warn('team', msg));
    }
  }

  private notice(kind: NoticeKind, text: string): void {
    this.opts.log?.warn('team', `notice: ${kind}`);
    this.opts.emit(this.build('team.notice', { kind, text, at: new Date().toISOString() }));
  }

  // ---- team chat ----
  /**
   * chat.send from the user. The message is saved and shown first; delivery to terminals is separate and may wait.
   * `command` goes to the coordinator and opens a draft plan.
   */
  sendChat(text: string, to: string, mode: 'chat' | 'command' = 'chat'): ChatMessageOut {
    const chat = this.chat;
    if (!chat) throw new AgentError('internal', 'team chat is not available');
    if (mode === 'command') {
      const coordinator = this.list().find((a) => a.isCoordinator);
      if (!coordinator) throw new AgentError('validation', "there is no coordinator: start a worker with the role 'coordinator' first");
      if (to !== 'all' && to !== coordinator.id) throw new AgentError('validation', 'a command goes to the coordinator');
      if (!this.live.has(coordinator.id)) throw new AgentError('conflict', 'the coordinator is not running: resume it first');
      try { chat.board.startDraft(); } catch (e) { throw new AgentError('conflict', e instanceof Error ? e.message : 'a plan is already active'); }
      return chat.fromUser(text, coordinator.id, 'command');
    }
    if (to !== 'all' && !this.list().some((a) => a.id === to)) throw new AgentError('not_found', `no such agent ${to}`);
    return chat.fromUser(text, to);
  }

  chatHistory(limit = 200): ChatMessageOut[] { return this.chat?.history(limit) ?? []; }

  currentPlan(): ReturnType<TaskBoard['current']> { return this.chat?.board.current(); }

  /** Event for a plan the renderer may have missed (page reload). */
  planEvent(plan: NonNullable<ReturnType<TaskBoard['current']>>): AgentEvent { return this.build('plan.updated', plan); }

  doctorEvent(checks: { id: string; ok: boolean; detail: string }[]): AgentEvent {
    return this.build('doctor.result', { checks: checks as Extract<AgentEvent, { type: 'doctor.result' }>['payload']['checks'] });
  }

  approvePlan(planId: string): void {
    if (!this.chat) throw new AgentError('internal', 'team chat is not available');
    try { this.chat.board.approve(planId); } catch (e) {
      if (e instanceof BoardError) throw new AgentError(e.message === 'no such plan' ? 'not_found' : 'conflict', e.message);
      throw e;
    }
  }

  /**
   * The Stop button. Freezes the team (no posts, no claims), cancels the open plan and its tasks, forgets waiting nudges and
   * interrupts every worker (Escape). With `kill` the processes end too; they stay in the saved list, resumable.
   */
  stopTeam(kill = false): void {
    if (!this.chat) throw new AgentError('internal', 'team chat is not available');
    this.chat.guard.freeze();
    this.chat.board.stop();
    this.opts.log?.info('team', `stop pressed (kill=${kill})`);
    this.notice('stopped', 'The team was stopped. Nothing runs until you write again.');
    for (const e of [...this.live.values()]) {
      e.nudgeDue = 0; e.teamNudge = false; e.awaitingTurn = false; clearTimeout(e.retry);
      if (kill) { e.keepOnRemove = true; e.killRequested = true; e.pty.kill(); } else e.pty.write('\x1b');
    }
  }

  /** A message was saved. Users' messages go to the addressed workers; agents' messages to the addressed teammates (rate limited, never to the sender). */
  private notifyChat(m: ChatMessageOut, from: 'user' | 'agent'): void {
    const guard = this.chat?.guard;
    if (guard?.frozen) return;
    if (from === 'agent' && guard && guard.botPosts >= LIMITS.botMessages) return;
    for (const e of this.live.values()) {
      if (e.session.id === m.from) continue;
      if (m.to === 'all' || m.to === e.session.id) { e.nudgeDue += 1; this.tryDeliver(e); }
    }
  }

  /** The task board changed for these agents: one "team update" nudge each. */
  private notifyTeam(ids: string[]): void {
    for (const id of ids) {
      const e = this.live.get(id);
      if (!e || this.chat?.guard.frozen) continue;
      e.nudgeDue += 1; e.teamNudge = true; this.tryDeliver(e);
    }
  }

  private canDeliver(e: Live): boolean {
    // `starting` is fine once SessionStart came (the input box is up). `waiting_permission`, `thinking`, `typing`... are busy.
    return !this.chat?.guard.frozen && !e.removed && e.ready && !e.awaitingTurn && ['starting', 'idle', 'waiting_input'].includes(e.session.status);
  }

  private tryDeliver(e: Live): void {
    if (e.nudgeDue <= 0 || !this.canDeliver(e)) return;
    // wait until the person stopped typing here, and a moment after SessionStart for the input box to settle
    const quiet = Math.max(e.lastInputAt + this.t.typingQuietMs, e.readyAt + this.t.readySettleMs, e.lastNudgeAt + this.t.nudgeMinMs) - Date.now();
    if (quiet > 0) { // the person is typing in this terminal: do not interleave
      clearTimeout(e.retry);
      e.retry = setTimeout(() => this.tryDeliver(e), quiet + 50);
      return;
    }
    const count = e.nudgeDue;
    e.nudgeDue = 0;
    e.awaitingTurn = true;
    e.lastNudgeAt = Date.now();
    e.pty.write(e.teamNudge ? teamUpdateLine : nudgeLine(count));
    e.teamNudge = false;
    setTimeout(() => { if (!e.removed) e.pty.write('\r'); }, this.t.enterDelayMs);
    clearTimeout(e.retry);
    // If the turn never starts (text lost), allow another try later.
    e.retry = setTimeout(() => { if (e.awaitingTurn) { e.awaitingTurn = false; e.nudgeDue += count; this.tryDeliver(e); } }, this.t.turnTimeoutMs);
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
    this.checkCapacity();
    this.count += 1;
    const role = input.role?.trim() || 'worker';
    const session: AgentSession = {
      id,
      name: input.name?.trim() || `Agent ${this.count}`,
      role,
      projectPath,
      spriteKey: input.spriteKey ?? SPRITES[(this.count - 1) % SPRITES.length] ?? 'worker-1',
      status: 'starting',
      isCoordinator: role.toLowerCase() === 'coordinator',
      startedAt: new Date().toISOString(),
    };
    return this.launch(session, ['--session-id', id], !!input.role?.trim());
  }

  private checkCapacity(): void {
    const max = this.opts.maxWorkers ?? LIMITS.maxWorkers;
    if (this.live.size >= max) throw new AgentError('conflict', `at most ${max} workers can run at once (memory). Stop one first.`);
  }

  /** Continues a saved session with `claude --resume <id>` in its original folder. The id stays the same. */
  async resume(sessionId: string): Promise<AgentSession> {
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    if (this.live.has(sessionId)) throw new AgentError('conflict', 'this worker is already running');
    this.checkCapacity();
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
    if (this.team && this.opts.teamMcpPath) {
      const mcpPath = join(dir, 'mcp.json');
      // The token is in this 0600 file (not in argv, so not in `ps`).
      await writeFile(mcpPath, JSON.stringify({ mcpServers: { team: {
        type: 'stdio', command: this.opts.mcpCommand ?? process.execPath, args: [this.opts.teamMcpPath],
        env: { ELECTRON_RUN_AS_NODE: '1', OLAM_TEAM_URL: `http://127.0.0.1:${this.team.port}/${id}`, OLAM_TEAM_TOKEN: this.team.register(id), OLAM_TEAM_ROLE: session.isCoordinator ? 'coordinator' : 'worker' },
      } } }), { mode: 0o600 });
      // Only our two tools are pre-allowed. No wildcard and no permission-skipping flag.
      args.push('--mcp-config', mcpPath, '--allowedTools', TEAM_TOOLS.join(','));
      args.push('--append-system-prompt', teamSystemPrompt(session.name, role, session.isCoordinator));
    } else if (withRole) args.push('--append-system-prompt', `Your role in this team: ${role}.`);
    let pty: PtyProc;
    try {
      pty = this.opts.spawnPty(this.opts.claudeBin ?? 'claude', args, {
        cwd: projectPath, env: cleanEnv(this.opts.env ?? process.env), cols: this.opts.cols ?? 120, rows: this.opts.rows ?? 30,
      });
    } catch (e) {
      await removeSessionDir(dir);
      throw new AgentError('internal', `could not start claude: ${e instanceof Error ? e.message : String(e)}`);
    }
    const entry: Live = { session, pty, dir, replay: '', removed: false, killRequested: false, replaySeq: 0, ready: false, nudgeDue: 0, awaitingTurn: false, lastInputAt: 0, readyAt: 0, lastNudgeAt: 0, teamNudge: false };
    if (this.chat) {
      this.chat.startCursor(id);
      if (sessionArgs[0] === '--resume' && this.chat.unreadCount(id) > 0) entry.nudgeDue = 1; // messages that came while it was away
    }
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

  input(id: string, data: string): void { const e = this.get(id); e.lastInputAt = Date.now(); e.pty.write(data); }

  resize(id: string, cols: number, rows: number): void { this.get(id).pty.resize(cols, rows); }

  /** Output so far and the seq of the last `terminal.data` inside it (the UI drops queued data with seq <= this). */
  replay(id: string): { data: string; seq: number } {
    const e = this.get(id);
    return { data: e.replay, seq: e.replaySeq };
  }

  async dispose(): Promise<void> {
    this.disposing = true;
    for (const e of this.live.values()) clearTimeout(e.retry);
    for (const entry of this.live.values()) { entry.killRequested = true; try { entry.pty.kill(); } catch { /* already gone */ } }
    await Promise.all([...this.live.values()].map((e) => this.remove(e, 'killed')));
    await this.hook?.close();
    await this.team?.close();
    this.hook = null;
    this.team = null;
  }

  // ---- doctor probes ----
  /** Posts a test event (for a session that does not exist) to our own hook receiver. */
  async hookSelfTest(): Promise<boolean> {
    const hook = this.hook;
    if (!hook) return false;
    const r = await fetch(`http://127.0.0.1:${hook.port}/${randomUUID()}/SessionStart`, { method: 'POST', headers: { 'x-olam-token': hook.token }, body: '{}' });
    return r.status === 200;
  }

  /** Starts a tiny process through the pty layer and waits for it to end. */
  ptyProbe(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const p = this.opts.spawnPty(process.execPath, ['-e', '0'], { cwd: process.cwd(), env: { ELECTRON_RUN_AS_NODE: '1', PATH: process.env['PATH'] ?? '' }, cols: 80, rows: 24 });
        const timer = setTimeout(() => { try { p.kill(); } catch { /* gone */ } resolve(false); }, 5000);
        p.onExit(() => { clearTimeout(timer); resolve(true); });
      } catch { resolve(false); }
    });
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
    clearTimeout(entry.retry);
    // Closing the app is not the user removing a worker: the row stays active and the worker returns next start.
    this.team?.unregister(entry.session.id);
    if (entry.keepOnRemove && !this.disposing) {
      // Stop with kill: the process ended but the worker stays in the list, resumable.
      this.opts.emit(this.build('agent.updated', { id: entry.session.id, patch: { status: 'exited' } }));
    } else {
      if (!this.disposing) this.opts.store?.deactivate(entry.session.id, reason);
      this.opts.emit(this.build('agent.removed', { id: entry.session.id, reason }));
    }
    await removeSessionDir(entry.dir);
  }

  private onHook(sessionId: string, event: HookEvent, payload: HookPayload): unknown {
    this.opts.onHookRaw?.(sessionId, event, payload);
    const entry = this.live.get(sessionId);
    if (!entry || entry.removed) return {};
    if (event === 'SessionStart') { entry.ready = true; entry.readyAt = Date.now(); }
    if (event === 'UserPromptSubmit') { entry.awaitingTurn = false; clearTimeout(entry.retry); }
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
    else this.tryDeliver(entry); // became idle / ready / answered a permission: send the waiting nudge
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
