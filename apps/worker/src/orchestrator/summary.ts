import { BudgetExceeded } from '../llm/metered.js';
import { LlmError } from '../ports.js';
import { systemPrompt } from '../prompts.js';
import { clip, data } from '../safety.js';
import type { RunContext } from './context.js';

/** The list of unfinished work is written by code, so the model cannot leave it out. */
export async function unfinishedList(ctx: Pick<RunContext, 'store' | 'run' | 't'>): Promise<string> {
  const missing = (await ctx.store.listTasks(ctx.run.id)).filter((t) => t.status !== 'done');
  return missing.length === 0 ? '' : `${ctx.t('unfinished')}\n${missing.map((t) => `- ${t.title}`).join('\n')}`;
}

export async function summarize(ctx: RunContext): Promise<void> {
  const key = `run:${ctx.run.id}:summary`;
  const tasks = await ctx.store.listTasks(ctx.run.id);
  const done = tasks.filter((t) => t.status === 'done');
  const messages = await ctx.store.listRunMessages(ctx.run.id);
  const files = [...new Set((await ctx.store.listArtifacts(ctx.run.id)).map((a) => a.name))];

  if (!(await ctx.store.findMessageByClientId(ctx.room.id, key))) {
    const report = tasks
      .map((t) => {
        const result = messages.findLast((m) => m.kind === 'result' && m.taskId === t.id)?.text ?? 'no result';
        return `${t.title} [${t.status}]: ${clip(result, 1500)}`;
      })
      .join('\n\n');
    let text: string;
    try {
      const response = await ctx.status.during(ctx.room.id, ctx.coordinator.id, { status: 'thinking' }, () =>
        ctx.llm.complete(
          {
            model: ctx.model(ctx.coordinator),
            system: systemPrompt(ctx.coordinator, 'summary'),
            messages: [
              {
                role: 'user',
                text: `Command:\n${data('command', ctx.command.text)}\n\nTasks:\n${data('tasks', report)}\n\nArtifacts:\n${data('artifacts', files.join('\n') || 'none')}`,
              },
            ],
            maxTokens: 8000,
            effort: 'low',
          },
          ctx.signal,
          ctx.meta(ctx.coordinator.id),
        ),
      );
      text = response.text.trim();
      if (!text) throw new LlmError('invalid_output', 'empty summary');
    } catch (error) {
      ctx.signal.throwIfAborted();
      if (error instanceof BudgetExceeded || !(error instanceof LlmError)) throw error;
      ctx.logger.warn('summary fell back to a template', { kind: error.kind });
      text = ctx.t('summaryFallback', { titles: done.map((t) => t.title).join(', ') || ctx.t('nothing') });
    }
    const missing = await unfinishedList(ctx);
    await ctx.postBot({
      botId: ctx.coordinator.id,
      kind: 'result',
      text: [clip(text, 6000), missing].filter(Boolean).join('\n\n'),
      key,
      final: true,
    });
  }

  ctx.signal.throwIfAborted();
  if (done.length > 0) await ctx.store.transitionRun(ctx.run.id, ['summarizing'], 'done');
  else await ctx.store.transitionRun(ctx.run.id, ['summarizing'], 'failed', { stopReason: 'all_tasks_failed' });
}
