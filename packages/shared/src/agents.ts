// Real Claude Code sessions as office characters. docs/roadmap/00-yagona-reja.md §6.
// Owned by the Runtime agent; the UI agent asks for changes via docs/contract-requests/.
import { z } from 'zod';
import { timestamp } from './models.js';

/** Session ids are `claude --session-id <uuid>`: any RFC 4122 uuid, not necessarily v7. */
export const sessionId = z.uuid();

export const agentStatus = z.enum([
  'starting', 'thinking', 'typing', 'reading', 'running',
  'waiting_permission', 'waiting_input', 'idle', 'exited', 'error',
]);
export type AgentStatus = z.infer<typeof agentStatus>;

export const agentActivity = z.object({ tool: z.string().min(1), target: z.string().optional() });

export const agentSession = z.object({
  id: sessionId,
  name: z.string().min(1),
  role: z.string(),
  projectPath: z.string().min(1),
  spriteKey: z.string().min(1),
  status: agentStatus,
  activity: agentActivity.optional(),
  contextLeftPct: z.number().min(0).max(100).optional(),
  parentId: sessionId.optional(),
  isCoordinator: z.boolean(),
  worktreePath: z.string().optional(),
  startedAt: timestamp,
});
export type AgentSession = z.infer<typeof agentSession>;

/** Hook events Claude Code sends us through `--settings`. */
export const hookEventName = z.enum([
  'SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PermissionRequest',
  'Notification', 'Stop', 'SubagentStop', 'SessionEnd',
]);
export type HookEventName = z.infer<typeof hookEventName>;

const FILE_WRITERS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const FILE_READERS = new Set(['Read', 'Grep', 'Glob']);

export interface HookStatusInput {
  hook_event_name: HookEventName;
  tool_name?: string | undefined;
  notification_type?: string | undefined;
}

/**
 * The status table of the plan. Returns `undefined` when the event must not change the status
 * (e.g. `SubagentStop`: it is not an idle marker, only `Stop` is; unknown notifications).
 */
export function statusForHook(e: HookStatusInput): AgentStatus | undefined {
  switch (e.hook_event_name) {
    case 'SessionStart': return 'starting';
    case 'UserPromptSubmit':
    case 'PostToolUse': return 'thinking';
    case 'PreToolUse':
      if (e.tool_name && FILE_WRITERS.has(e.tool_name)) return 'typing';
      if (e.tool_name && FILE_READERS.has(e.tool_name)) return 'reading';
      if (e.tool_name === 'Bash') return 'running';
      return 'thinking';
    case 'PermissionRequest': return 'waiting_permission';
    case 'Notification': return e.notification_type === 'idle_prompt' ? 'waiting_input' : undefined;
    case 'Stop': return 'idle';
    case 'SessionEnd': return 'exited';
    case 'SubagentStop': return undefined;
  }
}

/** Main -> renderer events. Every one carries a monotonically increasing `seq`. */
const ev = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ v: z.literal(1), type: z.literal(type), seq: z.number().int().nonnegative(), ts: timestamp, payload });

export const permissionAsk = z.object({
  requestId: z.string().min(1),
  sessionId,
  tool: z.string(),
  input: z.unknown().optional(),
  /** Whether we can answer through a hook. Untested yet: false means "send the user to the terminal". */
  answerable: z.boolean(),
});

export const agentEvent = z.discriminatedUnion('type', [
  ev('agents.snapshot', z.object({ agents: z.array(agentSession) })),
  ev('agent.added', agentSession),
  ev('agent.updated', agentSession),
  ev('agent.removed', z.object({ id: sessionId, reason: z.enum(['exited', 'killed', 'error']) })),
  /** Raw pty bytes (utf-8 text) for the xterm of one agent. */
  ev('terminal.data', z.object({ id: sessionId, data: z.string() })),
  ev('permission.requested', permissionAsk),
  ev('permission.resolved', z.object({ requestId: z.string().min(1), allowed: z.boolean().optional() })),
]);
export type AgentEvent = z.infer<typeof agentEvent>;

/** Renderer -> main commands. */
export const agentCommands = {
  'agent.spawn': {
    input: z.strictObject({
      projectPath: z.string().min(1),
      role: z.string().optional(),
      name: z.string().min(1).optional(),
      spriteKey: z.string().min(1).optional(),
      cols: z.number().int().positive().optional(),
      rows: z.number().int().positive().optional(),
    }),
    output: agentSession,
  },
  'agent.kill': { input: z.strictObject({ id: sessionId }), output: z.strictObject({}) },
  'agent.list': { input: z.strictObject({}), output: z.array(agentSession) },
  'terminal.input': { input: z.strictObject({ id: sessionId, data: z.string() }), output: z.strictObject({}) },
  'terminal.resize': {
    input: z.strictObject({ id: sessionId, cols: z.number().int().positive().max(1000), rows: z.number().int().positive().max(1000) }),
    output: z.strictObject({}),
  },
} as const satisfies Record<string, { input: z.ZodType; output: z.ZodType }>;

export type AgentCommand = keyof typeof agentCommands;
export type AgentCommandInput<C extends AgentCommand> = z.infer<(typeof agentCommands)[C]['input']>;
export type AgentCommandOutput<C extends AgentCommand> = z.infer<(typeof agentCommands)[C]['output']>;
