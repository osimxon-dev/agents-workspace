import { describe, expect, it } from 'vitest';
import { MIN_FIT, allocate } from '../../src/orchestrator/allocate.js';

describe('allocate', () => {
  it('ignores bids below MIN_FIT or from unknown bots and falls back to recommendation or coordinator', () => {
    const result = allocate(
      [
        { id: 't1', recommendedBotId: 'b1' },
        { id: 't2', recommendedBotId: 'ghost' },
      ],
      [
        { botId: 'b2', taskId: 't1', fit: MIN_FIT - 0.01, reason: 'weak' },
        { botId: 'ghost', taskId: 't2', fit: 1, reason: 'not in room' },
      ],
      ['b1', 'b2', 'lead'],
      'lead',
    );
    expect(Object.fromEntries(result)).toEqual({ t1: 'b1', t2: 'lead' });
  });

  it('respects initialLoad when breaking equal-fit ties', () => {
    const result = allocate(
      [{ id: 't1' }, { id: 't2' }],
      [
        { botId: 'b1', taskId: 't1', fit: 0.7, reason: '' },
        { botId: 'b2', taskId: 't1', fit: 0.7, reason: '' },
        { botId: 'b1', taskId: 't2', fit: 0.7, reason: '' },
        { botId: 'b2', taskId: 't2', fit: 0.7, reason: '' },
      ],
      ['b1', 'b2', 'lead'],
      'lead',
      new Map([
        ['b1', 2],
        ['b2', 0],
      ]),
    );
    expect(result.get('t1')).toBe('b2');
    expect(result.get('t2')).toBe('b2');
  });

  it('accepts bids exactly at MIN_FIT and breaks equal fit+load ties by recommendedBotId', () => {
    const result = allocate(
      [{ id: 't1', recommendedBotId: 'b2' }],
      [
        { botId: 'b1', taskId: 't1', fit: MIN_FIT, reason: '' },
        { botId: 'b2', taskId: 't1', fit: MIN_FIT, reason: '' },
      ],
      ['b1', 'b2', 'lead'],
      'lead',
    );
    expect(result.get('t1')).toBe('b2');
  });
});
