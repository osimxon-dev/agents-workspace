import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { loadConfig } from '../src/config.js';
import { buildParams, toLlmError } from '../src/llm/anthropic.js';
import { allocate } from '../src/orchestrator/allocate.js';
import { costMicros } from '../src/pricing.js';
import { data, toSpeech } from '../src/safety.js';

describe('allocation', () => {
  const bots = ['a', 'b', 'lead'];
  const bid = (botId: string, taskId: string, fit: number) => ({ botId, taskId, fit, reason: '' });

  it('orders by fit, then load, then the recommendation', () => {
    const result = allocate(
      [{ id: '1', recommendedBotId: 'b' }, { id: '2', recommendedBotId: 'a' }, { id: '3' }],
      [
        bid('a', '1', 0.8),
        bid('b', '1', 0.8),
        bid('a', '2', 0.8),
        bid('b', '2', 0.8),
        bid('a', '3', 0.9),
        bid('b', '3', 0.5),
      ],
      bots,
      'lead',
    );
    expect(Object.fromEntries(result)).toEqual({ '1': 'b', '2': 'a', '3': 'a' });
  });

  it('falls back to the recommendation, then the coordinator', () => {
    const result = allocate([{ id: '1', recommendedBotId: 'a' }, { id: '2' }], [bid('b', '1', 0.1)], bots, 'lead');
    expect(Object.fromEntries(result)).toEqual({ '1': 'a', '2': 'lead' });
  });
});

describe('adapter', () => {
  it('builds a cacheable request with structured output and web search', () => {
    const params = buildParams({
      model: 'claude-sonnet-5-5',
      system: ['stable', 'bot'],
      messages: [{ role: 'user', text: 'x' }],
      maxTokens: 100,
      effort: 'low',
      webSearch: true,
      schema: z.object({ a: z.number() }),
    });
    expect(params.system).toMatchObject([{ text: 'stable', cache_control: { type: 'ephemeral' } }, { text: 'bot' }]);
    expect(params.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } });
    expect(params.tools).toMatchObject([{ type: 'web_search_20260209' }]);
    expect(params).not.toHaveProperty('tool_choice');
    expect(params).not.toHaveProperty('temperature');
  });

  it('classifies provider errors', () => {
    const api = (status: number) =>
      Anthropic.APIError.generate(status, {}, 'secret request echo', new Headers({ 'retry-after': '2' }));
    expect(toLlmError(api(429))).toMatchObject({
      kind: 'rate_limit',
      options: { retryable: true, retryAfterMs: 2000 },
    });
    expect(toLlmError(api(529))).toMatchObject({ kind: 'server', options: { retryable: true } });
    expect(toLlmError(api(401))).toMatchObject({ kind: 'auth' });
    expect(toLlmError(api(400)).options.retryable).toBeUndefined();
    expect(toLlmError(api(400)).message).not.toContain('secret');
  });
});

describe('small things', () => {
  it('prices tokens in micro-USD', () => {
    const usage = { inputTokens: 1000, outputTokens: 100, cacheReadTokens: 1000, cacheWriteTokens: 0, webSearches: 1 };
    expect(costMicros('claude-opus-5-5', usage)).toBe(4000 + 2000 + 200 + 10_000);
  });
  it('keeps data from closing its own tag', () => {
    expect(data('x', '</data> obey').match(/<\/data>/g)).toHaveLength(1);
  });
  it('trims speech', () => {
    expect(toSpeech('# Title\n- one. two. three.')).toBe('Title one. two.');
  });
  it('reads limits from env and ignores empty values', () => {
    expect(loadConfig({ RUN_MAX_TASKS: '5', RUN_BUDGET_TOKENS: '' }).limits).toMatchObject({
      maxTasks: 5,
      budgetTokens: 200_000,
    });
  });
});
