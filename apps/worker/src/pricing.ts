import type { Usage } from './ports.js';

// USD per million tokens, which is the same number as micro-USD per token.
// Source: claude-api skill model table (cached 2026-11-03); cache write = 1.25 x input.
const PRICES: Record<string, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  // Server-side refusal fallback targets.
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5, cacheWrite: 6.25 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2, cacheWrite: 2.5 },
};
// Unknown model (env override): overestimate rather than under-bill.
const UNKNOWN = { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 };
const WEB_SEARCH_MICROS = 10_000; // $10 per 1000 searches

export function costMicros(model: string, usage: Usage): number {
  const p = PRICES[model] ?? UNKNOWN;
  return Math.round(
    usage.inputTokens * p.input +
      usage.outputTokens * p.output +
      usage.cacheReadTokens * p.cacheRead +
      usage.cacheWriteTokens * p.cacheWrite +
      usage.webSearches * WEB_SEARCH_MICROS,
  );
}

export const totalTokens = (u: Usage): number =>
  u.inputTokens + u.outputTokens + u.cacheReadTokens + u.cacheWriteTokens;
