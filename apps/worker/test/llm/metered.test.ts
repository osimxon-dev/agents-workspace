import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  BudgetExceeded, MAX_OUTPUT_TOKENS, createMeteredLlm, estimateTokens, moreRoom, raceAbort,
} from '../../src/llm/metered.js';
import { LlmError, type LlmProvider, type LlmRequest, type LlmResponse } from '../../src/ports.js';
import { room, team } from '../../src/testing/fixtures.js';
import { createMemoryStore } from '../../src/testing/memoryStore.js';
import { testConfig } from '../harness.js';

const baseReq: LlmRequest = {
  model: 'claude-sonnet-5-5',
  system: ['sys'],
  messages: [{ role: 'user', text: 'hello' }],
  maxTokens: 1000,
  effort: 'low',
};

const baseUsage = { inputTokens: 10, outputTokens: 5, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0 };

const okResp = (over: Partial<LlmResponse> = {}): LlmResponse => ({
  text: '{"ok":true}',
  toolCalls: [],
  stopReason: 'end',
  model: 'claude-sonnet-5-5',
  usage: baseUsage,
  raw: [],
  ...over,
});

describe('metered pure helpers', () => {
  it('estimates tokens pessimistically including webSearch allowance', () => {
    const plain = estimateTokens(baseReq);
    const withSearch = estimateTokens({ ...baseReq, webSearch: true });
    expect(plain).toBeGreaterThan(1000);
    expect(withSearch - plain).toBe(40_000);
  });

  it('doubles maxTokens up to MAX_OUTPUT_TOKENS in moreRoom', () => {
    expect(moreRoom(1000)).toBe(2000);
    expect(moreRoom(20_000)).toBe(MAX_OUTPUT_TOKENS);
    expect(moreRoom(40_000)).toBe(40_000);
  });

  it('raceAbort rejects immediately if already aborted or when aborted mid-flight', async () => {
    const already = new AbortController();
    already.abort(new Error('pre-aborted'));
    await expect(raceAbort(new Promise(() => {}), already.signal)).rejects.toThrow('pre-aborted');

    const mid = new AbortController();
    const pending = raceAbort(new Promise<number>(() => {}), mid.signal);
    mid.abort(new Error('aborted-mid'));
    await expect(pending).rejects.toThrow('aborted-mid');
  });
});

describe('createMeteredLlm', () => {
  const meta = { userId: room.ownerId, roomId: room.id, botId: 'bot-lead' };

  it('retries retryable LlmErrors, converts refusal stopReason, and settles partial usage on failure', async () => {
    const bots = team();
    const db = createMemoryStore({ room, bots });
    const run = db.addCommand('work', { budgetTokens: 100_000 });
    let calls = 0;
    const provider: LlmProvider = {
      async complete() {
        calls++;
        if (calls === 1) {
          throw new LlmError('server', '503', {
            retryable: true,
            usage: { inputTokens: 20, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0 },
          });
        }
        return okResp({ text: 'done' });
      },
    };
    const llm = createMeteredLlm({ store: db.store, provider, config: testConfig(), scope: { runId: run.id } });
    const res = await llm.complete(baseReq, new AbortController().signal, { ...meta, runId: run.id });

    expect(calls).toBe(2);
    expect(res.text).toBe('done');
    expect(db.runs.get(run.id)!.usedTokens).toBe(35);

    const refusalLlm = createMeteredLlm({
      store: db.store,
      provider: { async complete() { return okResp({ stopReason: 'refusal' }); } },
      config: testConfig(),
      scope: { runId: run.id },
    });
    await expect(refusalLlm.complete(baseReq, new AbortController().signal, meta)).rejects.toMatchObject({ kind: 'refusal' });
  });

  it('throws BudgetExceeded when reservation fails with nothing in flight', async () => {
    const db = createMemoryStore({ room, bots: team() });
    const run = db.addCommand('tiny', { budgetTokens: 10 });
    const llm = createMeteredLlm({
      store: db.store,
      provider: { async complete() { return okResp(); } },
      config: testConfig(),
      scope: { runId: run.id },
    });
    await expect(llm.complete(baseReq, new AbortController().signal, { ...meta, runId: run.id })).rejects.toBeInstanceOf(BudgetExceeded);
  });

  it('repairs invalid JSON / check failure once and throws invalid_output after two bad replies', async () => {
    const db = createMemoryStore({ room, bots: team() });
    const run = db.addCommand('json', { budgetTokens: 100_000 });
    const seenMaxTokens: number[] = [];
    let turn = 0;
    const provider: LlmProvider = {
      async complete(req) {
        seenMaxTokens.push(req.maxTokens);
        turn++;
        if (turn === 1) return okResp({ stopReason: 'max_tokens', text: '{' });
        return okResp({ text: JSON.stringify({ n: 5 }) });
      },
    };
    const llm = createMeteredLlm({ store: db.store, provider, config: testConfig(), scope: { runId: run.id } });
    const parsed = await llm.json(baseReq, z.object({ n: z.number() }), new AbortController().signal, meta);
    expect(parsed).toEqual({ n: 5 });
    expect(seenMaxTokens).toEqual([1000, 2000]);

    const alwaysBad = createMeteredLlm({
      store: db.store,
      provider: { async complete() { return okResp({ text: JSON.stringify({ n: -1 }) }); } },
      config: testConfig(),
      scope: { runId: run.id },
    });
    await expect(
      alwaysBad.json(baseReq, z.object({ n: z.number() }), new AbortController().signal, meta, (v) => (v.n < 0 ? 'must be non-negative' : undefined)),
    ).rejects.toMatchObject({ kind: 'invalid_output', message: 'must be non-negative' });
  });
});
