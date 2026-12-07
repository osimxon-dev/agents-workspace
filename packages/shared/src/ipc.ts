// Renderer <-> main protocol, docs/CONTRACT.md §2. Every message is validated with these.
import { z } from 'zod';
import {
  bot,
  botStatus,
  fileChange,
  id,
  locale,
  message,
  permissionRequest,
  providerKind,
  room,
  run,
  task,
  timestamp,
} from './models.js';

export const errorCode = z.enum([
  'validation',
  'not_found',
  'conflict',
  'budget_exceeded',
  'provider_error',
  'permission_denied',
  'outside_project',
  'internal',
]);
export const ipcError = z.object({ code: errorCode, message: z.string() });
export const ipcResult = <T extends z.ZodType>(data: T) =>
  z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), data }),
    z.object({ ok: z.literal(false), error: ipcError }),
  ]);

const none = z.strictObject({});
const byRoom = z.strictObject({ roomId: id });
const byRun = z.strictObject({ runId: id });

const editedTask = z.strictObject({
  id,
  title: z.string().min(1),
  assigneeBotId: id,
  dependsOn: z.array(id),
});

/** Keys never travel back to the renderer: only whether one is set and its last 4 characters. */
export const providerSettings = z.object({
  anthropic: z.object({ configured: z.boolean(), last4: z.string().length(4).optional() }),
  ollama: z.object({ reachable: z.boolean(), models: z.array(z.string()) }),
  /** False when the system has no safe key store; the user is told before saving a key. */
  secureStorage: z.boolean(),
});

/** Request/response channels. The renderer names a project by id, never by path. */
export const channels = {
  'settings.get': { input: none, output: z.object({ locale }) },
  'settings.set': { input: z.strictObject({ locale }), output: none },
  /** Main opens the system folder dialog; `null` means the user cancelled. */
  'project.pick': { input: none, output: room.nullable() },
  'project.list': { input: none, output: z.array(room) },
  'project.update': {
    input: z.strictObject({
      roomId: id,
      name: z.string().min(1).optional(),
      provider: providerKind.optional(),
      approvalMode: z.enum(['manual', 'auto']).optional(),
    }),
    output: room,
  },
  /** Forgets the project. Never deletes the folder. */
  'project.remove': { input: byRoom, output: none },
  'bot.list': { input: byRoom, output: z.array(bot) },
  'bot.save': { input: bot.omit({ status: true }).partial({ id: true }), output: bot },
  'bot.remove': { input: z.strictObject({ botId: id }), output: none },
  'message.send': {
    input: z.strictObject({
      roomId: id,
      clientMsgId: z.string().min(1),
      mode: z.enum(['chat', 'command']),
      text: z.string().min(1).max(20_000),
      mentions: z.array(id),
    }),
    output: message,
  },
  'message.list': {
    input: z.strictObject({ roomId: id, before: id.optional(), limit: z.number().int().positive().max(200) }),
    output: z.array(message),
  },
  'event.list': {
    input: z.strictObject({ roomId: id, after: z.number().int().nonnegative() }),
    output: z.lazy(() => z.array(roomEvent)),
  },
  'run.list': { input: byRoom, output: z.array(run) },
  'run.get': { input: byRun, output: z.object({ run, tasks: z.array(task) }) },
  'run.approve': { input: z.strictObject({ runId: id, tasks: z.array(editedTask).optional() }), output: none },
  'run.cancel': { input: byRun, output: none },
  'run.budget': { input: z.strictObject({ runId: id, addTokens: z.number().int().positive() }), output: none },
  'change.list': { input: byRun, output: z.array(fileChange) },
  'change.diff': { input: byRun, output: z.object({ diff: z.string() }) },
  /** Undoes a whole run. Without `force`, files edited by the user afterwards are returned instead. */
  'change.undo': {
    input: z.strictObject({ runId: id, force: z.boolean() }),
    output: z.object({ conflicts: z.array(z.string()) }),
  },
  'permission.decide': { input: z.strictObject({ requestId: id, allow: z.boolean() }), output: none },
  'provider.get': { input: none, output: providerSettings },
  'provider.setKey': { input: z.strictObject({ key: z.string().min(8).max(500) }), output: providerSettings },
  'provider.removeKey': { input: none, output: providerSettings },
} as const satisfies Record<string, { input: z.ZodType; output: z.ZodType }>;

export type Channel = keyof typeof channels;
export type ChannelInput<C extends Channel> = z.infer<(typeof channels)[C]['input']>;
export type ChannelOutput<C extends Channel> = z.infer<(typeof channels)[C]['output']>;

const stored = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({
    v: z.literal(1),
    type: z.literal(type),
    roomId: id,
    seq: z.number().int().positive(),
    ts: timestamp,
    payload,
  });
const ephemeral = <T extends string, P extends z.ZodType>(type: T, payload: P) =>
  z.object({ v: z.literal(1), type: z.literal(type), roomId: id, ts: timestamp, payload });

/** Persisted events carry `seq`; on a gap the renderer calls `event.list`. */
export const roomEvent = z.discriminatedUnion('type', [
  stored('message.created', message),
  stored('run.updated', run),
  stored('task.created', task),
  stored('task.updated', task),
  stored('bot.updated', bot),
  stored('bot.status', z.object({ botId: id, status: botStatus, taskId: id.optional(), targetBotId: id.optional() })),
  stored('file.changed', fileChange),
  stored('file.reverted', z.object({ runId: id, changeIds: z.array(id) })),
  stored('permission.requested', permissionRequest),
  stored('permission.resolved', z.object({ requestId: id, allowed: z.boolean() })),
  stored('room.updated', room),
]);

export const ephemeralEvent = z.discriminatedUnion('type', [
  ephemeral('message.delta', z.object({ messageId: id, botId: id, text: z.string() })),
  ephemeral('error', ipcError),
]);

export type RoomEvent = z.infer<typeof roomEvent>;
export type EphemeralEvent = z.infer<typeof ephemeralEvent>;

/** IPC channel on which main pushes both kinds of event to the renderer. */
export const EVENT_CHANNEL = 'agentlounge:event';
