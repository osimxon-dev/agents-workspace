import { describe, expect, it } from 'vitest';
import { createAnthropicProvider, toResponse } from '../src/llm/anthropic.js';
import { estimateTokens } from '../src/llm/metered.js';
import { call, tools } from '../src/testing/fakeLlm.js';
import type { Store } from '../src/ports.js';
import { setup, until } from './harness.js';
import { z } from 'zod';

describe('approve arriving while the planning drive is still finishing', () => {
  it('does not leave the run stuck', async () => {
    const t = setup({ room: { approvalMode: 'manual' } });
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let held = false;
    const store: Store = {
      ...t.db.store,
      async transitionRun(id, from, to, patch) {
        const moved = await t.db.store.transitionRun(id, from, to, patch);
        if (to === 'awaiting_approval') {
          held = true;
          await gate;
        }
        return moved;
      },
    };
    const worker = t.worker(store);
    const run = t.db.addCommand('x');
    const starting = worker.handle('run.start', { runId: run.id });
    await until(() => held);
    const approving = worker.handle('run.approve', { runId: run.id });
    await new Promise((r) => setTimeout(r, 20));
    release();
    await Promise.all([starting, approving]);
    expect(t.db.runs.get(run.id)!.status).toBe('done');
  });
});

describe('approve handled by a second worker before the first has finished', () => {
  it('executes each task once', async () => {
    const t = setup({ room: { approvalMode: 'manual' } });
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let held = false;
    const slow: Store = {
      ...t.db.store,
      async transitionRun(id, from, to, patch) {
        const moved = await t.db.store.transitionRun(id, from, to, patch);
        if (to === 'awaiting_approval') {
          held = true;
          await gate;
        }
        return moved;
      },
    };
    const run = t.db.addCommand('x');
    const starting = t.worker(slow).handle('run.start', { runId: run.id });
    await until(() => held);
    const approving = t.worker().handle('run.approve', { runId: run.id });
    release();
    await Promise.all([starting, approving]);
    expect(t.db.runs.get(run.id)!.status).toBe('done');
    expect(t.llm.count('task')).toBe(1);
  });
});

describe('cut-off replies', () => {
  const cut = { text: '{"tasks": [', stopReason: 'max_tokens' as const };

  it('retries structured output with more room instead of asking for a repair', async () => {
    let first = true;
    const t = setup({ script: (c) => (c.stage === 'plan' && first ? ((first = false), cut) : undefined) });
    expect((await t.run()).status).toBe('done');
    const [a, b] = t.llm.calls.filter((c) => c.stage === 'plan');
    expect(b!.request.maxTokens).toBe(a!.request.maxTokens * 2);
    expect(b!.request.messages).toHaveLength(1);
  });

  it('gives a cut-off task turn more room', async () => {
    const t = setup({
      script: (c) =>
        c.stage === 'task' && c.request.messages.length === 1
          ? {
              ...tools(call('write_artifact', { name: 'a.html', mime: 'text/html', content: '<h1>' })),
              stopReason: 'max_tokens' as const,
            }
          : undefined,
    });
    await t.run();
    const [a, b] = t.llm.calls.filter((c) => c.stage === 'task');
    expect(b!.request.maxTokens).toBe(a!.request.maxTokens * 2);
  });
});

describe('accounting', () => {
  const request = { model: 'm', system: ['s'], messages: [], maxTokens: 100, effort: 'low' as const };

  it('reserves room for web search results', () => {
    expect(estimateTokens({ ...request, webSearch: true }) - estimateTokens(request)).toBeGreaterThanOrEqual(40_000);
  });

  it('counts the declined attempt when a fallback model answered', () => {
    const tokens = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
    const message = {
      content: [],
      model: 'claude-opus-4-8',
      stop_reason: 'end_turn',
      usage: {
        ...tokens,
        iterations: [
          { type: 'message', ...tokens },
          { type: 'fallback_message', ...tokens },
        ],
      },
    };
    expect(toResponse(message as never).usage).toMatchObject({ inputTokens: 20, outputTokens: 10 });
  });
});

describe('cancel written by another worker', () => {
  it('lets no further call start, even before the watchdog ticks', async () => {
    let cancel: () => Promise<void>;
    const t = setup({
      watchdogMs: 60_000,
      script: async (c) => (c.stage === 'plan' ? (await cancel(), undefined) : undefined),
    });
    const run = t.db.addCommand('x');
    cancel = () => t.worker().handle('run.cancel', { runId: run.id });
    await t.main.handle('run.start', { runId: run.id });
    expect(t.llm.calls.map((c) => c.stage)).toEqual(['plan']);
    expect(t.db.runs.get(run.id)!.status).toBe('cancelled');
    expect(t.tasks().every((x) => x.status === 'cancelled')).toBe(true);
  });
});

describe('paused room', () => {
  it('stops with a readable reason', async () => {
    const t = setup({ room: { isPaused: true } });
    const run = await t.run();
    expect(run.status).toBe('failed');
    expect(t.db.messages.at(-1)!.text).toContain('The room is paused');
    expect(t.llm.calls).toHaveLength(0);
  });
});

const sse = (events: object[]) =>
  new Response(events.map((e) => `event: ${(e as { type: string }).type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), {
    headers: { 'content-type': 'text/event-stream' },
  });

const reply = (text: string) =>
  sse([
    {
      type: 'message_start',
      message: {
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: 'claude-sonnet-5-5',
        content: [],
        stop_reason: null,
        usage: { input_tokens: 11, output_tokens: 0 },
      },
    },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 7 } },
    { type: 'message_stop' },
  ]);

/** The real SDK against canned HTTP. No network. */
describe('adapter over the SDK', () => {
  const request = {
    model: 'claude-sonnet-5-5',
    system: ['s'],
    messages: [{ role: 'user' as const, text: 'x' }],
    maxTokens: 100,
    effort: 'low' as const,
    schema: z.object({ a: z.number() }),
  };
  const provider = (fetch: typeof globalThis.fetch) => createAnthropicProvider('test-key', { fetch });

  it('returns invalid JSON as text so the caller can repair it', async () => {
    const out = await provider(async () => reply('{"a": ')).complete(request, new AbortController().signal);
    expect(out).toMatchObject({ text: '{"a": ', stopReason: 'end', usage: { inputTokens: 11, outputTokens: 7 } });
  });

  it('sends fallbacks only for models that support them, and never retries by itself', async () => {
    const bodies: Record<string, unknown>[] = [];
    const p = provider(async (_url, init) => {
      bodies.push(JSON.parse(String(init!.body)));
      return reply('{}');
    });
    await p.complete(request, new AbortController().signal);
    await p.complete({ ...request, model: 'claude-opus-4-8' }, new AbortController().signal);
    expect(bodies[0]).toMatchObject({ fallbacks: 'default', stream: true });
    expect(bodies[1]).not.toHaveProperty('fallbacks');

    let hits = 0;
    const limited = provider(async () => (hits++, new Response('{}', { status: 429 })));
    await expect(limited.complete(request, new AbortController().signal)).rejects.toMatchObject({ kind: 'rate_limit' });
    expect(hits).toBe(1);
  });

  it('aborts the open request', async () => {
    const controller = new AbortController();
    let aborted = false;
    const p = provider(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => {
            aborted = true;
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );
    const pending = p.complete(request, controller.signal);
    setTimeout(() => controller.abort(new Error('stop')), 10);
    await expect(pending).rejects.toThrow('stop');
    expect(aborted).toBe(true);
  });
});
