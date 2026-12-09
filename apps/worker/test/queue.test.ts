import { describe, expect, it } from 'vitest';
import { QUEUES } from '../src/queue.js';

describe('QUEUES', () => {
  it('defines distinct queue names for runs, control, and chat', () => {
    expect(QUEUES).toEqual({
      runs: 'teamhouse-runs',
      control: 'teamhouse-control',
      chat: 'teamhouse-chat',
    });
    expect(new Set(Object.values(QUEUES)).size).toBe(3);
  });
});
