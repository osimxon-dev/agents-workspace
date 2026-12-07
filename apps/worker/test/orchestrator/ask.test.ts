import { describe, expect, it } from 'vitest';
import { translator } from '../../src/i18n.js';
import { createMeteredLlm } from '../../src/llm/metered.js';
import { askInput, askTeammate, askTool } from '../../src/orchestrator/ask.js';
import { createPosting, type RunContext } from '../../src/orchestrator/context.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import { call, createFakeLlm, tools, type FakeCall, type FakeReply } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

function makeCtx(
  options: {
    maxQuestionDepth?: number;
    maxBotMessages?: number;
    script?: (call: FakeCall) => FakeReply;
  } = {},
) {
  const bots = team();
  const db = createMemoryStore({ room, bots });
  const run = db.addCommand('Need help');
  const cfg = testConfig({
    ...(options.maxQuestionDepth !== undefined ? { maxQuestionDepth: options.maxQuestionDepth } : {}),
    ...(options.maxBotMessages !== undefined ? { maxBotMessages: options.maxBotMessages } : {}),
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
    ...createPosting({
      store: db.store,
      run,
      maxBotMessages: cfg.limits.maxBotMessages,
      alreadySent: 0,
      controller,
      redact: (s) => s,
    }),
  };
  return { db, ctx, bots, llm };
}

describe('askInput and askTool', () => {
  it('validates askInput schema and exports ask_teammate tool definition', () => {
    expect(askTool.name).toBe('ask_teammate');
    expect(askInput.safeParse({ botId: 'bot-coder', question: 'What port?' }).success).toBe(true);
    expect(askInput.safeParse({ botId: 'bot-coder', question: '' }).success).toBe(false);
  });
});

describe('askTeammate', () => {
  it('refuses unknown teammate, self-ask, depth limit, and message limit', async () => {
    const { ctx, bots } = makeCtx({ maxQuestionDepth: 2, maxBotMessages: 2 });
    const lead = bots[0]!;
    const coder = bots[1]!;

    expect(await askTeammate(ctx, lead, 'missing', 'q', 1, 't1', 'k1')).toMatchObject({ isError: true });
    expect(await askTeammate(ctx, lead, lead.id, 'q', 1, 't1', 'k2')).toMatchObject({ isError: true });
    expect(await askTeammate(ctx, lead, coder.id, 'q', 3, 't1', 'k3')).toMatchObject({
      isError: true,
      text: expect.stringContaining('maximum depth'),
    });
    expect(await askTeammate(ctx, lead, coder.id, 'q', 1, 't1', 'k4')).toMatchObject({
      isError: true,
      text: expect.stringContaining('message limit'),
    });
  });

  it('detects question cycles when answering bot asks the caller back', async () => {
    const { db, ctx, bots } = makeCtx({
      script: ({ bot, input }) => {
        if (bot.id === 'bot-writer' && !input.includes('already waiting on you')) {
          return tools(call('ask_teammate', { botId: 'bot-lead', question: 'Back to you?' }));
        }
        return { text: 'Answer after cycle guard.' };
      },
    });
    const res = await askTeammate(ctx, bots[0]!, bots[1]!.id, 'What API?', 1, 't1', 'k');
    expect(res.isError).toBeUndefined();
    expect(res.text).toContain('Answer after cycle guard.');
    expect(db.messages.filter((m) => m.authorType === 'bot')).toHaveLength(2);
    expect(ctx.waiting.get(bots[0]!.id)).toEqual([]);
  });

  it('supports nested question to a third teammate and wraps reply in data tag', async () => {
    const { db, ctx, bots } = makeCtx({
      script: ({ stage, bot, input }) => {
        if (stage === 'answer' && bot.id === 'bot-coder' && !input.includes('answer from')) {
          return tools(call('ask_teammate', { botId: 'bot-editor', question: 'Is test green?' }));
        }
        if (stage === 'answer' && bot.id === 'bot-editor') return { text: 'Yes, green.' };
        return { text: 'QA confirmed green.' };
      },
    });
    const res = await askTeammate(ctx, bots[0]!, bots[2]!.id, 'Status?', 1, 't1', 'k');
    expect(res.text).toContain('<data source="answer from Kamol">');
    expect(res.text).toContain('QA confirmed green.');
    expect(db.messages.filter((m) => m.authorType === 'bot')).toHaveLength(4);
  });
});
