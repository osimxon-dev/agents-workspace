import { z } from 'zod';
import type { Bot, Task } from '../domain.js';
import { uuidv7 } from '../ids.js';
import { LlmError } from '../ports.js';
import { systemPrompt } from '../prompts.js';
import { clip, data } from '../safety.js';
import { allocate, type Bid } from './allocate.js';
import type { RunContext } from './context.js';
import { planProblem, planSchema } from './plan.js';

const roster = (bots: Bot[]) => data('roster', bots.map((b) => `${b.id}: ${b.name}, ${b.role}`).join('\n'));

/** Creates the tasks (unless a previous attempt already did) and returns recommendations by task id. */
export async function makePlan(ctx: RunContext): Promise<Map<string, string>> {
  const recommended = new Map<string, string>();
  if ((await ctx.store.listTasks(ctx.run.id)).length > 0) return recommended;

  const history = (await ctx.store.listRecentMessages(ctx.room.id, 10))
    .filter((m) => m.id !== ctx.command.id && m.runId !== ctx.run.id)
    .map((m) => `${m.authorType}: ${clip(m.text, 500)}`)
    .join('\n');
  const botIds = new Set(ctx.bots.map((b) => b.id));

  const plan = await ctx.status.during(ctx.room.id, ctx.coordinator.id, { status: 'thinking' }, () =>
    ctx.llm.json(
      {
        model: ctx.model(ctx.coordinator),
        system: systemPrompt(ctx.coordinator, 'plan'),
        messages: [
          {
            role: 'user',
            text: `Team:\n${roster(ctx.bots)}\n\nRecent chat:\n${data('history', history || 'none')}\n\nCommand:\n${data('command', ctx.command.text)}\n\nAt most ${ctx.config.limits.maxTasks} tasks.`,
          },
        ],
        maxTokens: 12_000,
        effort: 'medium',
      },
      planSchema,
      ctx.signal,
      ctx.meta(ctx.coordinator.id),
      (value) => planProblem(value.tasks, botIds, ctx.config.limits.maxTasks),
    ),
  );

  const ids = new Map(plan.tasks.map((t) => [t.key, uuidv7()]));
  ctx.signal.throwIfAborted();
  await ctx.store.createTasks(
    plan.tasks.map((t) => ({
      id: ids.get(t.key)!,
      runId: ctx.run.id,
      title: ctx.redact(clip(t.title, 200)),
      brief: ctx.redact(t.brief),
      acceptance: ctx.redact(t.acceptance),
      dependsOn: t.dependsOn.map((d) => ids.get(d)!),
    })),
  );
  for (const t of plan.tasks) recommended.set(ids.get(t.key)!, t.botId);
  return recommended;
}

export async function announcePlan(ctx: RunContext): Promise<void> {
  const tasks = (await ctx.store.listTasks(ctx.run.id)).filter((t) => t.status !== 'cancelled');
  const titles = new Map(tasks.map((t) => [t.id, t.title]));
  const lines = tasks.map((t, i) => {
    const after = t.dependsOn
      .map((d) => titles.get(d))
      .filter(Boolean)
      .join(', ');
    return `${i + 1}. ${t.title}${after ? ` (${ctx.t('after', { titles: after })})` : ''}`;
  });
  await ctx.postBot({
    botId: ctx.coordinator.id,
    kind: 'plan',
    text: `${ctx.t('plan')}\n${lines.join('\n')}`,
    key: `run:${ctx.run.id}:plan`,
  });
}

const bidSchema = z.object({
  bids: z.array(z.object({ taskId: z.string(), fit: z.number(), reason: z.string() })),
});

async function collectBids(ctx: RunContext, tasks: Task[]): Promise<Bid[]> {
  if (ctx.bots.length < 2) return [];
  const list = data('tasks', tasks.map((t) => `${t.id}: ${t.title}. ${clip(t.brief, 300)}`).join('\n'));
  const all = await Promise.all(
    ctx.bots.map((bot) =>
      ctx.status.during(ctx.room.id, bot.id, { status: 'thinking' }, async () => {
        try {
          const reply = await ctx.llm.json(
            {
              model: ctx.model(bot),
              system: systemPrompt(bot, 'bid'),
              messages: [{ role: 'user', text: `Command:\n${data('command', ctx.command.text)}\n\n${list}` }],
              maxTokens: 4000,
              effort: 'low',
            },
            bidSchema,
            ctx.signal,
            ctx.meta(bot.id),
          );
          return reply.bids.map((b) => ({ ...b, botId: bot.id, fit: Math.min(1, Math.max(0, b.fit)) }));
        } catch (error) {
          // A bot that cannot bid just bids nothing; allocation still has the recommendation.
          if (!(error instanceof LlmError)) throw error;
          ctx.logger.warn('bid failed', { botId: bot.id, kind: error.kind });
          return [];
        }
      }),
    ),
  );
  return all.flat();
}

export async function claimTasks(ctx: RunContext, recommended: Map<string, string>): Promise<void> {
  const all = await ctx.store.listTasks(ctx.run.id);
  const open = all.filter((t) => t.status === 'proposed');
  if (open.length === 0) return;
  const bids = await collectBids(ctx, open);
  const load = new Map<string, number>();
  for (const t of all) {
    if (t.status !== 'proposed' && t.assigneeBotId) load.set(t.assigneeBotId, (load.get(t.assigneeBotId) ?? 0) + 1);
  }
  const owners = allocate(
    open.map((t) => ({ id: t.id, ...(recommended.has(t.id) ? { recommendedBotId: recommended.get(t.id)! } : {}) })),
    bids,
    ctx.bots.map((b) => b.id),
    ctx.coordinator.id,
    load,
  );

  const claimed = new Map<string, { titles: string[]; reason: string }>();
  for (const task of open) {
    const botId = owners.get(task.id)!;
    ctx.signal.throwIfAborted();
    if (!(await ctx.store.claimTask(task.id, botId))) continue; // someone else has it
    const entry = claimed.get(botId) ?? { titles: [], reason: '' };
    entry.titles.push(task.title);
    entry.reason ||= bids.find((b) => b.botId === botId && b.taskId === task.id)?.reason ?? '';
    claimed.set(botId, entry);
  }
  // With one bot there is nothing to agree on, so no claim message.
  if (ctx.bots.length < 2) return;
  for (const [botId, { titles, reason }] of claimed) {
    await ctx.postBot({
      botId,
      kind: 'claim',
      text: `${ctx.t('claim', { titles: titles.join(', ') })} ${clip(reason, 200)}`.trim(),
      key: `run:${ctx.run.id}:claim:${botId}`,
      mentions: [],
    });
  }
}
