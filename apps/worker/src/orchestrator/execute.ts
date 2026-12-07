import { z } from 'zod';
import { TERMINAL_TASK, type Bot, type Task } from '../domain.js';
import { BudgetExceeded } from '../llm/metered.js';
import { LlmError } from '../ports.js';
import { systemPrompt } from '../prompts.js';
import { clip, data } from '../safety.js';
import type { RunContext } from './context.js';
import { ServerBotRuntime, type BotRuntime, type TaskContext } from './runtime.js';

const verdictSchema = z.object({ verdict: z.enum(['approve', 'reject']), issues: z.array(z.string()) });

const resultKey = (t: Task) => `task:${t.id}:result:${t.attempt}`;
const reviewKey = (taskId: string, attempt: number) => `task:${taskId}:review:${attempt}`;

async function latestResult(ctx: RunContext, task: Task): Promise<string> {
  return (await ctx.store.findMessageByClientId(ctx.room.id, resultKey(task)))?.text ?? '';
}

async function reload(ctx: RunContext, taskId: string): Promise<Task> {
  const task = (await ctx.store.listTasks(ctx.run.id)).find((t) => t.id === taskId);
  if (!task) throw new Error(`task ${taskId} disappeared`);
  return task;
}

export async function failTask(ctx: RunContext, task: Task, reason: string, detail = ''): Promise<void> {
  ctx.signal.throwIfAborted();
  if (!(await ctx.store.transitionTask(task.id, ['claimed', 'running', 'review'], 'failed'))) return;
  await ctx.postSystem(
    ctx.t('taskFailed', { title: task.title, reason: ctx.t(`reason.${reason}`, { detail }) }),
    `task:${task.id}:failed`,
    task.id,
  );
}

async function work(ctx: RunContext, task: Task, bot: Bot, runtime: BotRuntime): Promise<void> {
  // A crash may have left the result posted but the task not yet moved on.
  if (!(await ctx.store.findMessageByClientId(ctx.room.id, resultKey(task)))) {
    const tasks = await ctx.store.listTasks(ctx.run.id);
    const artifacts = await ctx.store.listArtifacts(ctx.run.id);
    const dependencies: TaskContext['dependencies'] = [];
    for (const id of task.dependsOn) {
      const dep = tasks.find((t) => t.id === id);
      if (!dep) continue;
      dependencies.push({
        title: dep.title,
        result: await latestResult(ctx, dep),
        artifacts: [...new Set(artifacts.filter((a) => a.taskId === id).map((a) => a.name))],
      });
    }
    const previous =
      task.attempt > 1
        ? await ctx.store.findMessageByClientId(ctx.room.id, reviewKey(task.id, task.attempt - 1))
        : undefined;

    const outcome = await ctx.status.during(ctx.room.id, bot.id, { status: 'working', taskId: task.id }, async () => {
      for await (const event of runtime.execute(
        task,
        { run: ctx, bot, dependencies, feedback: previous?.text },
        ctx.signal,
      )) {
        if (event.type !== 'tool') return event;
      }
      return { type: 'gave_up' as const };
    });

    if (outcome.type === 'gave_up') return failTask(ctx, task, 'turn_limit');
    if (outcome.type === 'blocked') {
      await ctx.status.during(ctx.room.id, bot.id, { status: 'blocked', taskId: task.id }, () =>
        failTask(ctx, task, 'blocked', clip(ctx.redact(outcome.reason), 500)),
      );
      return;
    }
    await ctx.postBot({
      botId: bot.id,
      kind: 'result',
      text: clip(outcome.summary, 6000),
      key: resultKey(task),
      taskId: task.id,
    });
  }
  ctx.signal.throwIfAborted();
  await ctx.store.transitionTask(task.id, ['running'], 'review');
}

function pickReviewer(ctx: RunContext, assignee: Bot): Bot {
  const others = ctx.bots.filter((b) => b.id !== assignee.id);
  return others.find((b) => b.isCoordinator) ?? others[0] ?? assignee; // alone: a separate call
}

