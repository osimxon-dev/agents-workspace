import { describe, expect, it } from 'vitest';
import { agentStatus, type AgentStatus } from '@agentlounge/shared';
import { behaviorFor, isGone, monitorOn, summarize } from '../src/behavior.js';

describe('behaviorFor', () => {
  it('assigns bubbles only to thinking, running, waiting_permission, waiting_input, and error', () => {
    const withBubble = agentStatus.options.filter((s) => behaviorFor(s).bubble !== null);
    expect(withBubble).toEqual(['thinking', 'running', 'waiting_permission', 'waiting_input', 'error']);
  });

  it('keeps working and needsUser mutually exclusive across all statuses', () => {
    for (const status of agentStatus.options) {
      const b = behaviorFor(status);
      expect(b.working && b.needsUser, status).toBe(false);
    }
  });

  it('marks animated false for idle, waiting states, and error', () => {
    const staticStatuses: AgentStatus[] = ['waiting_permission', 'waiting_input', 'idle', 'error'];
    for (const status of agentStatus.options) {
      expect(behaviorFor(status).animated, status).toBe(!staticStatuses.includes(status));
    }
  });
});

describe('isGone, monitorOn, and summarize', () => {
  it('only exited counts as gone', () => {
    for (const status of agentStatus.options) {
      expect(isGone(status), status).toBe(status === 'exited');
    }
  });

  it('keeps monitor off for starting, idle, and exited', () => {
    expect(monitorOn('starting')).toBe(false);
    expect(monitorOn('idle')).toBe(false);
    expect(monitorOn('exited')).toBe(false);
    expect(monitorOn('error')).toBe(true);
    expect(monitorOn('running')).toBe(true);
  });

  it('summarizes empty lists and mixed teams accurately', () => {
    expect(summarize([])).toEqual({ total: 0, working: 0, waiting: 0 });
    expect(
      summarize([
        { status: 'starting' },
        { status: 'typing' },
        { status: 'reading' },
        { status: 'waiting_input' },
        { status: 'error' },
        { status: 'exited' },
      ]),
    ).toEqual({ total: 5, working: 2, waiting: 2 });
  });
});
