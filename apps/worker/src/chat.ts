import type { Config } from './config.js';
import type { Bot, Message } from './domain.js';
import { translator } from './i18n.js';
import { BudgetExceeded, createMeteredLlm } from './llm/metered.js';
import type { StatusTracker } from './orchestrator/status.js';
import { LlmError, type LlmResolver, type Logger, type Store } from './ports.js';
import { systemPrompt, SYSTEM_TEXTS } from './prompts.js';
import { clip, createRedactor, data, toSpeech } from './safety.js';

const CHAT_TIMEOUT_MS = 60_000;
const MAX_REPLYING_BOTS = 4;

const named = (text: string, name: string): boolean =>
  new RegExp(`(^|[^\\p{L}\\p{N}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'iu').test(text);

/** CONTRACT §7.2: mentioned bots answer, else the coordinator; in voice only a bot called by name. */
export function chatTargets(message: Message, bots: Bot[], voice: boolean): Bot[] {
  if (message.authorType !== 'user') return []; // bots never wake each other
  const mentioned = bots.filter((b) => message.mentions.includes(b.id) || (voice && named(message.text, b.name)));
  if (mentioned.length > 0) return mentioned.slice(0, MAX_REPLYING_BOTS);
  return voice ? [] : bots.filter((b) => b.isCoordinator);
}

export function createChatReplier(deps: {
  store: Store;
  config: Config;
  resolveLlm: LlmResolver;
  logger: Logger;
  status: StatusTracker;
}) {
  const { store, config, logger } = deps;

  return async function reply(job: { roomId: string; messageId: string; voice?: boolean | undefined }): Promise<void> {
    const room = await store.getRoom(job.roomId);
    const message = await store.getMessage(job.messageId);
    if (!room || !message || message.roomId !== room.id || !message.authorId) return;
    const voice = job.voice ?? message.kind === 'voice_transcript';
    const bots = (await store.listBots(room.id)).filter((b) => b.isEnabled);
    const targets = chatTargets(message, bots, voice);
    if (targets.length === 0) return;

    const userId = message.authorId;
    const t = translator(await store.getUserLocale(userId));
    const system = (text: string, key: string) =>
      store.createMessage({
        roomId: room.id,
        authorType: 'system',
        kind: 'system',
        text,
        replyToId: message.id,
        clientMsgId: key,
      });
    if (room.isPaused) {
      await system(t('roomPaused'), `reply:${message.id}:paused`);
      return;
    }

    const { provider, secrets } = await deps.resolveLlm(userId);
    const redact = createRedactor(secrets, [...SYSTEM_TEXTS, ...bots.map((b) => b.instructions)]);
    const llm = createMeteredLlm({ store, provider, config, scope: { userId, roomId: room.id } });
    const history = (await store.listRecentMessages(room.id, 12))
      .map((m) => `${bots.find((b) => b.id === m.authorId)?.name ?? m.authorType}: ${clip(m.text, 500)}`)
      .join('\n');

    await Promise.all(
      targets.map(async (bot) => {
        const key = `reply:${message.id}:${bot.id}`;
        if (await store.findMessageByClientId(room.id, key)) return;
        const signal = AbortSignal.timeout(CHAT_TIMEOUT_MS);
        try {
          const response = await deps.status.during(room.id, bot.id, { status: 'thinking' }, () =>
            llm.complete(
              {
                model: bot.model || (bot.isCoordinator ? config.coordinatorModel : config.workerModel),
                system: systemPrompt(bot, 'chat', ...(voice ? (['speech'] as const) : [])),
                messages: [
                  {
                    role: 'user',
                    text: `Recent chat:\n${data('history', history)}\n\nReply to:\n${data('message', message.text)}`,
                  },
                ],
                maxTokens: 8000,
                effort: 'low',
              },
              signal,
              { userId, roomId: room.id, botId: bot.id },
            ),
          );
          const full = redact(response.text.trim());
          const text = voice ? toSpeech(full) : clip(full, 6000);
          if (!text) throw new LlmError('invalid_output', 'empty reply');
          await store.createMessage({
            roomId: room.id,
            authorType: 'bot',
            authorId: bot.id,
            kind: 'chat',
            text,
            speak: voice,
            replyToId: message.id,
            clientMsgId: key,
          });
        } catch (error) {
          const reason =
            error instanceof BudgetExceeded
              ? 'budget'
              : error instanceof LlmError
                ? error.kind
                : signal.aborted
                  ? 'time_limit'
                  : 'internal';
          logger.error('chat reply failed', { botId: bot.id, reason, error: String(error) });
          await system(t('runFailed', { reason: t(`reason.${reason}`) }), `${key}:failed`);
        }
      }),
    );
  };
}
