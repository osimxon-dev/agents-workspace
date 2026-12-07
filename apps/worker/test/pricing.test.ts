import { describe, expect, it } from 'vitest';
import { costMicros, totalTokens } from '../src/pricing.js';

describe('costMicros', () => {
  const usage = {
    inputTokens: 100,
    outputTokens: 50,
    cacheReadTokens: 200,
    cacheWriteTokens: 40,
    webSearches: 2,
  };

  it('computes exact micro-USD costs for known models', () => {
    expect(costMicros('claude-opus-5-5', usage)).toBe(Math.round(100 * 4 + 50 * 20 + 200 * 0.2 + 40 * 5 + 2 * 10_000));
    expect(costMicros('claude-sonnet-5-5', usage)).toBe(
      Math.round(100 * 2 + 50 * 10 + 200 * 0.1 + 40 * 2.5 + 2 * 10_000),
    );
    expect(costMicros('claude-opus-4-8', usage)).toBe(
      Math.round(100 * 5 + 50 * 25 + 200 * 0.5 + 40 * 6.25 + 2 * 10_000),
    );
    expect(costMicros('claude-sonnet-5', usage)).toBe(
      Math.round(100 * 2 + 50 * 10 + 200 * 0.2 + 40 * 2.5 + 2 * 10_000),
    );
  });

  it('falls back to conservative unknown-model pricing and rounds fractional micros', () => {
    expect(
      costMicros('custom-model', {
        inputTokens: 10,
        outputTokens: 2,
        cacheReadTokens: 1,
        cacheWriteTokens: 1,
        webSearches: 0,
      }),
    ).toBe(Math.round(10 * 10 + 2 * 50 + 1 * 1 + 1 * 12.5));
  });
});

describe('totalTokens', () => {
  it('sums input, output, cacheRead, and cacheWrite while excluding webSearches', () => {
    expect(
      totalTokens({
        inputTokens: 100,
        outputTokens: 50,
        cacheReadTokens: 30,
        cacheWriteTokens: 20,
        webSearches: 9,
      }),
    ).toBe(200);
  });
});
