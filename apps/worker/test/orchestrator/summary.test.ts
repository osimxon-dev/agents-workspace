import { describe, expect, it } from 'vitest';
import { translator } from '../../src/i18n.js';
import { BudgetExceeded, createMeteredLlm } from '../../src/llm/metered.js';
import { createPosting, type RunContext } from '../../src/orchestrator/context.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import { summarize, unfinishedList } from '../../src/orchestrator/summary.js';
import { LlmError, type LlmProvider } from '../../src/ports.js';
import { createFakeLlm } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

function makeCtx(options: { provider?: LlmProvider; doneTask?: boolean } = {}) {
  const bots = team();
  const db = createMemoryStore({ room, bots });
  const run = db.addCommand('Ship it');
  db.runs.get(run.id)!.status = 'summarizing';
  const cfg = testConfig();
  const fake = createFakeLlm(bots, { script: () => ({ text: 'All good summary.' }) });
  const controller = new AbortController();
  const warns: string[] = [];
  const ctx: RunContext = {
    store: db.store,
    config: cfg,
    logger: {
      warn(m) {
        warns.push(m);
      },
      error() {},
    },
    sandbox: undefined,
    llm: createMeteredLlm({
      store: db.store,
      provider: options.provider ?? fake.provider,
      config: cfg,
      scope: { runId: run.id },
    }),
    status: createStatusTracker(db.store, { warn() {}, error() {} }),
    run: db.runs.get(run.id)!,
    room: db.room,
    bots,
    coordinator: bots[0]!,
    command: db.messages[0]!,
    t: translator('en'),
    redact: (s) => s,
    controller,
    signal: controller.signal,
    meta: (botId) => ({ userId: room.ownerId, roomId: room.id, runId: run.id, botId }),
    model: (b) => b.model,
    waiting: new Map(),
    ...createPosting({ store: db.store, run, maxBotMessages: 40, alreadySent: 0, controller, redact: (s) => s }),
  };
  return { db, ctx, run, warns };
}

describe('unfinishedList and summarize', () => {
  it('lists non-done tasks and completes run as done when at least one task is done', async () => {
    const { db, ctx, run } = makeCtx();
    await db.store.createTasks([
      { id: 't1', runId: run.id, title: 'Done task', brief: '', acceptance: '', dependsOn: [] },
      { id: 't2', runId: run.id, title: 'Failed task', brief: '', acceptance: '', dependsOn: [] },
    ]);
    await db.store.claimTask('t1', 'bot-coder');
    await db.store.transitionTask('t1', ['claimed'], 'running');
    await db.store.transitionTask('t1', ['running'], 'review');
    await db.store.transitionTask('t1', ['review'], 'done');
    await db.store.claimTask('t2', 'bot-coder');
    await db.store.transitionTask('t2', ['claimed'], 'failed');

    expect(await unfinishedList(ctx)).toBe('Not completed:\n- Failed task');
    await summarize(ctx);

    expect(db.runs.get(run.id)!.status).toBe('done');
    const summaryMsg = db.messages.find((m) => m.clientMsgId === `run:${run.id}:summary`);
    expect(summaryMsg?.text).toContain('All good summary.');
    expect(summaryMsg?.text).toContain('- Failed task');
  });

  it('falls back to template on LlmError and marks run failed when zero tasks succeeded', async () => {
    const { db, ctx, run, warns } = makeCtx({
      provider: {
        async complete() {
          throw new LlmError('server', 'down');
        },
      },
    });
    await db.store.createTasks([{ id: 't1', runId: run.id, title: 'Only', brief: '', acceptance: '', dependsOn: [] }]);
    await db.store.claimTask('t1', 'bot-coder');
    await db.store.transitionTask('t1', ['claimed'], 'failed');

    await summarize(ctx);
    expect(warns).toEqual(['summary fell back to a template']);
    expect(db.runs.get(run.id)).toMatchObject({ status: 'failed', stopReason: 'all_tasks_failed' });
    const summaryMsg = db.messages.find((m) => m.clientMsgId === `run:${run.id}:summary`);
    expect(summaryMsg?.text).toContain('Completed: none');
  });

  it('rethrows BudgetExceeded so the run can pause instead of falling back', async () => {
    const { db, ctx, run } = makeCtx({
      provider: {
        async complete() {
          throw new BudgetExceeded();
        },
      },
    });
    await db.store.createTasks([{ id: 't1', runId: run.id, title: 'T', brief: '', acceptance: '', dependsOn: [] }]);
    await expect(summarize(ctx)).rejects.toBeInstanceOf(BudgetExceeded);
  });
});
