import { describe, expect, it } from 'vitest';
import { translator } from '../../src/i18n.js';
import { createMeteredLlm } from '../../src/llm/metered.js';
import { createPosting, type RunContext } from '../../src/orchestrator/context.js';
import { ServerBotRuntime, type RuntimeEvent } from '../../src/orchestrator/runtime.js';
import { createStatusTracker } from '../../src/orchestrator/status.js';
import type { SandboxRunner } from '../../src/ports.js';
import { call, createFakeLlm, tools, type FakeCall, type FakeReply } from '../../src/testing/fakeLlm.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

async function collect(gen: AsyncIterable<RuntimeEvent>): Promise<RuntimeEvent[]> {
  const out: RuntimeEvent[] = [];
  for await (const ev of gen) out.push(ev);
  return out;
}

function makeCtx(
  options: {
    maxToolTurns?: number;
    sandbox?: SandboxRunner;
    script?: (call: FakeCall) => FakeReply;
  } = {},
) {
  const bots = team();
  const db = createMemoryStore({ room, bots });
  const run = db.addCommand('Build it');
  const cfg = testConfig(options.maxToolTurns !== undefined ? { maxToolTurns: options.maxToolTurns } : {});
  const llm = createFakeLlm(bots, { script: options.script });
  const controller = new AbortController();
  const errors: string[] = [];
  const ctx: RunContext = {
    store: db.store,
    config: cfg,
    logger: {
      warn() {},
      error(m) {
        errors.push(m);
      },
    },
    sandbox: options.sandbox,
    llm: createMeteredLlm({ store: db.store, provider: llm.provider, config: cfg, scope: { runId: run.id } }),
    status: createStatusTracker(db.store, { warn() {}, error() {} }),
    run: db.runs.get(run.id)!,
    room: db.room,
    bots,
    coordinator: bots[0]!,
    command: db.messages[0]!,
    t: translator('en'),
    redact: (s) => s.replace('SECRET', '[…]'),
    controller,
    signal: controller.signal,
    meta: (botId) => ({ userId: room.ownerId, roomId: room.id, runId: run.id, botId }),
    model: (b) => b.model,
    waiting: new Map(),
    ...createPosting({ store: db.store, run, maxBotMessages: 40, alreadySent: 0, controller, redact: (s) => s }),
  };
  return { db, ctx, bots, llm, errors };
}

describe('ServerBotRuntime', () => {
  it('writes redacted artifacts, reads them back, runs sandbox code, and submits result', async () => {
    let step = 0;
    const { db, ctx, bots } = makeCtx({
      sandbox: {
        async run(input) {
          return { stdout: `ran:${input.language}`, stderr: '', exitCode: 0, timedOut: false };
        },
      },
      script: ({ input }) => {
        step++;
        if (step === 1)
          return tools(call('write_artifact', { name: 'app.ts', mime: 'text/x-typescript', content: 'SECRET code' }));
        if (step === 2)
          return tools(call('read_artifact', { name: 'app.ts' }), call('read_artifact', { name: 'missing.ts' }));
        if (step === 3) {
          expect(input).toContain('[…] code');
          expect(input).toContain('No such artifact.');
          return tools(call('run_code', { language: 'javascript', code: 'console.log(1)' }));
        }
        expect(input).toContain('ran:javascript');
        return tools(call('submit_result', { summary: 'Artifact and sandbox verified.' }));
      },
    });

    const coder = { ...bots[1]!, tools: ['run_code', 'web_search'] };
    const task = {
      id: 't1',
      runId: ctx.run.id,
      title: 'Code',
      brief: 'do',
      acceptance: 'ok',
      dependsOn: [],
      status: 'running' as const,
      attempt: 1,
    };
    const events = await collect(
      new ServerBotRuntime().execute(
        task,
        {
          run: ctx,
          bot: coder,
          dependencies: [{ title: 'Prev', result: 'ok', artifacts: ['prev.md'] }],
          feedback: 'Fix formatting',
        },
        ctx.signal,
      ),
    );

    expect(events.at(-1)).toEqual({ type: 'result', summary: 'Artifact and sandbox verified.' });
    expect((await db.store.readArtifact(ctx.run.id, 'app.ts'))?.content).toBe('[…] code');
  });

  it('handles report_blocked and sandbox error gracefully', async () => {
    let step = 0;
    const { ctx, bots, errors } = makeCtx({
      sandbox: {
        async run() {
          throw new Error('container down');
        },
      },
      script: ({ input }) => {
        step++;
        if (step === 1) return tools(call('run_code', { language: 'python', code: '1/0' }));
        expect(input).toContain('sandbox is unavailable');
        return tools(call('report_blocked', { reason: 'Cannot run tests' }));
      },
    });
    const coder = { ...bots[1]!, tools: ['run_code'] };
    const task = {
      id: 't1',
      runId: ctx.run.id,
      title: 'Code',
      brief: 'do',
      acceptance: 'ok',
      dependsOn: [],
      status: 'running' as const,
      attempt: 1,
    };
    const events = await collect(
      new ServerBotRuntime().execute(task, { run: ctx, bot: coder, dependencies: [] }, ctx.signal),
    );
    expect(events.at(-1)).toEqual({ type: 'blocked', reason: 'Cannot run tests' });
    expect(errors).toEqual(['sandbox failed']);
  });

  it('handles pause, max_tokens cutoffs, nudge fallback, and gave_up when turn limit expires', async () => {
    let step = 0;
    const { ctx, bots } = makeCtx({
      maxToolTurns: 6,
      script: () => {
        step++;
        if (step === 1) return { stopReason: 'pause', text: '' };
        if (step === 2)
          return {
            stopReason: 'max_tokens',
            toolCalls: [call('write_artifact', { name: 'a.txt', mime: 'text/plain', content: 'x' })],
          };
        if (step === 3) return { stopReason: 'end', text: 'forgot tool' };
        return { stopReason: 'end', text: 'Plain text final answer' };
      },
    });
    const task = {
      id: 't1',
      runId: ctx.run.id,
      title: 'Write',
      brief: 'do',
      acceptance: 'ok',
      dependsOn: [],
      status: 'running' as const,
      attempt: 1,
    };
    const events = await collect(
      new ServerBotRuntime().execute(task, { run: ctx, bot: bots[1]!, dependencies: [] }, ctx.signal),
    );
    expect(events).toEqual([{ type: 'result', summary: 'Plain text final answer' }]);

    const exhaust = makeCtx({
      maxToolTurns: 2,
      script: () => ({ stopReason: 'pause', text: '' }),
    });
    const exhaustEvents = await collect(
      new ServerBotRuntime().execute(
        task,
        { run: exhaust.ctx, bot: exhaust.bots[1]!, dependencies: [] },
        exhaust.ctx.signal,
      ),
    );
    expect(exhaustEvents).toEqual([{ type: 'gave_up' }]);
  });
});
