import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

describe('loadConfig', () => {
  it('returns documented defaults when env is empty', () => {
    const cfg = loadConfig({});
    expect(cfg.coordinatorModel).toBe('claude-opus-5-5');
    expect(cfg.workerModel).toBe('claude-sonnet-5-5');
    expect(cfg.limits).toEqual({
      maxTasks: 12,
      maxBotMessages: 40,
      maxQuestionDepth: 4,
      maxParallel: 4,
      budgetTokens: 200_000,
      maxActiveMs: 15 * 60_000,
      maxAttempts: 3,
      maxToolTurns: 10,
      maxRetries: 3,
    });
    expect(cfg.retryBaseMs).toBe(1000);
    expect(cfg.watchdogMs).toBe(500);
  });

  it('coerces numeric env overrides and converts minutes to ms', () => {
    const cfg = loadConfig({
      MODEL_COORDINATOR: 'custom-coord',
      MODEL_WORKER: 'custom-worker',
      RUN_MAX_TASKS: '8',
      RUN_MAX_BOT_MESSAGES: '25',
      RUN_MAX_QUESTION_DEPTH: '2',
      RUN_MAX_PARALLEL: '3',
      RUN_BUDGET_TOKENS: '50000',
      RUN_MAX_MINUTES: '10',
    });
    expect(cfg.coordinatorModel).toBe('custom-coord');
    expect(cfg.workerModel).toBe('custom-worker');
    expect(cfg.limits.maxTasks).toBe(8);
    expect(cfg.limits.maxBotMessages).toBe(25);
    expect(cfg.limits.maxQuestionDepth).toBe(2);
    expect(cfg.limits.maxParallel).toBe(3);
    expect(cfg.limits.budgetTokens).toBe(50_000);
    expect(cfg.limits.maxActiveMs).toBe(10 * 60_000);
  });

  it('ignores empty strings and rejects non-positive or non-integer limits', () => {
    const cfg = loadConfig({ MODEL_COORDINATOR: '', RUN_MAX_TASKS: '' });
    expect(cfg.coordinatorModel).toBe('claude-opus-5-5');
    expect(cfg.limits.maxTasks).toBe(12);
    expect(() => loadConfig({ RUN_MAX_TASKS: '0' })).toThrow();
    expect(() => loadConfig({ RUN_MAX_PARALLEL: '-2' })).toThrow();
    expect(() => loadConfig({ RUN_BUDGET_TOKENS: 'abc' })).toThrow();
  });
});