async function review(ctx: RunContext, task: Task, assignee: Bot): Promise<void> {
  const reviewer = pickReviewer(ctx, assignee);
  ctx.signal.throwIfAborted();
  await ctx.store.updateTask(task.id, { reviewerBotId: reviewer.id });
  const files = (await ctx.store.listArtifacts(ctx.run.id)).filter((a) => a.taskId === task.id);
  const latest = new Map(files.sort((a, b) => a.version - b.version).map((a) => [a.name, a]));
  const parts = [
    `Command:\n${data('command', ctx.command.text)}`,
    `Task:\n${data('task', `${task.title}\n\n${task.brief}`)}`,
    `Acceptance criteria:\n${data('acceptance', task.acceptance)}`,
    `Result summary:\n${data('result', await latestResult(ctx, task))}`,
    ...[...latest.values()].map((a) => data(`artifact ${a.name}`, clip(a.content, 60_000))),
  ];

  const verdict = await ctx.status.during(
    ctx.room.id,
    reviewer.id,
    { status: 'reviewing', taskId: task.id, targetBotId: assignee.id },
    () =>
      ctx.llm.json(
        {
          model: ctx.model(reviewer),
          system: systemPrompt(reviewer, 'review'),
          messages: [{ role: 'user', text: parts.join('\n\n') }],
          maxTokens: 14_000,
          effort: 'medium',
        },
        verdictSchema,
        ctx.signal,
        ctx.meta(reviewer.id),
        (v) => (v.verdict === 'reject' && v.issues.length === 0 ? 'a rejection must list the issues' : undefined),
      ),
  );

  ctx.signal.throwIfAborted();
  if (verdict.verdict === 'approve') {
    await ctx.store.transitionTask(task.id, ['review'], 'done');
    return;
  }
  await ctx.postBot({
    botId: reviewer.id,
    kind: 'review',
    text: ctx.t('review', { title: task.title, issues: clip(verdict.issues.map((i) => `- ${i}`).join('\n'), 3000) }),
    key: reviewKey(task.id, task.attempt),
    taskId: task.id,
    mentions: [assignee.id],
  });
  if (task.attempt >= ctx.config.limits.maxAttempts) return failTask(ctx, task, 'review_limit');
  await ctx.store.transitionTask(task.id, ['review'], 'running', { attempt: task.attempt + 1 });
}

async function runTask(ctx: RunContext, taskId: string, runtime: BotRuntime): Promise<void> {
  let task = await reload(ctx, taskId);
  try {
    while (!TERMINAL_TASK.includes(task.status)) {
      ctx.signal.throwIfAborted();
      const bot = ctx.bots.find((b) => b.id === task.assigneeBotId);
      if (!bot) {
        await failTask(ctx, task, 'no_bot');
        return;
      }
      if (task.status === 'claimed') await ctx.store.transitionTask(task.id, ['claimed'], 'running');
      else if (task.status === 'running') await work(ctx, task, bot, runtime);
      else if (task.status === 'review') await review(ctx, task, bot);
      else return;
      task = await reload(ctx, taskId);
    }
  } catch (error) {
    ctx.signal.throwIfAborted();
    if (error instanceof BudgetExceeded) throw error; // pauses the run; the task keeps its state
    const reason = error instanceof LlmError ? error.kind : 'internal';
    ctx.logger.error('task failed', { taskId, reason, error: String(error) });
    await failTask(ctx, await reload(ctx, taskId), reason);
  }
}

/** Runs every task whose dependencies are done, several at once, one per bot. */
export async function executeTasks(ctx: RunContext, runtime: BotRuntime = new ServerBotRuntime()): Promise<void> {
  const running = new Map<string, { botId: string | undefined; done: Promise<void> }>();
  let halt: { error: unknown } | undefined;

  for (;;) {
    if (ctx.signal.aborted) halt ??= { error: ctx.signal.reason };
    if (!halt) {
      const tasks = await ctx.store.listTasks(ctx.run.id);
      const byId = new Map(tasks.map((t) => [t.id, t]));
      let blockedSome = false;
      for (const task of tasks) {
        const dead = task.dependsOn.some((d) =>
          ['failed', 'blocked', 'cancelled'].includes(byId.get(d)?.status ?? 'cancelled'),
        );
        if (dead && !TERMINAL_TASK.includes(task.status) && !running.has(task.id)) {
          blockedSome = await ctx.store.transitionTask(task.id, [task.status], 'blocked');
          if (blockedSome) {
            await ctx.postSystem(
              ctx.t('taskFailed', { title: task.title, reason: ctx.t('reason.dependency') }),
              `task:${task.id}:blocked`,
              task.id,
            );
          }
        }
      }
      if (blockedSome) continue; // blocking spreads to further dependents

      for (const task of tasks) {
        if (running.size >= ctx.config.limits.maxParallel) break;
        if (running.has(task.id) || !['claimed', 'running', 'review'].includes(task.status)) continue;
        if (!task.dependsOn.every((d) => byId.get(d)?.status === 'done')) continue;
        if ([...running.values()].some((r) => r.botId === task.assigneeBotId)) continue;
        const done = runTask(ctx, task.id, runtime)
          .catch((error: unknown) => {
            halt ??= { error };
          })
          .finally(() => running.delete(task.id));
        running.set(task.id, { botId: task.assigneeBotId, done });
      }
    }
    if (running.size === 0) break;
    await Promise.race([...running.values()].map((r) => r.done));
  }
  if (halt) throw halt.error;
}
