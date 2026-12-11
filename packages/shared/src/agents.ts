// Agent sessions: real `claude` CLI sessions shown as characters in one shared office.
// Contract between main (Runtime) and renderer (UI/UX). Source of truth: docs/roadmap/00-yagona-reja.md §6.
// Only the Runtime agent edits this file; UI requests go to docs/contract-requests/ui-<topic>.md.
import { z } from 'zod';
import { locale, timestamp } from './models.js';
import { VOICE_MAX_BYTES, voicePcm, voiceStatus } from './voice.js';

/** Claude session UUID (`claude --session-id <uuid>`). Not a v7 id. */
export const sessionId = z.uuid();
const evId = z.string().min(1).max(100);

export const agentStatus = z.enum([
  'starting',
  'thinking',
  'typing',
  'reading',
  'running',
  'waiting_permission',
  'waiting_input',
  'idle',
  'exited',
  'error',
]);
export type AgentStatus = z.infer<typeof agentStatus>;

export const agentActivity = z.object({
  tool: z.string(),
  /** File path, command or pattern, shortened for display. */
  target: z.string().max(300).optional(),
});

/**
 * `activity.tool` while the worker has not started because Claude asks something in its terminal first (folder trust,
 * first-run theme, login). Status is `waiting_input` then; SessionStart clears both.
 */
export const STARTUP_PROMPT_TOOL = 'teamhouse:startup';

/** Which terminal AI tool a worker runs. A worker without one is a Claude worker (sessions saved before this existed). */
export const agentProviders = ['claude', 'codex', 'gemini', 'agy'] as const;
export const agentProvider = z.enum(agentProviders);
export type AgentProvider = z.infer<typeof agentProvider>;

export const agentSession = z.object({
  id: sessionId,
  name: z.string().min(1),
  role: z.string(),
  projectPath: z.string().min(1),
  spriteKey: z.string().min(1),
  provider: agentProvider.optional(),
  status: agentStatus,
  activity: agentActivity.optional(),
  /** 0..100, from the transcript when available. */
  contextLeftPct: z.number().min(0).max(100).optional(),
  /** Sub-agents point at the session that started them. */
  parentId: sessionId.optional(),
  isCoordinator: z.boolean(),
  worktreePath: z.string().optional(),
  startedAt: timestamp,
});
export type AgentSession = z.infer<typeof agentSession>;

/**
 * A `claude` session started outside TeamHouse (in a terminal), seen through its transcript file in
 * `~/.claude/projects`. Metadata only: no conversation text, no file content, no title (Claude derives titles from the
 * conversation). Strict, so a field added by mistake fails the contract tests. TeamHouse does not control it.
 */
export const guestSession = z.strictObject({
  id: sessionId,
  /** The project folder's own name (last part of `projectPath`). */
  name: z.string().min(1).max(200),
  /** The session's working folder (`cwd`), or Claude's encoded folder name when the transcript does not say. */
  projectPath: z.string().min(1).max(4096),
  /** When the transcript file was last written. */
  lastActiveAt: timestamp,
});
export type GuestSession = z.infer<typeof guestSession>;

/** Longest sub-agent description sent to the UI (cut with `…`, which counts). */
export const SUBAGENT_DESCRIPTION_MAX = 80;
/**
 * A sub-agent a worker started with its Agent (formerly Task) tool. Shown in the office next to its worker, never a
 * worker itself: not in `list()`, not a chat recipient, no terminal. Lives from PreToolUse/SubagentStart until
 * SubagentStop (see docs/architecture/hooks.md). Strict, so a field added by mistake fails the contract tests.
 */
export const subAgent = z.strictObject({
  /** The Agent tool call's `tool_use_id`, or `agent:<agent_id>` when Claude reported a start without that call. */
  id: z.string().min(1).max(100),
  /** The worker that started it (same meaning as `AgentSession.parentId`). */
  parentId: sessionId,
  /** `tool_input.description` of the Agent call (or the agent type), at most 80 characters. */
  description: z.string().max(SUBAGENT_DESCRIPTION_MAX),
  /** `starting` = the tool call was seen, `running` = Claude reported SubagentStart. */
  status: z.enum(['starting', 'running']),
});
export type SubAgent = z.infer<typeof subAgent>;

