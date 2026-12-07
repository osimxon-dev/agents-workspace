import { describe, expect, it } from 'vitest';
import { planProblem, planSchema } from '../../src/orchestrator/plan.js';

const bots = new Set(['bot-a', 'bot-b']);

describe('planSchema', () => {
  it('parses a valid plan array and rejects missing required task fields', () => {
    const valid = {
      tasks: [{ key: 't1', title: 'Setup', brief: 'init', acceptance: 'ok', dependsOn: [], botId: 'bot-a' }],
    };
    expect(planSchema.safeParse(valid).success).toBe(true);
    expect(planSchema.safeParse({ tasks: [{ key: 't1' }] }).success).toBe(false);
  });
});

describe('planProblem', () => {
  it('accepts a valid DAG and rejects empty, oversized, or duplicate-key plans', () => {
    const valid = [
      { key: 't1', title: 'First', dependsOn: [], botId: 'bot-a' },
      { key: 't2', title: 'Second', dependsOn: ['t1'], botId: 'bot-b' },
    ];
    expect(planProblem(valid, bots, 5)).toBeUndefined();
    expect(planProblem([], bots, 5)).toBe('the plan has no tasks');
    expect(planProblem(valid, bots, 1)).toBe('the plan has 2 tasks; the maximum is 1');
    expect(
      planProblem(
        [
          { key: 't1', title: 'A', dependsOn: [], botId: 'bot-a' },
          { key: 't1', title: 'B', dependsOn: [], botId: 'bot-b' },
        ],
        bots,
        5,
      ),
    ).toBe('task keys must be unique');
  });

  it('rejects blank titles, unknown botId, and missing dependency keys', () => {
    expect(planProblem([{ key: 't1', title: '   ', dependsOn: [], botId: 'bot-a' }], bots, 5)).toBe(
      'task t1 has no title',
    );
    expect(planProblem([{ key: 't1', title: 'Do', dependsOn: [], botId: 'unknown' }], bots, 5)).toBe(
      'task t1 names a bot that does not exist',
    );
    expect(planProblem([{ key: 't1', title: 'Do', dependsOn: ['missing'], botId: 'bot-a' }], bots, 5)).toBe(
      'task t1 depends on unknown task missing',
    );
  });

  it('detects self-cycles and multi-node dependency cycles', () => {
    expect(planProblem([{ key: 't1', title: 'Self', dependsOn: ['t1'], botId: 'bot-a' }], bots, 5)).toBe(
      'task dependencies contain a cycle',
    );
    expect(
      planProblem(
        [
          { key: 'a', title: 'A', dependsOn: ['b'], botId: 'bot-a' },
          { key: 'b', title: 'B', dependsOn: ['a'], botId: 'bot-b' },
        ],
        bots,
        5,
      ),
    ).toBe('task dependencies contain a cycle');
  });
});
