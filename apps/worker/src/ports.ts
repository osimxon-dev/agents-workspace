// Worker-local stand-ins for what `packages/shared` and `packages/db` will provide.
// See docs/contract-requests/05-worker-ports.md.
import type { z } from 'zod';
import type { Artifact, Bot, BotStatus, Locale, Message, Room, Run, RunStatus, Task, TaskStatus } from './domain.js';

export type BudgetScope = { runId: string } | { userId: string; roomId: string };

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  webSearches: number;
}

export interface UsageRecord extends Usage {
  userId: string;
  roomId: string;
  runId?: string;
  botId: string;
  model: string;
  costMicros: number;
}

export type NewMessage = Omit<Message, 'id' | 'createdAt' | 'mentions' | 'speak'> & {
  mentions?: string[];
  speak?: boolean;
};

export type NewTask = Pick<Task, 'id' | 'runId' | 'title' | 'brief' | 'acceptance' | 'dependsOn'>;

export interface NewArtifact {
  roomId: string;
  runId: string;
  taskId: string;
  name: string;
  mime: string;
  content: string;
  createdByBotId: string;
}

export type RoomEventInput = {
  type: 'bot.status';
  payload: { botId: string; status: BotStatus; taskId?: string; targetBotId?: string };
};

/**
 * State changes append their own RoomEvent in the same transaction (CONTRACT §6);
 * the worker calls appendEvent only for events with no row behind them.
 */
export interface Store {
  getRoom(roomId: string): Promise<Room | undefined>;
  listBots(roomId: string): Promise<Bot[]>;
  getUserLocale(userId: string): Promise<Locale>;

  getMessage(id: string): Promise<Message | undefined>;
  listRecentMessages(roomId: string, limit: number): Promise<Message[]>;
  listRunMessages(runId: string): Promise<Message[]>;
  findMessageByClientId(roomId: string, clientMsgId: string): Promise<Message | undefined>;
  /** Idempotent on (roomId, authorId, clientMsgId): a repeat returns the existing row. */
  createMessage(input: NewMessage): Promise<Message>;

  getRun(runId: string): Promise<Run | undefined>;
  /** Compare-and-set. Returns false when the run is not in one of `from`. */
  transitionRun(runId: string, from: RunStatus[], to: RunStatus, patch?: { stopReason?: string }): Promise<boolean>;
  addActiveTime(runId: string, ms: number): Promise<number>;

  listTasks(runId: string): Promise<Task[]>;
  /** All or nothing. Tasks start as `proposed`, attempt 1. */
  createTasks(tasks: NewTask[]): Promise<void>;
  updateTask(
    taskId: string,
    patch: Partial<Pick<Task, 'title' | 'brief' | 'acceptance' | 'dependsOn' | 'reviewerBotId'>>,
  ): Promise<void>;
  /** Atomic `proposed -> claimed`. False means another bot already has it. */
  claimTask(taskId: string, botId: string): Promise<boolean>;
  /** `claimed -> proposed -> claimed` in one transaction. */
  reassignTask(taskId: string, botId: string): Promise<boolean>;
  transitionTask(taskId: string, from: TaskStatus[], to: TaskStatus, patch?: { attempt?: number }): Promise<boolean>;

  /** Atomic. Returns a reservation id, or null when the budget cannot cover `tokens`. */
  reserveBudget(scope: BudgetScope, tokens: number): Promise<string | null>;
  settleBudget(reservationId: string, usage: UsageRecord | null): Promise<void>;

  writeArtifact(input: NewArtifact): Promise<Artifact>;
  readArtifact(runId: string, name: string): Promise<(Artifact & { content: string }) | undefined>;
  listArtifacts(runId: string): Promise<(Artifact & { content: string })[]>;

  appendEvent(roomId: string, event: RoomEventInput): Promise<void>;
  publishEphemeral(roomId: string, type: string, payload: unknown): Promise<void>;
}

export interface ToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

export type LlmMessage =
  | { role: 'user'; text: string }
  /** `raw` is the provider's own content, replayed unchanged (thinking blocks included). */
  | { role: 'assistant'; raw: unknown }
  | { role: 'tool'; results: { id: string; content: string; isError?: boolean }[] };

export interface LlmRequest {
  model: string;
  /** Stable block first so the prompt cache can reuse it. */
  system: string[];
  messages: LlmMessage[];
  maxTokens: number;
  effort: 'low' | 'medium' | 'high';
  tools?: ToolDef[];
  webSearch?: boolean;
  /** Ask for JSON matching this schema. The caller still validates. */
  schema?: z.ZodType;
}

export interface LlmResponse {
  text: string;
  toolCalls: ToolCall[];
  stopReason: 'end' | 'tool_use' | 'max_tokens' | 'pause' | 'refusal';
  model: string;
  usage: Usage;
  raw: unknown;
}

export interface LlmProvider {
  complete(request: LlmRequest, signal: AbortSignal): Promise<LlmResponse>;
}

export type LlmErrorKind = 'rate_limit' | 'server' | 'network' | 'auth' | 'bad_request' | 'refusal' | 'invalid_output';

export class LlmError extends Error {
  constructor(
    readonly kind: LlmErrorKind,
    message: string,
    readonly options: { retryable?: boolean; retryAfterMs?: number; usage?: Usage; model?: string } = {},
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

/** Resolves a user's own key (or the demo key). `secrets` are scrubbed from all bot output. */
export type LlmResolver = (userId: string) => Promise<{ provider: LlmProvider; secrets: string[] }>;

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}

export interface SandboxRunner {
  run(input: { language: 'python' | 'javascript'; code: string }, signal: AbortSignal): Promise<SandboxResult>;
}

export interface Logger {
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}
