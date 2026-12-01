import type { BotStatus } from '../domain.js';
import type { Logger, Store } from '../ports.js';

interface Activity {
  status: BotStatus;
  taskId?: string | undefined;
  targetBotId?: string | undefined;
}

/**
 * `bot.status` is sent when a real activity starts and ends. A bot can be doing two
 * things at once (own task, answering a teammate), so activities stack.
 */
export function createStatusTracker(store: Store, logger: Logger) {
  const stacks = new Map<string, Activity[]>();

  async function emit(roomId: string, botId: string): Promise<void> {
    const top = stacks.get(botId)?.at(-1) ?? { status: 'idle' as const };
    try {
      await store.appendEvent(roomId, {
        type: 'bot.status',
        payload: {
          botId,
          status: top.status,
          ...(top.taskId ? { taskId: top.taskId } : {}),
          ...(top.targetBotId ? { targetBotId: top.targetBotId } : {}),
        },
      });
    } catch (error) {
      logger.error('bot.status not delivered', { botId, error: String(error) });
    }
  }

  async function during<T>(roomId: string, botId: string, activity: Activity, work: () => Promise<T>): Promise<T> {
    const stack = stacks.get(botId) ?? [];
    stacks.set(botId, stack);
    stack.push(activity);
    await emit(roomId, botId);
    try {
      return await work();
    } finally {
      stack.splice(stack.indexOf(activity), 1);
      await emit(roomId, botId);
    }
  }

  return { during, isActive: (botId: string) => (stacks.get(botId)?.length ?? 0) > 0, reset: emit };
}

export type StatusTracker = ReturnType<typeof createStatusTracker>;
