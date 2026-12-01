import type { Config } from '../config.js';
import type { Bot, Message, MessageKind, Room, Run } from '../domain.js';
import type { Translate } from '../i18n.js';
import type { CallMeta, MeteredLlm } from '../llm/metered.js';
import type { Logger, SandboxRunner, Store } from '../ports.js';
import type { StatusTracker } from './status.js';

export type StopCode = 'cancelled' | 'shutdown' | 'time_limit' | 'message_limit' | 'room_paused' | 'stopped_elsewhere';

/** The abort reason of a run. */
export class StopRun extends Error {
  constructor(readonly code: StopCode) {
    super(code);
    this.name = 'StopRun';
  }
}

export interface BotPost {
  botId: string;
  kind: MessageKind;
  text: string;
  /** Idempotency key: a resumed run does not say the same thing twice. */
  key: string;
  taskId?: string;
  replyToId?: string;
  mentions?: string[];
  /** The closing summary may use the last message slot. */
  final?: boolean;
}

export interface RunContext {
  store: Store;
  config: Config;
  logger: Logger;
  sandbox: SandboxRunner | undefined;
  llm: MeteredLlm;
  status: StatusTracker;
  run: Run;
  room: Room;
  /** Enabled bots only. */
  bots: Bot[];
  coordinator: Bot;
  command: Message;
  t: Translate;
  redact: (text: string) => string;
  controller: AbortController;
  signal: AbortSignal;
  meta: (botId: string) => CallMeta;
  model: (bot: Bot) => string;
  postBot: (post: BotPost) => Promise<Message>;
  postSystem: (text: string, key: string, taskId?: string) => Promise<Message>;
  /** Room for `count` more bot messages without touching the slot kept for the summary. */
  canPost: (count: number) => boolean;
  /** Who is currently waiting on whom, for question cycles. */
  waiting: Map<string, string[]>;
}

export function createPosting(options: {
  store: Store;
  run: Run;
  maxBotMessages: number;
  alreadySent: number;
  controller: AbortController;
  redact: (text: string) => string;
}): Pick<RunContext, 'postBot' | 'postSystem' | 'canPost'> {
  const { store, run, maxBotMessages, controller, redact } = options;
  let sent = options.alreadySent;
  const base = { roomId: run.roomId, runId: run.id };

  return {
    canPost: (count) => sent + count <= maxBotMessages - 1,
    async postBot(post) {
      const existing = await store.findMessageByClientId(run.roomId, post.key);
      if (existing) return existing;
      controller.signal.throwIfAborted();
      if (sent >= (post.final ? maxBotMessages : maxBotMessages - 1)) {
        const stop = new StopRun('message_limit');
        controller.abort(stop);
        throw stop;
      }
      sent++; // before the await, so parallel tasks cannot overshoot
      return store.createMessage({
        ...base,
        authorType: 'bot',
        authorId: post.botId,
        kind: post.kind,
        text: redact(post.text),
        clientMsgId: post.key,
        ...(post.taskId ? { taskId: post.taskId } : {}),
        ...(post.replyToId ? { replyToId: post.replyToId } : {}),
        ...(post.mentions ? { mentions: post.mentions } : {}),
      });
    },
    postSystem(text, key, taskId) {
      return store.createMessage({
        ...base,
        authorType: 'system',
        kind: 'system',
        text: redact(text),
        clientMsgId: key,
        ...(taskId ? { taskId } : {}),
      });
    },
  };
}
