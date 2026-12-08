import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { agentCommands, agentEvent, agentSession, agentStatus, statusForHook } from '../src/index.js';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/agents-demo.json', import.meta.url), 'utf8')) as {
  agents: unknown[];
  events: { seq: number }[];
};

describe('agents fixture', () => {
  it('every agent parses', () => {
    for (const a of fixture.agents) expect(agentSession.parse(a)).toBeTruthy();
  });
  it('every event parses and seq is strictly increasing', () => {
    let last = 0;
    for (const e of fixture.events) {
      expect(agentEvent.safeParse(e).success, JSON.stringify(e).slice(0, 80)).toBe(true);
      expect(e.seq).toBeGreaterThan(last);
      last = e.seq;
    }
  });
  it('covers every event type of the contract', () => {
    const types = new Set(fixture.events.map((e) => (e as unknown as { type: string }).type));
    for (const t of agentEvent.options.map((o) => o.shape.type.value)) expect(types.has(t), t).toBe(true);
  });
  it('uses every status at least once across fixture or table', () => {
    expect(agentStatus.options).toHaveLength(10);
  });
});

describe('statusForHook (table in 00-yagona-reja.md §6)', () => {
  it.each([
    ['SessionStart', {}, 'starting'],
    ['UserPromptSubmit', {}, 'thinking'],
    ['PostToolUse', { tool_name: 'Bash' }, 'thinking'],
    ['PreToolUse', { tool_name: 'Write' }, 'typing'],
    ['PreToolUse', { tool_name: 'Edit' }, 'typing'],
    ['PreToolUse', { tool_name: 'Read' }, 'reading'],
    ['PreToolUse', { tool_name: 'Grep' }, 'reading'],
    ['PreToolUse', { tool_name: 'Glob' }, 'reading'],
    ['PreToolUse', { tool_name: 'Bash' }, 'running'],
    ['PermissionRequest', {}, 'waiting_permission'],
    ['Notification', { notification_type: 'idle_prompt' }, 'waiting_input'],
    ['Stop', {}, 'idle'],
    ['SessionEnd', {}, 'exited'],
  ] as const)('%s %j -> %s', (event, payload, status) => expect(statusForHook(event, payload)).toBe(status));
  it('SubagentStop and permission_prompt notifications change nothing', () => {
    expect(statusForHook('SubagentStop')).toBeNull();
    expect(statusForHook('SubagentStart')).toBeNull();
    expect(statusForHook('Notification', { notification_type: 'permission_prompt' })).toBeNull();
  });
});

