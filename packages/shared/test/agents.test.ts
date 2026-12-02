import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { agentCommands, agentEvent, agentSession, statusForHook } from '../src/index.js';

describe('agents contract', () => {
  it('the demo fixture parses as AgentSession[]', () => {
    const raw = JSON.parse(readFileSync(new URL('../fixtures/agents-demo.json', import.meta.url), 'utf8'));
    for (const a of raw.agents) expect(agentSession.safeParse(a).success, a.name).toBe(true);
    expect(raw.agents.some((a: { parentId?: string }) => a.parentId)).toBe(true);
  });

  it.each([
    [{ hook_event_name: 'SessionStart' }, 'starting'],
    [{ hook_event_name: 'UserPromptSubmit' }, 'thinking'],
    [{ hook_event_name: 'PostToolUse', tool_name: 'Write' }, 'thinking'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Edit' }, 'typing'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Write' }, 'typing'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Read' }, 'reading'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Grep' }, 'reading'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Glob' }, 'reading'],
    [{ hook_event_name: 'PreToolUse', tool_name: 'Bash' }, 'running'],
    [{ hook_event_name: 'PermissionRequest', tool_name: 'Bash' }, 'waiting_permission'],
    [{ hook_event_name: 'Notification', notification_type: 'idle_prompt' }, 'waiting_input'],
    [{ hook_event_name: 'Stop' }, 'idle'],
    [{ hook_event_name: 'SessionEnd' }, 'exited'],
  ] as const)('maps %j to %s', (input, status) => {
    expect(statusForHook(input)).toBe(status);
  });

  it('SubagentStop and permission_prompt notifications never change status', () => {
    expect(statusForHook({ hook_event_name: 'SubagentStop' })).toBeUndefined();
    expect(statusForHook({ hook_event_name: 'Notification', notification_type: 'permission_prompt' })).toBeUndefined();
  });

  it('validates events and rejects junk commands', () => {
    const snap = { v: 1, type: 'agents.snapshot', seq: 0, ts: '2026-12-02T10:00:00.000Z', payload: { agents: [] } };
    expect(agentEvent.safeParse(snap).success).toBe(true);
    expect(agentEvent.safeParse({ ...snap, type: 'nope' }).success).toBe(false);
    expect(agentCommands['agent.spawn'].input.safeParse({ projectPath: '/x', extra: 1 }).success).toBe(false);
    expect(agentCommands['terminal.resize'].input.safeParse({ id: 'x', cols: 80, rows: 24 }).success).toBe(false);
  });
});
