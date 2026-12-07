// Data model, docs/CONTRACT.md §8. A "project" is a folder and a room; code keeps `roomId`.
import { z } from 'zod';

export const id = z.uuidv7();
export const timestamp = z.iso.datetime();

export const locale = z.enum(['uz', 'en', 'ru']);
export const providerKind = z.enum(['ollama', 'anthropic']);
export const botStatus = z.enum(['idle', 'thinking', 'talking', 'working', 'reviewing', 'blocked']);
export const messageKind = z.enum([
  'chat',
  'command',
  'plan',
  'claim',
  'question',
  'result',
  'review',
  'voice_transcript',
  'system',
]);
export const runStatus = z.enum([
  'planning',
  'awaiting_approval',
  'running',
  'summarizing',
  'done',
  'paused',
  'failed',
  'cancelled',
]);
export const taskStatus = z.enum([
  'proposed',
  'claimed',
  'running',
  'review',
  'done',
  'failed',
  'blocked',
  'cancelled',
]);

export const room = z.object({
  id,
  ownerId: id,
  name: z.string().min(1),
  /** Absolute real path of the project folder. Only the main process may set it. */
  rootPath: z.string().min(1),
  provider: providerKind,
  approvalMode: z.enum(['manual', 'auto']),
  isPaused: z.boolean(),
  lastSeq: z.number().int().nonnegative(),
  createdAt: timestamp,
});

export const bot = z.object({
  id,
  roomId: id,
  name: z.string().min(1),
  role: z.string(),
  instructions: z.string(),
  model: z.string(),
  spriteKey: z.string(),
  voiceKey: z.string().optional(),
  tools: z.array(z.string()),
  isCoordinator: z.boolean(),
  isEnabled: z.boolean(),
  status: botStatus,
});

export const message = z.object({
  id,
  roomId: id,
  authorType: z.enum(['user', 'bot', 'system']),
  authorId: id.optional(),
  kind: messageKind,
  text: z.string(),
  replyToId: id.optional(),
  mentions: z.array(id),
  runId: id.optional(),
  taskId: id.optional(),
  speak: z.boolean(),
  clientMsgId: z.string().optional(),
  createdAt: timestamp,
});

export const run = z.object({
  id,
  roomId: id,
  commandMessageId: id,
  startedBy: id,
  status: runStatus,
  /** Which provider receives the project files during this run. Shown on the plan card. */
  provider: providerKind,
  budgetTokens: z.number().int().positive(),
  usedTokens: z.number().int().nonnegative(),
  /** USD micro-units. */
  costMicros: z.number().int().nonnegative(),
  /** Execution time so far, so the time limit survives a restart. */
  activeMs: z.number().int().nonnegative(),
  startedAt: timestamp,
  endedAt: timestamp.optional(),
  stopReason: z.string().optional(),
});

export const task = z.object({
  id,
  runId: id,
  title: z.string().min(1),
  brief: z.string(),
  acceptance: z.string(),
  dependsOn: z.array(id),
  assigneeBotId: id.optional(),
  reviewerBotId: id.optional(),
  status: taskStatus,
  attempt: z.number().int().min(1).max(3),
});

export const fileChange = z.object({
  id,
  roomId: id,
  runId: id,
  taskId: id,
  botId: id,
  /** Relative to the project root, `/` separated. */
  path: z.string().min(1),
  op: z.enum(['create', 'modify', 'delete']),
  /** SHA-256 of the content; absent where the file did not exist. */
  beforeHash: z.string().optional(),
  afterHash: z.string().optional(),
  revertedAt: timestamp.optional(),
  createdAt: timestamp,
});

const requestBase = { id, roomId: id, runId: id, taskId: id, botId: id, cwd: z.string().min(1), createdAt: timestamp };

/** What the user is asked to allow. The one-time token itself never leaves the main process. */
export const permissionRequest = z.discriminatedUnion('kind', [
  z.object({ ...requestBase, kind: z.literal('command'), command: z.string().min(1) }),
  z.object({ ...requestBase, kind: z.literal('delete'), path: z.string().min(1) }),
]);

export type Locale = z.infer<typeof locale>;
export type ProviderKind = z.infer<typeof providerKind>;
export type BotStatus = z.infer<typeof botStatus>;
export type MessageKind = z.infer<typeof messageKind>;
export type RunStatus = z.infer<typeof runStatus>;
export type TaskStatus = z.infer<typeof taskStatus>;
export type Room = z.infer<typeof room>;
export type Bot = z.infer<typeof bot>;
export type Message = z.infer<typeof message>;
export type Run = z.infer<typeof run>;
export type Task = z.infer<typeof task>;
export type FileChange = z.infer<typeof fileChange>;
export type PermissionRequest = z.infer<typeof permissionRequest>;