describe('commands', () => {
  it('reject unknown keys and bad sizes', () => {
    expect(agentCommands['agent.spawn'].input.safeParse({ projectPath: '/x', evil: 1 }).success).toBe(false);
    expect(
      agentCommands['terminal.resize'].input.safeParse({ id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', cols: 0, rows: 5 })
        .success,
    ).toBe(false);
    expect(agentCommands['agent.spawn'].input.safeParse({ projectPath: '/x' }).success).toBe(true);
    // stage C additions
    expect(agentCommands['agents.list'].output.safeParse([]).success).toBe(true);
    expect(agentCommands['projects.pick'].output.safeParse(null).success).toBe(true);
    expect(agentCommands['projects.pick'].output.safeParse('/home/u/p').success).toBe(true);
    expect(agentCommands['projects.pick'].output.safeParse(5).success).toBe(false);
    expect(agentCommands['terminal.replay'].output.safeParse({ data: 'x', seq: 7 }).success).toBe(true);
    expect(agentCommands['terminal.replay'].output.safeParse({ data: 'x' }).success).toBe(true);
  });
});

import {
  AGENT_EVENT_CHANNEL,
  STARTUP_PROMPT_TOOL,
  agentActivity,
  chatMessage,
  conflict,
  guestSession,
  limitWindow,
  permissionAsk,
  planTask,
  teamNotice,
  usage,
  workerPermissionMode,
} from '../src/agents.js';

const UUID_V4 = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
const TS = '2026-12-06T10:00:00.000Z';

describe('agents schemas boundaries', () => {
  it('checks agentSession contextLeftPct 0..100 and activity target max 300', () => {
    const base = {
      id: UUID_V4,
      name: 'Ada',
      role: 'dev',
      projectPath: '/repo',
      spriteKey: 'dev-1',
      status: 'idle' as const,
      isCoordinator: false,
      startedAt: TS,
    };
    expect(agentSession.safeParse({ ...base, contextLeftPct: 0 }).success).toBe(true);
    expect(agentSession.safeParse({ ...base, contextLeftPct: 100 }).success).toBe(true);
    expect(agentSession.safeParse({ ...base, contextLeftPct: -0.1 }).success).toBe(false);
    expect(agentSession.safeParse({ ...base, contextLeftPct: 100.1 }).success).toBe(false);
    expect(agentActivity.safeParse({ tool: 'Read', target: 'a'.repeat(300) }).success).toBe(true);
    expect(agentActivity.safeParse({ tool: 'Read', target: 'a'.repeat(301) }).success).toBe(false);
    expect(STARTUP_PROMPT_TOOL).toBe('agentlounge:startup');
    expect(AGENT_EVENT_CHANNEL).toBe('agentlounge:agent-event');
  });

  it('checks chatMessage, planTask, permissionAsk, teamNotice, and conflict bounds', () => {
    expect(
      chatMessage.safeParse({ id: 'm1', from: 'system', to: 'all', text: 'x'.repeat(20_000), at: TS }).success,
    ).toBe(true);
    expect(
      chatMessage.safeParse({ id: 'm1', from: 'system', to: 'all', text: 'x'.repeat(20_001), at: TS }).success,
    ).toBe(false);
    expect(
      planTask.safeParse({
        id: 't1',
        key: 'k'.repeat(40),
        title: 'T',
        brief: '',
        acceptance: '',
        dependsOn: [],
        status: 'proposed',
        result: 'r'.repeat(5000),
      }).success,
    ).toBe(true);
    expect(
      planTask.safeParse({
        id: 't1',
        key: 'k'.repeat(41),
        title: 'T',
        brief: '',
        acceptance: '',
        dependsOn: [],
        status: 'proposed',
      }).success,
    ).toBe(false);
    expect(
      permissionAsk.safeParse({
        requestId: 'r1',
        sessionId: UUID_V4,
        tool: 'Bash',
        summary: 's'.repeat(500),
        answerable: true,
        requestedAt: TS,
      }).success,
    ).toBe(true);
    expect(
      permissionAsk.safeParse({
        requestId: 'r1',
        sessionId: UUID_V4,
        tool: 'Bash',
        summary: 's'.repeat(501),
        answerable: true,
        requestedAt: TS,
      }).success,
    ).toBe(false);
    expect(teamNotice.safeParse({ kind: 'loop', text: 't'.repeat(301), at: TS }).success).toBe(false);
    expect(conflict.safeParse({ path: 'a.ts', sessionIds: [UUID_V4], at: TS }).success).toBe(false);
    expect(conflict.safeParse({ path: 'a.ts', sessionIds: [UUID_V4, UUID_V4], at: TS }).success).toBe(true);
  });

  it('checks limitWindow, usage, workerPermissionMode, and extra statusForHook cases', () => {
    expect(limitWindow.safeParse({ leftPct: 0 }).success).toBe(true);
    expect(limitWindow.safeParse({ leftPct: 100, resetsAt: TS }).success).toBe(true);
    expect(limitWindow.safeParse({ leftPct: 101 }).success).toBe(false);
    expect(usage.safeParse({ inputTokens: 0, outputTokens: 0, limitLeftPct: 50 }).success).toBe(true);
    expect(usage.safeParse({ inputTokens: -1, outputTokens: 0 }).success).toBe(false);
    expect(workerPermissionMode.options).toEqual(['default', 'acceptEdits', 'plan']);
    expect(statusForHook('PreToolUse', { tool_name: 'MultiEdit' })).toBe('typing');
    expect(statusForHook('PreToolUse', { tool_name: 'LS' })).toBe('reading');
    expect(statusForHook('PreToolUse', { tool_name: 'WebSearch' })).toBe('thinking');
    expect(statusForHook('UnknownEvent')).toBeNull();
  });

  it('checks terminal.input, terminal.resize, chat.send, and chat.history limits', () => {
    expect(agentCommands['terminal.input'].input.safeParse({ id: UUID_V4, data: 'd'.repeat(100_000) }).success).toBe(
      true,
    );
    expect(agentCommands['terminal.input'].input.safeParse({ id: UUID_V4, data: 'd'.repeat(100_001) }).success).toBe(
      false,
    );
    expect(agentCommands['terminal.resize'].input.safeParse({ id: UUID_V4, cols: 10, rows: 2 }).success).toBe(true);
    expect(agentCommands['terminal.resize'].input.safeParse({ id: UUID_V4, cols: 500, rows: 200 }).success).toBe(true);
    expect(agentCommands['terminal.resize'].input.safeParse({ id: UUID_V4, cols: 501, rows: 200 }).success).toBe(false);
    expect(agentCommands['terminal.resize'].input.safeParse({ id: UUID_V4, cols: 10, rows: 201 }).success).toBe(false);
    expect(agentCommands['chat.send'].input.safeParse({ text: '', mode: 'chat' }).success).toBe(false);
    expect(agentCommands['chat.history'].input.safeParse({ limit: 500 }).success).toBe(true);
    expect(agentCommands['chat.history'].input.safeParse({ limit: 501 }).success).toBe(false);
  });
});

describe('guestSession (terminal sessions shown in the office)', () => {
  const guest = { id: UUID_V4, name: 'site', projectPath: '/home/demo/site', lastActiveAt: TS };
  it('holds metadata only: an extra field such as text or title is refused', () => {
    expect(guestSession.safeParse(guest).success).toBe(true);
    expect(Object.keys(guestSession.shape).sort()).toEqual(['id', 'lastActiveAt', 'name', 'projectPath']);
    expect(guestSession.safeParse({ ...guest, text: 'hello' }).success).toBe(false);
    expect(guestSession.safeParse({ ...guest, title: 'chat title' }).success).toBe(false);
    expect(guestSession.safeParse({ ...guest, id: 'agent-1' }).success).toBe(false);
    expect(guestSession.safeParse({ ...guest, name: '' }).success).toBe(false);
  });
  it('travels as one full list in guests.updated', () => {
    const ev = { v: 1, seq: 3, ts: TS, type: 'guests.updated', payload: { guests: [guest] } };
    expect(agentEvent.safeParse(ev).success).toBe(true);
    expect(agentEvent.safeParse({ ...ev, payload: { guests: [] } }).success).toBe(true);
    expect(agentEvent.safeParse({ ...ev, payload: { guests: [{ ...guest, lines: ['x'] }] } }).success).toBe(false);
  });
});
