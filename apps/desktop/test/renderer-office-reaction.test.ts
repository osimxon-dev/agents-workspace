import { describe, expect, it } from 'vitest';
import { agentStatus } from '@agentlounge/shared';
import { reactionFor } from '../src/renderer/office/reaction';

describe('office/reaction', () => {
  it('celebrates when a working turn ends in idle', () => {
    for (const s of ['thinking', 'typing', 'reading', 'running'] as const) expect(reactionFor(s, 'idle')).toBe('done');
  });
  it('warns on error, from any other status', () => {
    for (const s of agentStatus.options.filter((x) => x !== 'error')) expect(reactionFor(s, 'error')).toBe('error');
  });
  it('stays quiet otherwise: first sight, no change, waiting, start', () => {
    expect(reactionFor(undefined, 'idle')).toBeNull();
    expect(reactionFor('idle', 'idle')).toBeNull();
    expect(reactionFor('waiting_input', 'idle')).toBeNull();
    expect(reactionFor('starting', 'idle')).toBeNull();
    expect(reactionFor('idle', 'typing')).toBeNull();
  });
});
