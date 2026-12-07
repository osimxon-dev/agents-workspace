import { describe, expect, it } from 'vitest';
import { translator } from '../../src/i18n.js';
import { createMeteredLlm } from '../../src/llm/metered.js';
import { createPosting, type RunContext } from '../../src/orchestrator/context.js';
import { executeTasks, failTask } from '../../src/orchestrator/execute.js';
import type { BotRuntime } from '../../src/orchestrator/runtime.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import { createFakeLlm, json, type FakeCall, type FakeReply } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

function makeCtx(options: { maxAttempts?: number; maxParallel?: number; script?: (call: FakeCall) => FakeReply } = {}) {
  const bots = team();
  const db = createMemoryStore({ room, bots });
  const run = db.addCommand('Execute tasks');
  db.runs.get(run.id)!.status = 'running';
  const cfg = testConfig({
    ...(options.maxAttempts !== undefined ? { maxAttempts: options.maxAttempts } : {}),
    ...(options.maxParallel !== undefined ? { maxParallel: options.maxParallel } : {}),
  });
  const llm = createFakeLlm(bots, { script: options.script });
  const controller = new AbortController();
  const ctx: RunContext = {
    store: db.store,
    config: cfg,
    logger: { warn() {}, error() {} },
    sandbox: undefined,
    llm: createMeteredLlm({ store: db.store, provider: llm.provider, config: cfg, scope: { runId: run.id } }),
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
  return { db, ctx, run };
}

describe('executeTasks and failTask', () => {
  it('propagates failure and blocked status to dependent tasks', async () => {
    const { db, ctx, run } = makeCtx();
    await db.store.createTasks([
      { id: 't1', runId: run.id, title: 'Root', brief: '', acceptance: '', dependsOn: [] },
      { id: 't2', runId: run.id, title: 'Child', brief: '', acceptance: '', dependsOn: ['t1'] },
      { id: 't3', runId: run.id, title: 'Grandchild', brief: '', acceptance: '', dependsOn: ['t2'] },
    ]);
    await db.store.claimTask('t1', 'bot-coder');
    await db.store.claimTask('t2', 'bot-qa');
    await db.store.claimTask('t3', 'bot-lead');

    const blockedRuntime: BotRuntime = {
      async *execute() {
        yield { type: 'blocked', reason: 'missing spec' };
      },
    };
    await executeTasks(ctx, blockedRuntime);

    expect(db.tasks.get('t1')?.status).toBe('failed');
    expect(db.tasks.get('t2')?.status).toBe('blocked');
    expect(db.tasks.get('t3')?.status).toBe('blocked');
  });

  it('retries rejected tasks up to maxAttempts and fails with review_limit if still rejected', async () => {
    const { db, ctx, run } = makeCtx({
      maxAttempts: 2,
      script: ({ stage }) => (stage === 'review' ? json({ verdict: 'reject', issues: ['needs tests'] }) : undefined),
    });
    await db.store.createTasks([
      { id: 't1', runId: run.id, title: 'Task 1', brief: '', acceptance: '', dependsOn: [] },
    ]);
    await db.store.claimTask('t1', 'bot-coder');

    let attempts = 0;
    const runtime: BotRuntime = {
      async *execute() {
        attempts++;
        yield { type: 'result', summary: `attempt ${attempts}` };
      },
    };
    await executeTasks(ctx, runtime);

    expect(attempts).toBe(2);
    expect(db.tasks.get('t1')?.status).toBe('failed');
    expect(db.messages.some((m) => m.text.includes('needs tests'))).toBe(true);
  });

  it('handles gave_up runtime and missing assignee bot via failTask', async () => {
    const { db, ctx, run } = makeCtx();
    await db.store.createTasks([
      { id: 't1', runId: run.id, title: 'GaveUp', brief: '', acceptance: '', dependsOn: [] },
      { id: 't2', runId: run.id, title: 'GhostBot', brief: '', acceptance: '', dependsOn: [] },
    ]);
    await db.store.claimTask('t1', 'bot-coder');
    await db.store.claimTask('t2', 'deleted-bot');

    const emptyRuntime: BotRuntime = { async *execute() {} };
    await executeTasks(ctx, emptyRuntime);

    expect(db.tasks.get('t1')?.status).toBe('failed');
    expect(db.tasks.get('t2')?.status).toBe('failed');

    await failTask(ctx, db.tasks.get('t1')!, 'internal'); // idempotent when already terminal
    expect(db.tasks.get('t1')?.status).toBe('failed');
  });
});
