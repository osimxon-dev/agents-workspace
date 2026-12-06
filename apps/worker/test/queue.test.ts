import { describe, expect, it } from 'vitest';
import { QUEUES } from '../src/queue.js';

describe('QUEUES', () => {
  it('defines distinct queue names for runs, control, and chat', () => {
    expect(QUEUES).toEqual({
      runs: 'agentlounge-runs',
      control: 'agentlounge-control',
      chat: 'agentlounge-chat',
    });
    expect(new Set(Object.values(QUEUES)).size).toBe(3);
  });
});