/** Hook event -> status (table in 00-yagona-reja.md §6). `null` = no change. */
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'LS']);
export function statusForHook(
  event: string,
  payload: { tool_name?: string; notification_type?: string } = {},
): AgentStatus | null {
  switch (event) {
    case 'SessionStart':
      return 'starting';
    case 'UserPromptSubmit':
    case 'PostToolUse':
      return 'thinking';
    case 'PreToolUse': {
      const tool = payload.tool_name ?? '';
      if (EDIT_TOOLS.has(tool)) return 'typing';
      if (READ_TOOLS.has(tool)) return 'reading';
      if (tool === 'Bash') return 'running';
      return 'thinking';
    }
    case 'PermissionRequest':
      return 'waiting_permission';
    case 'Notification':
      return payload.notification_type === 'idle_prompt' ? 'waiting_input' : null;
    case 'Stop':
      return 'idle';
    case 'SessionEnd':
      return 'exited';
    default:
      return null; // SubagentStart/SubagentStop say nothing about the worker itself (SubagentStop is not idle: spike finding)
  }
}

// ---- main -> renderer events ----
const base = { v: z.literal(1), seq: z.number().int().positive(), ts: timestamp };
const ev = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ ...base, type: z.literal(type), payload });

export const permissionAsk = z.object({
  requestId: evId,
  sessionId,
  tool: z.string(),
  /** What the tool wants to do, shortened. Never contains secrets from the environment. */
  summary: z.string().max(500),
  /** True when the answer can be sent through the hook; otherwise the user is pointed at the terminal. */
  answerable: z.boolean(),
  requestedAt: timestamp,
});
export const chatMessage = z.object({
  id: evId,
  /** 'system' = a short line from TeamHouse itself (a worker ended, a task failed). Not written by any agent and never nudges one. */
  from: z.union([z.literal('user'), z.literal('system'), sessionId]),
  to: z.union([z.literal('all'), sessionId]),
  text: z.string().max(20_000),
  at: timestamp,
  /** 'command' = the user asked the coordinator to make a plan (absent = plain chat). */
  kind: z.enum(['chat', 'command']).optional(),
  /** Translation key for system messages (renderer translates using `params`; falls back to `text` when absent). */
  key: z.string().max(120).optional(),
  /** Interpolation parameters for `key`. */
  params: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
});
export const agentTask = z.object({
  id: evId,
  title: z.string().min(1),
  status: z.enum(['proposed', 'claimed', 'running', 'review', 'done', 'failed', 'blocked', 'cancelled']),
  assigneeId: sessionId.optional(),
});
/** One task of the team plan. `dependsOn` holds task keys. */
export const planTask = z.object({
  id: evId,
  key: z.string().min(1).max(40),
  title: z.string().min(1),
  brief: z.string(),
  acceptance: z.string(),
  dependsOn: z.array(z.string()),
  assigneeId: sessionId.optional(),
  status: agentTask.shape.status,
  result: z.string().max(5000).optional(),
});
export const planStatus = z.enum(['draft', 'proposed', 'approved', 'done', 'stopped', 'cancelled']);
/** The plan card: `proposed` waits for `plan.approve`; tasks run only once it is `approved`. */
export const planInfo = z.object({ id: evId, status: planStatus, tasks: z.array(planTask), at: timestamp });
/** Something the team did on its own that the user should see (limits, loop stop, user stop). Text is short plain English; UI translates by `kind`. */
export const teamNotice = z.object({
  kind: z.enum(['message_limit', 'question_depth', 'loop', 'stopped', 'parallel_wait', 'plan_problem']),
  text: z.string().max(300),
  at: timestamp,
});
export type AgentTask = z.infer<typeof agentTask>;
export type PlanInfo = z.infer<typeof planInfo>;
export type TeamNotice = z.infer<typeof teamNotice>;
export const fileChanged = z.object({
  sessionId,
  path: z.string(),
  kind: z.enum(['create', 'edit', 'delete']),
  at: timestamp,
});
export const conflict = z.object({ path: z.string(), sessionIds: z.array(sessionId).min(2), at: timestamp });
/** One subscription limit window: percent left and when it resets (from Claude's `resets_at`, Unix seconds). */
export const limitWindow = z.object({
  leftPct: z.number().min(0).max(100),
  resetsAt: timestamp.optional(),
});
export type LimitWindow = z.infer<typeof limitWindow>;

