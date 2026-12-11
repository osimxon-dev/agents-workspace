// Owns every worker session: spawns the real `claude`, turns pty + hook activity into AgentEvents.
import { randomUUID } from 'node:crypto';
import { readdir, realpath, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import {
  agentCommands,
  STARTUP_PROMPT_TOOL,
  statusForHook,
  type AgentCommandInput,
  type AgentErrorReason,
  type AgentEvent,
  type AgentSession,
  type AgentStatus,
  type GuestSession,
  type HistoryEntry,
  type WorkerPermissionMode,
} from '@teamhouse/shared';
import { cleanEnv } from './env.js';
import { PROVIDERS, providerOf } from './providers.js';
import {
  DEFAULT_PERMISSION_WAIT_MS,
  removeSessionDir,
  startHookServer,
  writeSessionSettings,
  type Endpoint,
  type HookPayload,
  type HookServer,
} from './hooks.js';
import { ChangeError, ChangeTracker, type ChangeNotice } from './changes.js';
import type { SqliteStore, StoredSession } from '../store.js';
import type { PtyProc, SpawnPty } from './pty.js';
import type { Logger } from '../log.js';
import type { NotifyEvent } from '../notify.js';
import {
  nudgeLine,
  startTeamServer,
  teamApi,
  teamSystemPrompt,
  teamUpdateLine,
  TEAM_TOOLS,
  TeamChat,
  type ChatMessageOut,
  type TeamServer,
} from './team.js';
import { BoardError, TaskBoard } from './teamBoard.js';
import { SubagentTracker, subagentSignal } from './subagents.js';
import { liveLimits, lowestLeft, mergeLimits, readRateLimits, type LimitWindows } from './limitState.js';
import { LIMITS, TeamGuard, type NoticeKind } from './teamLimits.js';

/**
 * A refusal the user may see. `message` is short technical English (for logs and tests); `reason` + `detail` let the UI
 * say it in the user's language (for example the full path of a folder that does not exist).
 */
export class AgentError extends Error {
  constructor(
    readonly code: 'validation' | 'not_found' | 'conflict' | 'internal',
    message: string,
    readonly reason?: AgentErrorReason,
    readonly detail?: string,
  ) {
    super(message);
  }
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
  /** Optional desktop notification hook for background alerts. */
  notify?: (event: NotifyEvent) => void;
  /** Most workers alive at once. */
  maxWorkers?: number;
  /** Path of resources/team-mcp.cjs. Without it (or without a store) workers start without the team chat tools. */
  teamMcpPath?: string;
  /** Program that runs the MCP script: default is this process with ELECTRON_RUN_AS_NODE=1. */
  mcpCommand?: string;
  /** How long a permission request waits for the user before TeamHouse gives up and lets Claude ask in its own terminal. */
  permissionWaitMs?: number;
  /** Is this folder inside a git repository? (tests replace it; revert is only allowed in a git project) */
  gitCheck?: (cwd: string) => Promise<boolean>;
  claudeBin?: string;
  /** `--permission-mode` for workers when there is no store (tests). With a store, its `permissionMode` setting wins. Default `default`. */
  permissionMode?: WorkerPermissionMode;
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
  /** Fires when SessionStart is late: see `startupPromptMs`. */
  startupTimer?: NodeJS.Timeout;
}

interface PendingPermission {
  ask: Extract<AgentEvent, { type: 'permission.requested' }>['payload'];
  tool: string;
  settle: (decision: 'allow' | 'deny' | 'none', by: 'user' | 'terminal' | 'timeout', denyMessage?: string) => void;
}

/**
 * `startupPromptMs`: no SessionStart this long after launch means Claude is asking something in the terminal before it
 * starts (folder trust, first-run theme or login). No hook fires while those screens are up (checked with claude 2.1.337),
 * so the silence is the only signal. SessionStart normally comes in about 1 s.
 */
const DEFAULT_TIMING = {
  typingQuietMs: 3000,
  readySettleMs: 1000,
  enterDelayMs: 300,
  turnTimeoutMs: 15_000,
  nudgeMinMs: LIMITS.nudgeMinMs as number,
  startupPromptMs: 8000,
};

const REPLAY_LIMIT = 200_000;
const SPRITES = ['worker-1', 'worker-2', 'worker-3', 'worker-4'];

/** True when `~/.claude/projects/<encoded cwd>/<id>.jsonl` exists. The encoding of the folder name is Claude's, so we scan. */
async function claudeTranscriptExists(sessionId: string): Promise<boolean> {
  const root = join(homedir(), '.claude', 'projects');
  try {
    for (const dir of await readdir(root)) {
      try {
        await stat(join(root, dir, `${sessionId}.jsonl`));
        return true;
      } catch {
        /* not in this folder */
      }
    }
  } catch {
    /* no projects folder yet */
  }
  return false;
}

/**
 * realpath of an existing directory, or a `not_found` error. The message names only the folder (it may end up in a log);
 * `detail` holds the full path that was tried, which the UI shows to the user.
 */
export async function resolveFolder(path: string): Promise<string> {
  try {
    const real = await realpath(path);
    if (!(await stat(real)).isDirectory()) throw new Error('not a directory');
    return real;
  } catch {
    throw new AgentError('not_found', `project folder not found: ${basename(path)}`, 'folder_not_found', resolve(path));
  }
}

const short = (s: unknown, n = 200): string | undefined =>
  typeof s === 'string' && s ? (s.length > n ? `${s.slice(0, n - 1)}…` : s) : undefined;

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
  private readonly pending = new Map<string, PendingPermission>();
  private changes: ChangeTracker | null = null;
  private readonly lastUsageKey = new Map<string, string>();
  /** Latest token counts per live worker, and the account-wide limit windows merged from every status line. */
  private readonly lastTokens = new Map<string, { inputTokens: number; outputTokens: number }>();
  private accountLimits: LimitWindows | undefined;
  /**
   * Other session ids our workers' hooks reported (a worker that ran `/clear` writes a new transcript under a new id,
   * while its hooks still come to its own URL). Owned too, so such a transcript is never shown as a guest.
   */
  private readonly aliases = new Set<string>();
  /** Sub-agents (Agent tool) of live workers, shown next to them in the office (`subagents.updated`). */
  private readonly subagents = new SubagentTracker();

  private readonly t: typeof DEFAULT_TIMING;
  constructor(private readonly opts: ManagerOptions) {
    this.t = { ...DEFAULT_TIMING, ...opts.timing };
  }

  async start(): Promise<void> {
    if (this.hook) return;
    this.hook = await startHookServer((id, event, payload) => this.onHook(id, event, payload));
    // New default names continue after the saved ones ("Agent 3" is never reused).
    this.count = this.opts.store?.sessionCount() ?? 0;
    if (this.opts.store) {
      this.changes = new ChangeTracker(this.opts.store, {
        dir: this.opts.dataDir,
        sessionOf: (id) => {
          const s = this.list().find((a) => a.id === id);
          return s ? { id: s.id, projectPath: s.projectPath } : undefined;
        },
        ...(this.opts.gitCheck ? { git: this.opts.gitCheck } : {}),
        log: (msg) => this.opts.log?.warn('changes', msg),
      });
    }
    if (this.opts.store && this.opts.teamMcpPath) {
      const store = this.opts.store;
      const guard = new TeamGuard();
      const board = new TaskBoard(store, guard, {
        workers: () => this.list().map((a) => ({ id: a.id, name: a.name, isCoordinator: a.isCoordinator })),
        emitPlan: (plan) => {
          this.opts.emit(this.build('plan.updated', plan));
          if (plan.status === 'proposed') {
            const coord = this.list().find((a) => a.isCoordinator);
            this.opts.notify?.({
              kind: 'plan_proposed',
              workerId: coord?.id ?? 'coordinator',
              workerName: coord?.name ?? 'Coordinator',
            });
          }
        },
        emitTask: (task) => {
          this.opts.emit(this.build('task.updated', task));
          if (task.status === 'failed') {
            const worker = task.assigneeId ? this.list().find((a) => a.id === task.assigneeId) : undefined;
            this.opts.notify?.({
              kind: 'task_failed',
              workerId: worker?.id ?? task.assigneeId ?? 'team',
              workerName: worker?.name ?? 'Team',
            });
          }
        },
        nudge: (ids) => this.notifyTeam(ids),
        isLive: (id) => this.live.has(id),
        say: (text, i18n) => this.chat?.system(text, i18n),
        now: () => new Date().toISOString(),
      });
      this.chat = new TeamChat(
        store,
        {
          // A worker of an earlier run is not in the list any more, but its old messages keep its name.
          nameOf: (id) => this.list().find((a) => a.id === id)?.name ?? this.opts.store?.getSession(id)?.name ?? id,
          knows: (id) => this.list().some((a) => a.id === id),
          isCoordinator: (id) => this.list().some((a) => a.id === id && a.isCoordinator),
          liveWorkers: () =>
            this.list()
              .filter((a) => this.live.has(a.id))
              .map((a) => ({ id: a.id, isCoordinator: a.isCoordinator })),
          locale: () => this.opts.store?.getSettings().locale ?? 'uz',
          nudge: (ids) => this.notifyTeam(ids),
          notice: (kind, text) => this.notice(kind, text),
          log: (level, area, msg) => this.opts.log?.[level](area, msg),
          saved: (m, from) => {
            this.opts.emit(this.build('chat.message', m));
            if (from !== 'system') this.notifyChat(m, from);
          },
        },
        guard,
        board,
      );
      this.team = await startTeamServer(teamApi(this.chat), (msg) => this.opts.log?.warn('team', msg));
    }
    this.archivePreviousRun();
  }

  /**
   * Every start begins with an empty office (owner's rule): workers of an earlier run (closed or crashed app) are not
   * shown and not restarted. They move to the history (`history.list`), resumable with `agent.resume`. Their open tasks
   * are handed on or failed, as for any worker that is gone.
   */
  private archivePreviousRun(): void {
    const gone = this.opts.store?.archiveActive('app_closed') ?? [];
    if (gone.length > 0)
      this.opts.log?.info('agents', `start: ${gone.length} worker(s) of the last run moved to the history`);
    for (const g of gone) {
      try {
        this.chat?.board.workerLost(g.id, g.name);
      } catch (e) {
        this.opts.log?.error('team', `workerLost failed: ${e instanceof Error ? e.message : 'error'}`);
      }
    }
  }

  /** Workers that are not running: earlier runs, and those that ended in this one. Newest first. */
  history(): HistoryEntry[] {
    return (this.opts.store?.historySessions() ?? [])
      .filter((s) => !this.live.has(s.id))
      .map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        projectPath: s.projectPath,
        spriteKey: s.spriteKey,
        isCoordinator: s.isCoordinator,
        startedAt: s.startedAt,
        ...(s.endedAt ? { endedAt: s.endedAt } : {}),
      }));
  }

  /** Takes a worker out of the history. Its saved chat and changes stay (and `owns()` stays true for it). */
  forget(sessionId: string): void {
    if (this.live.has(sessionId)) throw new AgentError('conflict', 'this worker is running', 'already_running');
    if (!this.opts.store?.forgetSession(sessionId))
      throw new AgentError('not_found', `no worker ${sessionId} in the history`, 'agent_gone');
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
      if (!coordinator)
        throw new AgentError(
          'validation',
          "there is no coordinator: start a worker with the role 'coordinator' first",
          'no_coordinator',
        );
      if (to !== 'all' && to !== coordinator.id)
        throw new AgentError('validation', 'a command goes to the coordinator');
      if (!this.live.has(coordinator.id))
        throw new AgentError('conflict', 'the coordinator is not running: resume it first', 'coordinator_stopped');
      try {
        chat.board.startDraft();
      } catch (e) {
        throw new AgentError('conflict', e instanceof Error ? e.message : 'a plan is already active', 'plan_active');
      }
      return chat.fromUser(text, coordinator.id, 'command');
    }
    if (to !== 'all' && !this.list().some((a) => a.id === to))
      throw new AgentError('not_found', `no such agent ${to}`, 'agent_gone');
    return chat.fromUser(text, to);
  }

  chatHistory(limit = 200): ChatMessageOut[] {
    return this.chat?.history(limit) ?? [];
  }

  currentPlan(): ReturnType<TaskBoard['current']> {
    return this.chat?.board.current();
  }

  /** Event for a plan the renderer may have missed (page reload). */
  planEvent(plan: NonNullable<ReturnType<TaskBoard['current']>>): AgentEvent {
    return this.build('plan.updated', plan);
  }

  /** Terminal sessions for the office (`guests.updated`). Never part of `list()`: the team tools and chat must not see them. */
  guestsEvent(guests: GuestSession[]): AgentEvent {
    return this.build('guests.updated', { guests });
  }

  /** Current sub-agents of every worker that has some (sent after a page reload; empty lists are not sent). */
  subagentEvents(): AgentEvent[] {
    return this.subagents.parents().map((parentId) => this.subagentsEvent(parentId));
  }

  private subagentsEvent(parentId: string): AgentEvent {
    return this.build('subagents.updated', { parentId, subagents: this.subagents.list(parentId) });
  }

  /** True for every session TeamHouse started: live, saved, and ended ones still in the database. */
  owns(sessionId: string): boolean {
    return (
      this.live.has(sessionId) || this.aliases.has(sessionId) || this.opts.store?.getSession(sessionId) !== undefined
    );
  }

  doctorEvent(checks: { id: string; ok: boolean; detail: string }[]): AgentEvent {
    return this.build('doctor.result', {
      checks: checks as Extract<AgentEvent, { type: 'doctor.result' }>['payload']['checks'],
    });
  }

  approvePlan(planId: string): void {
    if (!this.chat) throw new AgentError('internal', 'team chat is not available');
    try {
      this.chat.board.approve(planId);
    } catch (e) {
      if (e instanceof BoardError)
        throw new AgentError(e.message === 'no such plan' ? 'not_found' : 'conflict', e.message);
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
    for (const p of [...this.pending.values()]) p.settle('deny', 'user', 'The user pressed Stop in TeamHouse.');
    for (const e of [...this.live.values()]) {
      e.nudgeDue = 0;
      e.teamNudge = false;
      e.awaitingTurn = false;
      clearTimeout(e.retry);
      if (kill) {
        e.keepOnRemove = true;
        e.killRequested = true;
        e.pty.kill();
      } else e.pty.write('\x1b');
    }
  }

  /** A message was saved. Users' messages go to the addressed workers; agents' messages to the addressed teammates (rate limited, never to the sender). */
  private notifyChat(m: ChatMessageOut, from: 'user' | 'agent'): void {
    const guard = this.chat?.guard;
    if (guard?.frozen) return;
    if (from === 'agent' && guard && guard.botPosts >= LIMITS.botMessages) return;
    for (const e of this.live.values()) {
      if (e.session.id === m.from) continue;
      if (m.to === 'all' || m.to === e.session.id) {
        e.nudgeDue += 1;
        this.tryDeliver(e);
      }
    }
  }

  /** The task board changed for these agents: one "team update" nudge each. */
  private notifyTeam(ids: string[]): void {
    for (const id of ids) {
      const e = this.live.get(id);
      if (!e || this.chat?.guard.frozen) continue;
      e.nudgeDue += 1;
      e.teamNudge = true;
      this.tryDeliver(e);
    }
  }

  private canDeliver(e: Live): boolean {
    // `starting` is fine once SessionStart came (the input box is up). `waiting_permission`, `thinking`, `typing`... are busy.
    return (
      !this.chat?.guard.frozen &&
      !e.removed &&
      e.ready &&
      !e.awaitingTurn &&
      ['starting', 'idle', 'waiting_input'].includes(e.session.status)
    );
  }

  private tryDeliver(e: Live): void {
    if (e.nudgeDue <= 0 || !this.canDeliver(e)) return;
    // wait until the person stopped typing here, and a moment after SessionStart for the input box to settle
    const quiet =
      Math.max(
        e.lastInputAt + this.t.typingQuietMs,
        e.readyAt + this.t.readySettleMs,
        e.lastNudgeAt + this.t.nudgeMinMs,
      ) - Date.now();
    if (quiet > 0) {
      // the person is typing in this terminal: do not interleave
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
    setTimeout(() => {
      if (!e.removed) e.pty.write('\r');
    }, this.t.enterDelayMs);
    clearTimeout(e.retry);
    // If the turn never starts (text lost), allow another try later.
    e.retry = setTimeout(() => {
      if (e.awaitingTurn) {
        e.awaitingTurn = false;
        e.nudgeDue += count;
        this.tryDeliver(e);
      }
    }, this.t.turnTimeoutMs);
  }

  /** Live workers with their hook-driven status, plus workers stopped with Stop + kill in this run (status `exited`) until resumed or removed. Earlier runs are in `history()`. */
  list(): AgentSession[] {
    const out = [...this.live.values()].map((l) => l.session);
    for (const s of this.opts.store?.activeSessions() ?? []) {
      if (!this.live.has(s.id)) out.push(toSession(s, 'exited'));
    }
    return out;
  }

  snapshot(): AgentEvent {
    return this.build('agents.snapshot', { agents: this.list() });
  }

  async spawn(raw: AgentCommandInput<'agent.spawn'>): Promise<AgentSession> {
    const input = agentCommands['agent.spawn'].input.parse(raw);
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    const projectPath = await this.checkProject(input.projectPath);
    const id = randomUUID();
    this.checkCapacity();
    this.count += 1;
    const role = input.role?.trim() || 'worker';
    const provider = providerOf(input.provider);
    const integrated = PROVIDERS[provider].integrated;
    const session: AgentSession = {
      id,
      name: input.name?.trim() || `Agent ${this.count}`,
      role,
      projectPath,
      spriteKey: input.spriteKey ?? SPRITES[(this.count - 1) % SPRITES.length] ?? 'worker-1',
      provider,
      // A plain terminal has no hook to say it started: it is ready as soon as it runs.
      status: integrated ? 'starting' : 'idle',
      isCoordinator: role.toLowerCase() === 'coordinator',
      startedAt: new Date().toISOString(),
    };
    return this.launch(session, integrated ? ['--session-id', id] : [], !!input.role?.trim());
  }

  private checkCapacity(): void {
    const max = this.opts.maxWorkers ?? LIMITS.maxWorkers;
    if (this.live.size >= max)
      throw new AgentError(
        'conflict',
        `at most ${max} workers can run at once (memory). Stop one first.`,
        'too_many_workers',
        String(max),
      );
  }

  /** Continues a saved session with `claude --resume <id>` in its original folder. The id stays the same. */
  async resume(sessionId: string): Promise<AgentSession> {
    if (!this.hook) throw new AgentError('internal', 'hook server is not running');
    if (this.live.has(sessionId)) throw new AgentError('conflict', 'this worker is already running', 'already_running');
    this.checkCapacity();
    const saved = this.opts.store?.getSession(sessionId);
    if (!saved) throw new AgentError('not_found', `no saved worker ${sessionId}`, 'agent_gone');
    const spec = PROVIDERS[providerOf(saved.provider)];
    if (!spec.integrated)
      throw new AgentError('conflict', `${spec.label} workers cannot be resumed from TeamHouse yet`);
    const projectPath = await this.checkProject(saved.projectPath);
    const exists = await (this.opts.transcriptExists ?? claudeTranscriptExists)(sessionId);
    if (!exists)
      throw new AgentError(
        'not_found',
        'Claude has no conversation saved for this worker (nothing was ever sent to it), so it cannot be resumed',
        'no_transcript',
      );
    const session = toSession({ ...saved, projectPath }, 'starting');
    return this.launch(session, ['--resume', sessionId], saved.role !== 'worker');
  }

  private async launch(session: AgentSession, sessionArgs: string[], withRole: boolean): Promise<AgentSession> {
    const hook = this.hook;
    if (!hook) throw new AgentError('internal', 'hook server is not running');
    const { id, projectPath, role } = session;
    const { settingsPath, dir } = await writeSessionSettings({
      dir: this.opts.dataDir,
      sessionId: id,
      port: hook.port,
      token: hook.token,
    });
    // No shell and no user text in a command line except as separate argv items. The only permission flag is
    // `--permission-mode` with a mode in which Claude still asks (owner's decision: `default`). Nothing that skips
    // prompts, ever: the `skipPermissions` setting is stored but never turned into a flag.
    const mode = this.opts.store?.getSettings().permissionMode ?? this.opts.permissionMode ?? 'default';
    // Only Claude gets our flags. Other tools start with their own defaults: TeamHouse cannot pass them permission
    // or team settings it does not know.
    const spec = PROVIDERS[providerOf(session.provider)];
    const args = spec.integrated ? [...sessionArgs, '--permission-mode', mode, '--settings', settingsPath] : [];
    if (spec.integrated && this.team && this.opts.teamMcpPath) {
      const mcpPath = join(dir, 'mcp.json');
      // The token is in this 0600 file (not in argv, so not in `ps`).
      await writeFile(
        mcpPath,
        JSON.stringify({
          mcpServers: {
            team: {
              type: 'stdio',
              command: this.opts.mcpCommand ?? process.execPath,
              args: [this.opts.teamMcpPath],
              env: {
                ELECTRON_RUN_AS_NODE: '1',
                TEAMHOUSE_TEAM_URL: `http://127.0.0.1:${this.team.port}/${id}`,
                TEAMHOUSE_TEAM_TOKEN: this.team.register(id),
                TEAMHOUSE_TEAM_ROLE: session.isCoordinator ? 'coordinator' : 'worker',
              },
            },
          },
        }),
        { mode: 0o600 },
      );
      // Only our two tools are pre-allowed. No wildcard and no permission-skipping flag.
      args.push('--mcp-config', mcpPath, '--allowedTools', TEAM_TOOLS.join(','));
      args.push('--append-system-prompt', teamSystemPrompt(session.name, role, session.isCoordinator));
    } else if (spec.integrated && withRole) args.push('--append-system-prompt', `Your role in this team: ${role}.`);
    let pty: PtyProc;
    try {
      pty = this.opts.spawnPty(spec.integrated ? (this.opts.claudeBin ?? 'claude') : spec.bin, args, {
        cwd: projectPath,
        env: cleanEnv(this.opts.env ?? process.env),
        cols: this.opts.cols ?? 120,
        rows: this.opts.rows ?? 30,
      });
    } catch (e) {
      await removeSessionDir(dir);
      const why = e instanceof Error ? e.message : String(e);
      throw new AgentError('internal', `could not start claude: ${why}`, 'claude_not_started', why.slice(0, 200));
    }
    const entry: Live = {
      session,
      pty,
      dir,
      replay: '',
      removed: false,
      killRequested: false,
      replaySeq: 0,
      ready: false,
      nudgeDue: 0,
      awaitingTurn: false,
      lastInputAt: 0,
      readyAt: 0,
      lastNudgeAt: 0,
      teamNudge: false,
    };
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
    // The startup prompt is Claude's (it answers Claude's own first-run question). Other tools have none.
    if (spec.integrated) entry.startupTimer = setTimeout(() => this.startupPrompt(entry), this.t.startupPromptMs);
    this.opts.emit(this.build('agent.added', session));
    return session;
  }

  /** SessionStart is late: Claude waits for an answer in the worker's terminal. Shown as a question, once. */
  private startupPrompt(entry: Live): void {
    if (entry.removed || entry.ready) return;
    const patch = { status: 'waiting_input' as const, activity: { tool: STARTUP_PROMPT_TOOL } };
    entry.session = { ...entry.session, ...patch };
    this.opts.log?.info('agent', 'no SessionStart yet: waiting for an answer in the terminal');
    this.opts.emit(this.build('agent.updated', { id: entry.session.id, patch }));
    const name = entry.session.name;
    this.chat?.system(
      `${name} has not started yet: Claude is asking something in ${name}'s terminal (for example whether to trust the folder). Open ${name}'s terminal and answer there.`,
      { key: 'chat.system.notStarted', params: { name } },
    );
    this.opts.notify?.({ kind: 'not_started', workerId: entry.session.id, workerName: name });
  }

  /** Stops a running worker, or removes a saved (not running) one from the list. Either way it leaves the saved list. */
  kill(id: string): void {
    const entry = this.live.get(id);
    if (entry) {
      entry.killRequested = true;
      entry.pty.kill();
      return;
    }
    const saved = this.opts.store?.getSession(id);
    if (!saved?.active) throw new AgentError('not_found', `no such agent ${id}`, 'agent_gone');
    this.opts.store?.deactivate(id, 'killed');
    this.opts.emit(this.build('agent.removed', { id, reason: 'killed' }));
  }

  input(id: string, data: string): void {
    const e = this.get(id);
    e.lastInputAt = Date.now();
    e.pty.write(data);
  }

  resize(id: string, cols: number, rows: number): void {
    this.get(id).pty.resize(cols, rows);
  }

  /** Output so far and the seq of the last `terminal.data` inside it (the UI drops queued data with seq <= this). */
  replay(id: string): { data: string; seq: number } {
    const e = this.get(id);
    return { data: e.replay, seq: e.replaySeq };
  }

  async dispose(): Promise<void> {
    this.disposing = true;
    for (const p of [...this.pending.values()]) p.settle('none', 'terminal');
    for (const e of this.live.values()) {
      clearTimeout(e.retry);
      clearTimeout(e.startupTimer);
    }
    for (const entry of this.live.values()) {
      entry.killRequested = true;
      try {
        entry.pty.kill();
      } catch {
        /* already gone */
      }
    }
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
    const r = await fetch(`http://127.0.0.1:${hook.port}/${randomUUID()}/SessionStart`, {
      method: 'POST',
      headers: { 'x-teamhouse-token': hook.token },
      body: '{}',
    });
    return r.status === 200;
  }

  /** Starts a tiny process through the pty layer and waits for it to end. */
  ptyProbe(): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const p = this.opts.spawnPty(process.execPath, ['-e', '0'], {
          cwd: process.cwd(),
          env: { ELECTRON_RUN_AS_NODE: '1', PATH: process.env['PATH'] ?? '' },
          cols: 80,
          rows: 24,
        });
        const timer = setTimeout(() => {
          try {
            p.kill();
          } catch {
            /* gone */
          }
          resolve(false);
        }, 5000);
        p.onExit(() => {
          clearTimeout(timer);
          resolve(true);
        });
      } catch {
        resolve(false);
      }
    });
  }

  // ---- internals ----
  private get(id: string): Live {
    const entry = this.live.get(id);
    if (!entry) throw new AgentError('not_found', `no such agent ${id}`, 'agent_gone');
    return entry;
  }

  private checkProject(path: string): Promise<string> {
    return resolveFolder(path);
  }

  private async remove(entry: Live, reason: 'terminal_closed' | 'killed' | 'session_end' | 'error'): Promise<void> {
    if (entry.removed) return;
    entry.removed = true;
    this.live.delete(entry.session.id);
    clearTimeout(entry.retry);
    clearTimeout(entry.startupTimer);
    // Closing the app is not the user removing a worker: the row stays active (with its close time) and the next start
    // moves it to the history, where it can be resumed.
    this.team?.unregister(entry.session.id);
    this.lastUsageKey.delete(entry.session.id);
    this.lastTokens.delete(entry.session.id);
    // Its sub-agents go with it, also when the row stays (Stop with kill emits `agent.updated`, not `agent.removed`).
    if (this.subagents.clear(entry.session.id)) this.opts.emit(this.subagentsEvent(entry.session.id));
    for (const p of [...this.pending.values()]) if (p.ask.sessionId === entry.session.id) p.settle('none', 'terminal');
    if (entry.keepOnRemove && !this.disposing) {
      // Stop with kill: the process ended but the worker stays in the list, resumable.
      this.opts.emit(this.build('agent.updated', { id: entry.session.id, patch: { status: 'exited' } }));
    } else {
      if (!this.disposing) this.opts.store?.deactivate(entry.session.id, reason);
      else this.opts.store?.markClosed(entry.session.id);
      this.opts.emit(this.build('agent.removed', { id: entry.session.id, reason }));
      // Its task must not stay `running` forever. (Not when the whole app is closing: the next start hands its tasks on.)
      if (!this.disposing) {
        try {
          this.chat?.board.workerLost(entry.session.id, entry.session.name);
        } catch (e) {
          this.opts.log?.error('team', `workerLost failed: ${e instanceof Error ? e.message : 'error'}`);
        }
      }
    }
    await removeSessionDir(entry.dir);
  }

  private async onHook(sessionId: string, event: Endpoint, payload: HookPayload): Promise<unknown> {
    this.opts.onHookRaw?.(sessionId, event, payload);
    const entry = this.live.get(sessionId);
    if (!entry || entry.removed) return {};
    const reported = payload['session_id'];
    if (typeof reported === 'string' && reported !== sessionId && reported.length <= 100) this.aliases.add(reported);
    if (event === 'StatusLine') {
      this.onStatusLine(entry, payload);
      return {};
    }
    if (event === 'SessionStart') {
      entry.ready = true;
      entry.readyAt = Date.now();
      clearTimeout(entry.startupTimer);
    }
    if (event === 'UserPromptSubmit') {
      entry.awaitingTurn = false;
      clearTimeout(entry.retry);
    }
    // Anything but a new permission request means the worker moved on: an open request was answered in the terminal.
    // Sub-agent start/stop is not an answer: a parallel sub-agent may start while another one waits for permission.
    if (
      event !== 'PermissionRequest' &&
      event !== 'Notification' &&
      event !== 'SubagentStart' &&
      event !== 'SubagentStop'
    )
      this.resolveFor(sessionId, event === 'PostToolUse' ? 'allow' : 'none', 'terminal');
    const status = statusForHook(event, payload);
    const patch: Partial<Omit<AgentSession, 'id'>> = {};
    if (status && status !== entry.session.status) patch.status = status as AgentStatus;
    if (event === 'PreToolUse' && typeof payload.tool_name === 'string') {
      const target = targetOf(payload);
      patch.activity = target ? { tool: payload.tool_name, target } : { tool: payload.tool_name };
    } else if (event === 'Stop' || event === 'UserPromptSubmit' || event === 'SessionEnd' || event === 'SessionStart') {
      if (entry.session.activity) patch.activity = undefined;
    }
    if (Object.keys(patch).length > 0) {
      entry.session = { ...entry.session, ...patch };
      if (patch.activity === undefined && 'activity' in patch) delete entry.session.activity;
      this.opts.emit(this.build('agent.updated', { id: sessionId, patch }));
    }
    try {
      if (this.subagents.apply(sessionId, subagentSignal(event, payload)))
        this.opts.emit(this.subagentsEvent(sessionId));
    } catch (e) {
      this.opts.log?.warn('subagents', `tracking failed: ${e instanceof Error ? e.name : 'error'}`);
    } // a malformed hook must never block the worker
    const toolUseId = typeof payload['tool_use_id'] === 'string' ? payload['tool_use_id'] : undefined;
    if (event === 'PreToolUse')
      await this.trackChange(() => this.changes?.before(sessionId, payload.tool_name, payload.tool_input, toolUseId));
    if (event === 'PostToolUse')
      await this.trackChange(async () =>
        this.emitChanges(
          sessionId,
          await this.changes?.after(sessionId, payload.tool_name, payload.tool_input, toolUseId),
        ),
      );
    // A Bash command whose PostToolUse never came (it failed, or was interrupted) is compared when the worker stops.
    if (event === 'Stop' || event === 'SessionEnd')
      await this.trackChange(async () => this.emitChanges(sessionId, await this.changes?.settle(sessionId)));
    if (event === 'SessionEnd') void this.remove(entry, entry.killRequested ? 'killed' : 'session_end');
    else this.tryDeliver(entry); // became idle / ready / answered a permission: send the waiting nudge
    if (event === 'PermissionRequest') return this.askPermission(entry, payload);
    return {};
  }

  private emitChanges(sessionId: string, done: ChangeNotice[] | undefined): void {
    for (const d of done ?? []) {
      const at = new Date().toISOString();
      this.opts.emit(this.build('file.changed', { sessionId, path: d.path, kind: d.kind, at }));
      if (d.others.length > 0)
        this.opts.emit(this.build('conflict.detected', { path: d.path, sessionIds: [sessionId, ...d.others], at }));
    }
  }

  private async trackChange(fn: () => Promise<unknown> | undefined): Promise<void> {
    try {
      await fn();
    } catch (e) {
      this.opts.log?.warn('changes', `tracking failed: ${e instanceof Error ? e.name : 'error'}`);
    } // never block the worker
  }

  // ---- permissions center ----
  /**
   * Holds the hook's HTTP answer until the user decides (`permission.answer`), the worker moves on without us (answered in
   * the terminal), or `permissionWaitMs` passes. On timeout we send no decision, so Claude shows its own prompt in the terminal,
   * and the chat gets a plain line saying so.
   */
  private askPermission(entry: Live, payload: HookPayload): Promise<unknown> {
    const sessionId = entry.session.id;
    this.resolveFor(sessionId, 'none', 'terminal'); // a new request replaces a stale one of the same worker
    const requestId = randomUUID();
    const tool = typeof payload.tool_name === 'string' ? payload.tool_name : 'tool';
    const target = targetOf(payload);
    const ask = {
      requestId,
      sessionId,
      tool,
      summary: (target ? `${tool}: ${target}` : tool).slice(0, 500),
      answerable: true,
      requestedAt: new Date().toISOString(),
    };
    const wait = this.opts.permissionWaitMs ?? DEFAULT_PERMISSION_WAIT_MS;
    return new Promise((resolve) => {
      const timer = setTimeout(() => settle('none', 'timeout'), wait);
      const settle: PendingPermission['settle'] = (decision, by, denyMessage) => {
        if (!this.pending.delete(requestId)) return;
        clearTimeout(timer);
        this.opts.emit(this.build('permission.resolved', { requestId, allowed: decision === 'allow', by }));
        if (by === 'timeout') {
          const name = this.list().find((a) => a.id === sessionId)?.name ?? 'a worker';
          this.opts.log?.warn('permission', 'request timed out');
          const summary = ask.summary.slice(0, 120);
          this.chat?.system(
            `${name} asked for permission (${summary}) and nobody answered in time. TeamHouse stopped waiting: the question is still open in ${name}'s terminal, answer it there.`,
            { key: 'chat.system.permissionTimeout', params: { name, summary } },
          );
        }
        resolve(
          by !== 'user'
            ? {}
            : {
                hookSpecificOutput: {
                  hookEventName: 'PermissionRequest',
                  decision:
                    decision === 'allow'
                      ? { behavior: 'allow' }
                      : { behavior: 'deny', message: denyMessage ?? 'Denied by the user in TeamHouse.' },
                },
              },
        );
      };
      this.pending.set(requestId, { ask, tool, settle });
      this.opts.emit(this.build('permission.requested', ask));
      this.opts.notify?.({ kind: 'permission_requested', workerId: sessionId, workerName: entry.session.name });
    });
  }

  /** Closes this worker's open request(s) without a decision from TeamHouse (the answer came from the terminal, or the worker is gone). */
  private resolveFor(sessionId: string, decision: 'allow' | 'none', by: 'terminal'): void {
    for (const p of [...this.pending.values()]) if (p.ask.sessionId === sessionId) p.settle(decision, by);
  }

  /** `permission.answer` from the UI. */
  answerPermission(requestId: string, allow: boolean): void {
    const p = this.pending.get(requestId);
    if (!p)
      throw new AgentError(
        'not_found',
        'this permission request is no longer waiting (it was answered, timed out or the worker ended)',
        'permission_closed',
      );
    p.settle(allow ? 'allow' : 'deny', 'user');
  }

  pendingPermissionEvents(): AgentEvent[] {
    return [...this.pending.values()].map((p) => this.build('permission.requested', p.ask));
  }

  // ---- changes ----
  private tracker(): ChangeTracker {
    if (!this.changes) throw new AgentError('internal', 'change tracking needs storage');
    return this.changes;
  }
  async changeList(sessionId?: string): ReturnType<ChangeTracker['list']> {
    return this.tracker().list(sessionId);
  }
  async changeRevert(sessionId: string, paths: string[] | undefined, force: boolean): Promise<{ conflicts: string[] }> {
    try {
      return await this.tracker().revert(sessionId, paths, force);
    } catch (e) {
      if (e instanceof ChangeError) throw new AgentError(e.code, e.message);
      throw e;
    }
  }

  // ---- usage ----
  /** The status line JSON Claude hands to its status command: context size, tokens, and (subscribers only) rate limits. Fields that are missing stay unknown. */
  private onStatusLine(entry: Live, p: HookPayload): void {
    const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
    const obj = (v: unknown): Record<string, unknown> =>
      v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
    const cw = obj(p['context_window']);
    const rl = obj(p['rate_limits']);
    const used = num(cw['used_percentage']);
    if (used !== undefined) {
      const left = Math.max(0, Math.min(100, Math.round(100 - used)));
      if (entry.session.contextLeftPct !== left) {
        entry.session = { ...entry.session, contextLeftPct: left };
        this.opts.emit(this.build('agent.updated', { id: entry.session.id, patch: { contextLeftPct: left } }));
      }
    }
    // Account-wide: every session reports the same two windows, so reports are merged, not taken one by one (a session
    // that idled through a reset must not bring back the old number). Neither present (API key, Claude still fetching
    // them, older Claude) = unknown, never a guess.
    this.accountLimits = mergeLimits(this.accountLimits, readRateLimits(rl), Date.now());
    const limits = this.accountLimits;
    const limitLeftPct = lowestLeft(limits);
    const inputTokens = num(cw['total_input_tokens']);
    const outputTokens = num(cw['total_output_tokens']);
    const key = `${entry.session.id}|${limitLeftPct}|${inputTokens}|${outputTokens}|${JSON.stringify(limits ?? null)}`;
    this.lastTokens.set(entry.session.id, { inputTokens: inputTokens ?? 0, outputTokens: outputTokens ?? 0 });
    if (
      key === this.lastUsageKey.get(entry.session.id) ||
      (inputTokens === undefined && outputTokens === undefined && limitLeftPct === undefined)
    )
      return;
    this.lastUsageKey.set(entry.session.id, key);
    this.opts.emit(
      this.build('usage.updated', {
        sessionId: entry.session.id,
        inputTokens: Math.max(0, Math.trunc(inputTokens ?? 0)),
        outputTokens: Math.max(0, Math.trunc(outputTokens ?? 0)),
        ...(limitLeftPct !== undefined ? { limitLeftPct } : {}),
        ...(limits ? { limits } : {}),
      }),
    );
  }

  /**
   * What the usage panel needs after the window (re)loaded: the main process sends usage only when it changes, so a
   * renderer that was not listening at that moment would stay "unknown" for hours. One event per live worker, or a
   * sessionless one when none is alive; limits that already reset are left out.
   */
  usageEvents(): AgentEvent[] {
    const limits = liveLimits(this.accountLimits, Date.now());
    const limitLeftPct = lowestLeft(limits);
    const extra = { ...(limitLeftPct !== undefined ? { limitLeftPct } : {}), ...(limits ? { limits } : {}) };
    const out: AgentEvent[] = [];
    for (const [sessionId, tokens] of this.lastTokens) {
      if (!this.live.has(sessionId)) continue;
      out.push(this.build('usage.updated', { sessionId, ...tokens, ...extra }));
    }
    if (out.length === 0 && limits)
      out.push(this.build('usage.updated', { inputTokens: 0, outputTokens: 0, ...extra }));
    return out;
  }

  private build<T extends AgentEvent['type']>(
    type: T,
    payload: Extract<AgentEvent, { type: T }>['payload'],
  ): AgentEvent {
    this.seq += 1;
    return { v: 1, seq: this.seq, ts: new Date().toISOString(), type, payload } as AgentEvent;
  }
}

function toSession(s: StoredSession, status: AgentStatus): AgentSession {
  return {
    id: s.id,
    name: s.name,
    role: s.role,
    projectPath: s.projectPath,
    spriteKey: s.spriteKey,
    ...(s.provider ? { provider: s.provider } : {}),
    status,
    isCoordinator: s.isCoordinator,
    startedAt: s.startedAt,
  };
}
