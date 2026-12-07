import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildParams, createAnthropicProvider, toLlmError, toResponse } from '../../src/llm/anthropic.js';

describe('buildParams', () => {
  it('omits betas/fallbacks and tools for non-fallback models without tools', () => {
    const params = buildParams({
      model: 'claude-opus-4-8',
      system: ['only-one'],
      messages: [
        { role: 'user', text: 'hello' },
        { role: 'assistant', raw: [{ type: 'text', text: 'hi' }] },
        { role: 'tool', results: [{ id: 'c1', content: 'err', isError: true }] },
      ],
      maxTokens: 200,
      effort: 'high',
      tools: [{ name: 't1', description: 'd', inputSchema: { type: 'object' } }],
    });

    expect(params).not.toHaveProperty('betas');
    expect(params).not.toHaveProperty('fallbacks');
    expect(params.cache_control).toEqual({ type: 'ephemeral' });
    expect(params.tools).toEqual([
      { name: 't1', description: 'd', input_schema: { type: 'object' }, eager_input_streaming: true },
    ]);
    expect(params.messages).toEqual([
      { role: 'user', content: 'hello' },
      { role: 'assistant', content: [{ type: 'text', text: 'hi' }] },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'c1', content: 'err', is_error: true }] },
    ]);
  });

  it('adds server-side-fallback beta for opus-5-5 and sonnet-5-5 and optional schema', () => {
    const params = buildParams({
      model: 'claude-opus-5-5',
      system: ['base', 'extra'],
      messages: [{ role: 'user', text: 'go' }],
      maxTokens: 500,
      effort: 'medium',
      schema: z.object({ ok: z.boolean() }),
    });
    expect(params.betas).toEqual(['server-side-fallback-2026-07-01']);
    expect(params.fallbacks).toBe('default');
    expect(params.system).toEqual([
      { type: 'text', text: 'base', cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'extra' },
    ]);
    expect(params.output_config?.format?.type).toBe('json_schema');
  });
});

describe('toResponse', () => {
  it('extracts text, toolCalls, stopReason mapping, and fallback iteration usage totals', () => {
    const msg = {
      id: 'm1',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-5',
      stop_reason: 'model_context_window_exceeded',
      stop_sequence: null,
      content: [
        { type: 'thinking', thinking: 'hmm', signature: 'sig' },
        { type: 'text', text: 'part1 ' },
        { type: 'text', text: 'part2' },
        { type: 'tool_use', id: 'tu_1', name: 'write_artifact', input: { name: 'a.txt' } },
      ],
      usage: {
        input_tokens: 10,
        output_tokens: 20,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
        server_tool_use: { web_search_requests: 3 },
        iterations: [
          {
            type: 'message',
            input_tokens: 100,
            output_tokens: 5,
            cache_read_input_tokens: 20,
            cache_creation_input_tokens: 10,
          },
          {
            type: 'fallback_message',
            input_tokens: 10,
            output_tokens: 20,
            cache_read_input_tokens: 5,
            cache_creation_input_tokens: 0,
          },
        ],
      },
    } as unknown as Parameters<typeof toResponse>[0];

    const res = toResponse(msg);
    expect(res.text).toBe('part1 part2');
    expect(res.toolCalls).toEqual([{ id: 'tu_1', name: 'write_artifact', input: { name: 'a.txt' } }]);
    expect(res.stopReason).toBe('max_tokens');
    expect(res.usage).toEqual({
      inputTokens: 110,
      outputTokens: 25,
      cacheReadTokens: 25,
      cacheWriteTokens: 10,
      webSearches: 3,
    });
  });

  it('maps pause_turn, refusal, tool_use, and default end stop reasons', () => {
    const mk = (stop_reason: string | null) =>
      toResponse({
        content: [],
        stop_reason,
        model: 'm',
        usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: null, cache_creation_input_tokens: null },
      } as unknown as Parameters<typeof toResponse>[0]);

    expect(mk('pause_turn').stopReason).toBe('pause');
    expect(mk('refusal').stopReason).toBe('refusal');
    expect(mk('tool_use').stopReason).toBe('tool_use');
    expect(mk('end_turn').stopReason).toBe('end');
    expect(mk(null).stopReason).toBe('end');
  });
});

describe('toLlmError and createAnthropicProvider', () => {
  it('classifies connection, 403, 500, stream-no-status, and unknown errors without leaking details', () => {
    const connErr = new Anthropic.APIConnectionError({ message: 'secret host down' });
    expect(toLlmError(connErr)).toMatchObject({
      kind: 'network',
      message: 'connection failed',
      options: { retryable: true },
    });

    const forbidden = Anthropic.APIError.generate(403, {}, 'secret key info', new Headers());
    expect(toLlmError(forbidden)).toMatchObject({ kind: 'auth', message: 'HTTP 403' });

    const serverErr = Anthropic.APIError.generate(500, {}, 'upstream fail', new Headers({ 'retry-after': '2' }));
    expect(toLlmError(serverErr)).toMatchObject({
      kind: 'server',
      message: 'HTTP 500',
      options: { retryable: true, retryAfterMs: 2000 },
    });

    const noStatus = new Anthropic.APIError(undefined, {}, 'overloaded', new Headers());
    expect(toLlmError(noStatus)).toMatchObject({
      kind: 'server',
      message: 'HTTP stream',
      options: { retryable: true },
    });

    const unknown = new Error('raw socket error with token');
    expect(toLlmError(unknown)).toMatchObject({
      kind: 'network',
      message: 'stream failed',
      options: { retryable: true },
    });
  });

  it('rethrows abort reason when aborted and converts mocked HTTP 401 to LlmError', async () => {
    const provider = createAnthropicProvider('test-key-not-real', {
      fetch: async () =>
        new Response(JSON.stringify({ error: { type: 'authentication_error', message: 'invalid' } }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
    });

    await expect(
      provider.complete(
        {
          model: 'claude-sonnet-5-5',
          system: ['s'],
          messages: [{ role: 'user', text: 'hi' }],
          maxTokens: 50,
          effort: 'low',
        },
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ kind: 'auth' });

    const ac = new AbortController();
    ac.abort(new Error('user cancelled'));
    await expect(
      provider.complete(
        {
          model: 'claude-sonnet-5-5',
          system: ['s'],
          messages: [{ role: 'user', text: 'hi' }],
          maxTokens: 50,
          effort: 'low',
        },
        ac.signal,
      ),
    ).rejects.toThrow('user cancelled');
  });
});