export const usage = z.object({
  sessionId: sessionId.optional(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  /** Subscription limit left, when known. Never invented. The lower of the two windows below. */
  limitLeftPct: z.number().min(0).max(100).optional(),
  /** Each window as Claude reports it (status line `rate_limits`). A window Claude does not report is absent. */
  limits: z.object({ fiveHour: limitWindow.optional(), weekly: limitWindow.optional() }).optional(),
});
/**
 * One file a worker changed with an editing tool (Edit, Write, MultiEdit, NotebookEdit) or with a Bash command. Bash changes are
 * seen only in a git repository (a `git status` diff around the command).
 */
export const changeInfo = z.object({
  sessionId,
  /** Absolute path inside the worker's project folder. */
  path: z.string(),
  kind: z.enum(['create', 'edit', 'delete']),
  /** Unified diff against the file as it was before the worker first touched it. Empty when the copy is missing or the file is binary or too big. */
  diff: z.string(),
  /** False when revert is not possible (see `note`). */
  revertible: z.boolean(),
  /** The file changed after the worker's last edit (you or another worker): revert needs `force`. */
  conflict: z.boolean(),
  /** Seen through a Bash command rather than an editing tool. */
  via: z.literal('bash').optional(),
  /**
   * Why it cannot be reverted (`not_git`, `too_big`, `dirty_before`: the file already had uncommitted changes before the Bash
   * command, `gone`: the earlier version is no longer in git) or why revert needs `force` (`uncertain`: another worker was busy
   * in the same folder at the same time, or the Bash command never reported finishing). The UI translates it; `note` is the English text.
   */
  reason: z.enum(['not_git', 'too_big', 'dirty_before', 'uncertain', 'gone']).optional(),
  note: z.string().max(300).optional(),
});
/** A worker that is not running any more (see `history.list`). `endedAt` = last activity, when known. */
export const historyEntry = z.object({
  id: sessionId,
  name: z.string(),
  role: z.string(),
  projectPath: z.string(),
  spriteKey: z.string(),
  isCoordinator: z.boolean(),
  startedAt: z.string(),
  endedAt: z.string().optional(),
});
export type HistoryEntry = z.infer<typeof historyEntry>;
export const doctorCheck = z.object({
  id: z.enum(['claude_installed', 'claude_logged_in', 'pnpm_installed', 'hooks_work', 'node_pty', 'global_hooks']),
  ok: z.boolean(),
  detail: z.string(),
});

export const agentEvent = z.discriminatedUnion('type', [
  ev('agents.snapshot', z.object({ agents: z.array(agentSession) })),
  ev('agent.added', agentSession),
  ev('agent.updated', z.object({ id: sessionId, patch: agentSession.omit({ id: true }).partial() })),
  ev(
    'agent.removed',
    z.object({ id: sessionId, reason: z.enum(['terminal_closed', 'killed', 'session_end', 'error']) }),
  ),
  ev('terminal.data', z.object({ id: sessionId, data: z.string() })),
  ev('permission.requested', permissionAsk),
  ev(
    'permission.resolved',
    z.object({ requestId: evId, allowed: z.boolean(), by: z.enum(['user', 'terminal', 'timeout']) }),
  ),
  ev('chat.message', chatMessage),
  ev('task.updated', agentTask),
  ev('plan.updated', planInfo),
  ev('team.notice', teamNotice),
  ev('file.changed', fileChanged),
  ev('conflict.detected', conflict),
  ev('usage.updated', usage),
  ev('doctor.result', z.object({ checks: z.array(doctorCheck) })),
  /** Every terminal session active lately, full list each time (empty = none). Shown in the office only, never sent to any agent. */
  ev('guests.updated', z.object({ guests: z.array(guestSession) })),
  /** Every sub-agent of one worker, full list each time (empty = none left). Sent again with `[]` when the worker stops. */
  ev('subagents.updated', z.object({ parentId: sessionId, subagents: z.array(subAgent) })),
]);
export type AgentEvent = z.infer<typeof agentEvent>;

/**
 * The `--permission-mode` every worker `claude` starts with. Only modes in which Claude still asks before risky actions:
 * `bypassPermissions`, `auto` and `dontAsk` are not allowed (the permissions center would stay empty).
 * `default` is not listed in `claude --help` of 2.1.x (it shows `manual`) but is still accepted.
 */
export const workerPermissionMode = z.enum(['default', 'acceptEdits', 'plan']);
export type WorkerPermissionMode = z.infer<typeof workerPermissionMode>;

/**
 * Why a command failed, for the UI to say it in the user's language. Optional: without it the UI falls back to `code`.
 * `detail` carries the one value the text needs (a full folder path, a number).
 */
export const agentErrorReason = z.enum([
  'folder_not_found',
  'claude_not_started',
  'too_many_workers',
  'already_running',
  'no_transcript',
  'agent_gone',
  'permission_closed',
  'no_coordinator',
  'coordinator_stopped',
  'plan_active',
  'unsafe_permissions',
  'voice_engine_missing',
  'voice_model_missing',
  'voice_busy',
  'voice_failed',
  'voice_download_failed',
  'voice_model_corrupt',
  'voice_no_space',
  'voice_too_short',
  'voice_too_long',
]);
export type AgentErrorReason = z.infer<typeof agentErrorReason>;

// ---- renderer -> main commands ----
const none = z.strictObject({});
export const agentCommands = {
  'agent.spawn': {
    input: z.strictObject({
      projectPath: z.string().min(1),
      role: z.string().optional(),
      name: z.string().min(1).optional(),
      spriteKey: z.string().optional(),
      provider: agentProvider.optional(),
    }),
    output: agentSession,
  },
  'agent.kill': { input: z.strictObject({ id: sessionId }), output: none },
  /** Saved + live workers, same list as `agents.snapshot` (pull variant, no race with the push). */
  'agents.list': { input: none, output: z.array(agentSession) },
  /** Continues a saved session with `claude --resume`. Same id, comes back as `agent.added`. */
  'agent.resume': { input: z.strictObject({ sessionId }), output: agentSession },
  /**
   * Workers that are not running (earlier app runs, or ended in this one), newest first. The app always starts with an
   * empty office: the workers of the last run are here, resumable with `agent.resume`.
   */
  'history.list': { input: none, output: z.array(historyEntry) },
  /** Hides a worker from the history. Its saved data (chat, changes) stays; it cannot be resumed from the app any more. */
  'history.remove': { input: z.strictObject({ sessionId }), output: none },
  'terminal.input': { input: z.strictObject({ id: sessionId, data: z.string().max(100_000) }), output: none },
  /**
   * Output so far (last ~200 KB) for a terminal opened after the agent started.
   * `seq` (always set by main; optional so demo bridges stay valid) = last event seq already contained in `data`: drop queued `terminal.data` events with `seq <= replay.seq`.
   */
  'terminal.replay': {
    input: z.strictObject({ id: sessionId }),
    output: z.object({ data: z.string(), seq: z.number().int().nonnegative().optional() }),
  },
  'terminal.resize': {
    input: z.strictObject({
      id: sessionId,
      cols: z.number().int().min(10).max(500),
      rows: z.number().int().min(2).max(200),
    }),
    output: none,
  },
  /** Saves the user's message and emits `chat.message` (with seq). `mode: 'command'` goes to the coordinator (`to` must be it or omitted) and starts a plan; refused when there is no coordinator or a plan is active. */
  'chat.send': {
    input: z.strictObject({
      text: z.string().min(1).max(20_000),
      mode: z.enum(['chat', 'command']),
      to: z.union([z.literal('all'), sessionId]).optional(),
    }),
    output: chatMessage,
  },
  /** Saved chat history (oldest first), for a chat panel opened after the messages were written. */
  'chat.history': {
    input: z.strictObject({ limit: z.number().int().min(1).max(500).optional() }),
    output: z.array(chatMessage),
  },
  /** The user approves a `proposed` plan; only then can workers claim tasks. */
  'plan.approve': { input: z.strictObject({ planId: evId }), output: none },
  /** The Stop button: freezes the team (no posts, no claims), cancels open tasks and interrupts busy workers. `kill: true` also ends their processes. New user message clears the freeze. */
  'team.stop': { input: z.strictObject({ kill: z.boolean().optional() }), output: none },
  /** The list of files workers changed. `git: false` = the project is not in a git repository: the list is shown but nothing can be reverted. */
  'change.list': {
    input: z.strictObject({ sessionId: sessionId.optional() }),
    output: z.object({ git: z.boolean(), warning: z.string().optional(), changes: z.array(changeInfo) }),
  },
  /** Only valid when the request had `answerable: true`. */
  'permission.answer': { input: z.strictObject({ requestId: evId, allow: z.boolean() }), output: none },
  /** Puts files back as they were before this worker touched them. `paths` omitted = all of this worker's files. Files changed since the worker's last edit are left alone and returned in `conflicts` unless `force`. Refused when the project is not a git repository. */
  'change.revert': {
    input: z.strictObject({ sessionId, paths: z.array(z.string()).optional(), force: z.boolean() }),
    output: z.object({ conflicts: z.array(z.string()) }),
  },
  'doctor.run': { input: none, output: z.object({ checks: z.array(doctorCheck) }) },
  'projects.list': {
    input: none,
    output: z.array(z.object({ path: z.string(), name: z.string(), lastUsedAt: timestamp.optional() })),
  },
  'projects.add': { input: z.strictObject({ path: z.string().min(1) }), output: none },
  /** System folder dialog. Returns the realpath of the chosen folder, or null when cancelled. Does not add it. */
  'projects.pick': { input: none, output: z.string().nullable() },
  'settings.get': {
    input: none,
    output: z.object({
      locale,
      skipPermissions: z.boolean(),
      permissionMode: workerPermissionMode,
      notifications: z.boolean().optional(),
      sounds: z.boolean().optional(),
      /** Language of the push-to-talk button. Absent: follows `locale`. */
      voiceLang: locale.optional(),
      /** Send the dictated text at once (chat mode only). Off by default. */
      voiceAutoSend: z.boolean().optional(),
    }),
  },
  /** `permissionMode` applies to workers started or resumed after the change. */
  'settings.set': {
    input: z.strictObject({
      locale: locale.optional(),
      skipPermissions: z.boolean().optional(),
      permissionMode: workerPermissionMode.optional(),
      notifications: z.boolean().optional(),
      sounds: z.boolean().optional(),
      voiceLang: locale.optional(),
      voiceAutoSend: z.boolean().optional(),
    }),
    output: none,
  },
  // ---- voice input (push-to-talk). The speech process and the model files live in main. ----
  /** Is the speech engine present, which language models are installed, how far a running download is. */
  'voice.status': { input: none, output: voiceStatus },
  /** Starts the model download (the user already agreed in the dialog). One at a time; progress is read with `voice.status`. */
  'voice.download': { input: z.strictObject({ lang: locale }), output: none },
  'voice.cancelDownload': { input: none, output: none },
  /** Deletes an installed model folder. */
  'voice.remove': { input: z.strictObject({ lang: locale }), output: none },
  /** Turns one recording (16 kHz mono 16-bit PCM, at most 60 s) into text. The audio is not stored and not sent anywhere. */
  'voice.transcribe': {
    input: z.strictObject({
      lang: locale,
      pcm: voicePcm.refine((b) => b.byteLength <= VOICE_MAX_BYTES, 'recording too long'),
    }),
    output: z.object({ text: z.string() }),
  },
  /** Shows the error log (<userData>/logs/agentlounge.log) in the system file manager. */
  /** Shows the error log (<userData>/logs/teamhouse.log) in the system file manager. */
  'logs.open': { input: none, output: none },
} as const satisfies Record<string, { input: z.ZodType; output: z.ZodType }>;
export type AgentCommand = keyof typeof agentCommands;
export type AgentCommandInput<C extends AgentCommand> = z.infer<(typeof agentCommands)[C]['input']>;
export type AgentCommandOutput<C extends AgentCommand> = z.infer<(typeof agentCommands)[C]['output']>;

/** IPC channel on which main pushes AgentEvents to the renderer. */
export const AGENT_EVENT_CHANNEL = 'teamhouse:agent-event';

/** Shape of `window.teamhouse.agents`, exposed by the preload script. Every command returns a result, never throws. */
export interface AgentErrorInfo {
  code: string;
  message: string;
  reason?: AgentErrorReason;
  detail?: string;
}
export type AgentResult<T> = { ok: true; data: T } | { ok: false; error: AgentErrorInfo };
export interface AgentsBridge {
  invoke<C extends AgentCommand>(command: C, input: AgentCommandInput<C>): Promise<AgentResult<AgentCommandOutput<C>>>;
  /** Returns an unsubscribe function. */
  onEvent(listener: (event: AgentEvent) => void): () => void;
}
