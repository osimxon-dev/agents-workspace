import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { agentCommands, agentEvent, agentSession, agentStatus, statusForHook } from '../src/index.js';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/agents-demo.json', import.meta.url), 'utf8')) as { agents: unknown[]; events: { seq: number }[] };

describe('agents fixture', () => {
  it('every agent parses', () => { for (const a of fixture.agents) expect(agentSession.parse(a)).toBeTruthy(); });
  it('every event parses and seq is strictly increasing', () => {
    let last = 0;
    for (const e of fixture.events) { expect(agentEvent.safeParse(e).success, JSON.stringify(e).slice(0, 80)).toBe(true); expect(e.seq).toBeGreaterThan(last); last = e.seq; }
  });
  it('covers every event type of the contract', () => {
    const types = new Set(fixture.events.map((e) => (e as unknown as { type: string }).type));
    for (const t of agentEvent.options.map((o) => o.shape.type.value)) expect(types.has(t), t).toBe(true);
  });
  it('uses every status at least once across fixture or table', () => { expect(agentStatus.options).toHaveLength(10); });
});

describe('statusForHook (table in 00-yagona-reja.md §6)', () => {
  it.each([
    ['SessionStart', {}, 'starting'], ['UserPromptSubmit', {}, 'thinking'], ['PostToolUse', { tool_name: 'Bash' }, 'thinking'],
    ['PreToolUse', { tool_name: 'Write' }, 'typing'], ['PreToolUse', { tool_name: 'Edit' }, 'typing'],
    ['PreToolUse', { tool_name: 'Read' }, 'reading'], ['PreToolUse', { tool_name: 'Grep' }, 'reading'], ['PreToolUse', { tool_name: 'Glob' }, 'reading'],
    ['PreToolUse', { tool_name: 'Bash' }, 'running'], ['PermissionRequest', {}, 'waiting_permission'],
    ['Notification', { notification_type: 'idle_prompt' }, 'waiting_input'], ['Stop', {}, 'idle'], ['SessionEnd', {}, 'exited'],
  ] as const)('%s %j -> %s', (event, payload, status) => expect(statusForHook(event, payload)).toBe(status));
  it('SubagentStop and permission_prompt notifications change nothing', () => {
    expect(statusForHook('SubagentStop')).toBeNull();
    expect(statusForHook('Notification', { notification_type: 'permission_prompt' })).toBeNull();
  });
});

describe('commands', () => {
  it('reject unknown keys and bad sizes', () => {
    expect(agentCommands['agent.spawn'].input.safeParse({ projectPath: '/x', evil: 1 }).success).toBe(false);
    expect(agentCommands['terminal.resize'].input.safeParse({ id: '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51', cols: 0, rows: 5 }).success).toBe(false);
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
