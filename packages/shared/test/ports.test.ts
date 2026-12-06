import { describe, expect, it } from 'vitest';
import { LlmError } from '../src/ports.js';

describe('LlmError', () => {
  it('preserves kind, message, name, and Error prototype with default options', () => {
    const err = new LlmError('rate_limit', 'slow down');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('LlmError');
    expect(err.kind).toBe('rate_limit');
    expect(err.message).toBe('slow down');
    expect(err.options).toEqual({});
  });

  it('stores optional retry metadata and usage details', () => {
    const usage = { inputTokens: 10, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, webSearches: 0 };
    const err = new LlmError('server', 'upstream 503', {
      retryable: true,
      retryAfterMs: 1500,
      model: 'claude-sonnet',
      usage,
    });
    expect(err.options.retryable).toBe(true);
    expect(err.options.retryAfterMs).toBe(1500);
    expect(err.options.model).toBe('claude-sonnet');
    expect(err.options.usage).toEqual(usage);
  });

  it('supports non-retryable auth and invalid_output error kinds', () => {
    const authErr = new LlmError('auth', 'bad key', { retryable: false });
    const outErr = new LlmError('invalid_output', 'malformed json');
    expect(authErr.kind).toBe('auth');
    expect(authErr.options.retryable).toBe(false);
    expect(outErr.kind).toBe('invalid_output');
  });
});
