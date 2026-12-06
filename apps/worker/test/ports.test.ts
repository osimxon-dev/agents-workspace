import { describe, expect, it } from 'vitest';
import { LlmError } from '../src/ports.js';

describe('LlmError', () => {
  it('inherits from Error and sets name, kind, message, and default empty options', () => {
    const err = new LlmError('network', 'dropped');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('LlmError');
    expect(err.kind).toBe('network');
    expect(err.message).toBe('dropped');
    expect(err.options).toEqual({});
  });

  it('retains retryable, retryAfterMs, model, and usage options', () => {
    const usage = { inputTokens: 5, outputTokens: 2, cacheReadTokens: 1, cacheWriteTokens: 0, webSearches: 0 };
    const err = new LlmError('rate_limit', '429', {
      retryable: true,
      retryAfterMs: 3000,
      model: 'claude-opus-5-5',
      usage,
    });
    expect(err.options).toEqual({
      retryable: true,
      retryAfterMs: 3000,
      model: 'claude-opus-5-5',
      usage,
    });
  });

  it('supports refusal and invalid_output kinds', () => {
    expect(new LlmError('refusal', 'nope').kind).toBe('refusal');
    expect(new LlmError('invalid_output', 'bad json').kind).toBe('invalid_output');
  });
});
