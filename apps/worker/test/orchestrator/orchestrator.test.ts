import { describe, expect, it } from 'vitest';
import { createOrchestrator } from '../../src/orchestrator/orchestrator.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import { createFakeLlm, hang, type FakeCall, type FakeReply } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

function makeOrch(
  options: {
    approvalMode?: 'manual' | 'auto';
    script?: (call: FakeCall) => FakeReply;
    budgetTokens?: number;
  } = {},
) {
  const bots = team();
  const db = createMemoryStore({ room: { ...room, approvalMode: options.approvalMode ?? 'manual' }, bots });
  const llm = createFakeLlm(bots, { script: options.script });
  const logger = { warn() {}, error() {} };
  const status = createStatusTracker(db.store, logger);
  const orch = createOrchestrator({
    store: db.store,
    config: testConfig(),
    resolveLlm: async () => ({ provider: llm.provider, secrets: [] }),
    logger,
    status,
  });
  const run = db.addCommand('Build app', options.budgetTokens ? { budgetTokens: options.budgetTokens } : {});
  return { db, orch, run, bots, llm };
}

describe('createOrchestrator', () => {
  it('pauses at awaiting_approval in manual mode, rejects invalid edits, and completes on valid edits', async () => {
    const { db, orch, run } = makeOrch({ approvalMode: 'manual' });
    await orch.start(run.id);
    expect(db.runs.get(run.id)?.status).toBe('awaiting_approval');

    const [t1] = await db.store.listTasks(run.id);
    await orch.approve(run.id, [
      {
        id: t1!.id,
        title: 'Bad',
        brief: 'b',
        acceptance: 'a',
        dependsOn: [],
        assigneeBotId: 'nonexistent-bot',
      },
    ]);
    expect(db.runs.get(run.id)?.status).toBe('awaiting_approval');
    expect(db.messages.some((m) => m.text.includes('edited plan was not accepted'))).toBe(true);

    await orch.approve(run.id, [
      { id: t1!.id, title: 'Updated task', brief: 'b', acceptance: 'a', dependsOn: [], assigneeBotId: 'bot-editor' },
      {
        id: 'new-1',
        title: 'Added task',
        brief: 'b2',
        acceptance: 'a2',
        dependsOn: [t1!.id],
        assigneeBotId: 'bot-coder',
      },
    ]);
    expect(db.runs.get(run.id)?.status).toBe('done');
    const tasks = await db.store.listTasks(run.id);
    expect(tasks).toHaveLength(2);
    expect(tasks.every((t) => t.status === 'done')).toBe(true);
  });

  it('pauses on BudgetExceeded and resumes cleanly after budget increase', async () => {
    const { db, orch, run } = makeOrch({
      approvalMode: 'auto',
      budgetTokens: 35_000,
      script: ({ stage, input }) => {
        if (stage === 'plan') {
          return {
            text: JSON.stringify({
              tasks: [
                {
                  key: 't1',
                  title: 'First task',
                  brief: 'do First',
                  acceptance: 'First exists',
                  dependsOn: [],
                  botId: 'bot-lead',
                },
                {
                  key: 't2',
                  title: 'Second task',
                  brief: 'do Second',
                  acceptance: 'Second exists',
                  dependsOn: ['t1'],
                  botId: 'bot-coder',
                },
              ],
            }),
          };
        }
        if (stage === 'task' && input.includes('First task')) {
          return {
            toolCalls: [{ id: 'call_budget_1', name: 'submit_result', input: { summary: 'done' } }],
            stopReason: 'tool_use',
            usage: {
              inputTokens: 20_000,
              outputTokens: 5_000,
              cacheReadTokens: 0,
              cacheWriteTokens: 0,
              webSearches: 0,
            },
          };
        }
        return undefined;
      },
    });
    await orch.start(run.id);
    expect(db.runs.get(run.id)?.status).toBe('paused');

    db.runs.get(run.id)!.budgetTokens = 200_000;
    await orch.resume(run.id);
    expect(db.runs.get(run.id)?.status).toBe('done');
  });

  it('cancel stops an active run and shutdown leaves state intact for another worker', async () => {
    const active = makeOrch({
      approvalMode: 'auto',
      script: ({ stage }) => (stage === 'task' ? hang() : undefined),
    });
    const running = active.orch.start(active.run.id);
    await new Promise((r) => setTimeout(r, 20));
    await active.orch.cancel(active.run.id);
    await running;
    expect(active.db.runs.get(active.run.id)?.status).toBe('cancelled');

    const shut = makeOrch({
      approvalMode: 'auto',
      script: ({ stage }) => (stage === 'task' ? hang() : undefined),
    });
    const inFlight = shut.orch.start(shut.run.id);
    await new Promise((r) => setTimeout(r, 20));
    await shut.orch.shutdown();
    await inFlight;
    expect(shut.db.runs.get(shut.run.id)?.status).toBe('running');
  });
});
