import { describe, expect, it } from 'vitest';
import { translator } from '../../src/i18n.js';
import { createMeteredLlm } from '../../src/llm/metered.js';
import { createPosting, type RunContext } from '../../src/orchestrator/context.js';
import { announcePlan, claimTasks, makePlan } from '../../src/orchestrator/planning.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import { LlmError } from '../../src/ports.js';
import { createFakeLlm, planReply, type FakeCall, type FakeReply } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

function makeCtx(options: { singleBot?: boolean; script?: (call: FakeCall) => FakeReply } = {}) {
  const bots = options.singleBot ? [team()[0]!] : team();
  const db = createMemoryStore({ room, bots });
  const run = db.addCommand('Create website');
  const cfg = testConfig();
  const llm = createFakeLlm(bots, {
    plan: [
      { key: 'a', title: 'Design', botId: bots[0]!.id },
      { key: 'b', title: 'Build', dependsOn: ['a'], botId: bots.at(-1)!.id },
    ],
    script: options.script,
  });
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
  return { db, ctx, run, llm, warns };
}

describe('makePlan and announcePlan', () => {
  it('creates tasks with mapped dependency UUIDs and skips if tasks already exist', async () => {
    const { db, ctx, run, llm } = makeCtx();
    const rec = await makePlan(ctx);
    const tasks = await db.store.listTasks(run.id);

    expect(tasks).toHaveLength(2);
    expect(tasks[1]!.dependsOn).toEqual([tasks[0]!.id]);
    expect(rec.size).toBe(2);

    const callsBefore = llm.calls.length;
    const rec2 = await makePlan(ctx);
    expect(rec2.size).toBe(0);
    expect(llm.calls.length).toBe(callsBefore);
  });

  it('announcePlan posts formatted plan with dependency titles', async () => {
    const { db, ctx, run } = makeCtx();
    await makePlan(ctx);
    await announcePlan(ctx);
    const msg = db.messages.find((m) => m.clientMsgId === `run:${run.id}:plan`);
    expect(msg?.kind).toBe('plan');
    expect(msg?.text).toBe('Plan:\n1. Design\n2. Build (after Design)');
  });
});

describe('claimTasks', () => {
  it('skips bidding and claim messages when there is only one bot', async () => {
    const { db, ctx, run, llm } = makeCtx({ singleBot: true });
    const rec = await makePlan(ctx);
    const planCalls = llm.calls.length;
    await claimTasks(ctx, rec);

    expect(llm.calls.length).toBe(planCalls);
    const tasks = await db.store.listTasks(run.id);
    expect(tasks.every((t) => t.status === 'claimed' && t.assigneeBotId === 'bot-lead')).toBe(true);
    expect(db.messages.filter((m) => m.kind === 'claim')).toHaveLength(0);
  });

  it('collects bids, survives LlmError from one bidder, and posts claim messages', async () => {
    const { db, ctx, run, warns } = makeCtx({
      script: ({ stage, bot }) => {
        if (stage === 'plan') {
          return planReply([{ key: 'k1', title: 'API', botId: 'bot-coder' }], 'bot-lead');
        }
        if (stage === 'bid' && bot.id === 'bot-writer') {
          throw new LlmError('network', 'offline');
        }
        return undefined;
      },
    });
    const rec = await makePlan(ctx);
    await claimTasks(ctx, rec);

    expect(warns).toContain('bid failed');
    const [task] = await db.store.listTasks(run.id);
    expect(task?.status).toBe('claimed');
    expect(db.messages.some((m) => m.kind === 'claim')).toBe(true);
  });
});
