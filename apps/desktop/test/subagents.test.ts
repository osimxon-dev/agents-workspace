// Sub-agents (Agent tool) shown next to their worker. No real claude: hooks are posted like the worker's curl does,
// with payloads shaped like claude 2.1.339 sends them (docs/reports/subagents.md).
import { agentEvent, subAgent, SUBAGENT_DESCRIPTION_MAX, type AgentEvent, type SubAgent } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { HOOK_EVENTS } from '../src/main/agents/hooks.js';
import {
  MAX_SUBAGENTS_PER_WORKER,
  SubagentTracker,
  shortDescription,
  subagentSignal,
} from '../src/main/agents/subagents.js';
import { SubagentBoard, SUBAGENTS_SHOWN, visibleSubagents } from '../src/renderer/agents/subagents';
import { tipLines } from '../src/renderer/office/subagentTip';
import { setLocale } from '../src/renderer/i18n';
import { runCleanups, setup, wait } from './harness.js';

afterEach(runCleanups);

const P = '3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e51';
const pre = (id: string, description: unknown = `task ${id}`, type = 'general-purpose') => ({
  tool_name: 'Agent',
  tool_use_id: id,
  tool_input: { description, prompt: 'long prompt text', subagent_type: type },
});
const post = (id: string) => ({ tool_name: 'Agent', tool_use_id: id, tool_response: {} });
const start = (agentId: string, type = 'general-purpose') => ({ agent_id: agentId, agent_type: type });
const stop = (agentId: string) => ({ agent_id: agentId, agent_type: 'general-purpose', agent_transcript_path: '/t' });

/** Feeds hooks to a tracker the way the manager does; returns the ids left after each step. */
function run(steps: [string, object][]): string[][] {
  const t = new SubagentTracker();
  return steps.map(([event, payload]) => {
    t.apply(P, subagentSignal(event, payload));
    return t.list(P).map((s) => s.id);
  });
}

describe('subagentSignal (pure)', () => {
  it('reads the Agent and the older Task tool, SubagentStart/Stop and Stop', () => {
    expect(subagentSignal('PreToolUse', pre('t1', 'Find files'))).toEqual({
      kind: 'launch',
      toolUseId: 't1',
      description: 'Find files',
      agentType: 'general-purpose',
    });
    expect(subagentSignal('PreToolUse', { ...pre('t2'), tool_name: 'Task' })).toMatchObject({ kind: 'launch' });
    expect(subagentSignal('PostToolUse', post('t1'))).toEqual({ kind: 'toolDone', toolUseId: 't1' });
    expect(subagentSignal('SubagentStart', start('a1', 'Explore'))).toEqual({
      kind: 'start',
      agentId: 'a1',
      agentType: 'Explore',
    });
    expect(subagentSignal('SubagentStop', stop('a1'))).toEqual({ kind: 'stop', agentId: 'a1' });
    expect(subagentSignal('Stop', {})).toEqual({ kind: 'turnEnd' });
    expect(subagentSignal('PreToolUse', { tool_name: 'Bash', tool_use_id: 'x' })).toBeNull();
  });

  it('cuts a description longer than 80 characters to 80 including the ellipsis, on one line', () => {
    const long = 'word '.repeat(40);
    const s = subagentSignal('PreToolUse', pre('t1', long));
    expect(s).toMatchObject({ kind: 'launch' });
    const d = (s as { description: string }).description;
    expect(d).toHaveLength(SUBAGENT_DESCRIPTION_MAX);
    expect(d.endsWith('…')).toBe(true);
    expect(shortDescription('a\n  b\tc')).toBe('a b c');
    expect(shortDescription('x'.repeat(80))).toHaveLength(80); // exactly 80 stays whole
    expect(shortDescription('x'.repeat(80)).endsWith('…')).toBe(false);
  });

  it('falls back to the prompt, then the agent type, when there is no description', () => {
    expect(
      subagentSignal('PreToolUse', { tool_name: 'Agent', tool_use_id: 't', tool_input: { prompt: 'Do X' } }),
    ).toMatchObject({ description: 'Do X' });
    expect(
      subagentSignal('PreToolUse', { tool_name: 'Agent', tool_use_id: 't', tool_input: { subagent_type: 'Plan' } }),
    ).toMatchObject({ description: 'Plan' });
  });

  it('a malformed payload is ignored, never thrown', () => {
    const bad: [string, unknown][] = [
      ['PreToolUse', null],
      ['PreToolUse', 'text'],
      ['PreToolUse', [1, 2]],
      ['PreToolUse', { tool_name: 'Agent' }], // no tool_use_id
      ['PreToolUse', { tool_name: 'Agent', tool_use_id: 'x'.repeat(500) }],
      ['PreToolUse', { tool_name: 'Agent', tool_use_id: 42 }],
      ['PreToolUse', { tool_name: 7, tool_use_id: 't' }],
      ['SubagentStart', { agent_id: '' }],
      ['SubagentStart', { agent_id: { x: 1 } }],
      ['SubagentStop', {}],
    ];
    for (const [e, p] of bad) expect(() => subagentSignal(e, p), `${e} ${JSON.stringify(p)}`).not.toThrow();
    for (const [e, p] of bad) expect(subagentSignal(e, p)).toBeNull();
    // tool_input of the wrong type, or a description that is not text: still a launch, with what is usable.
    expect(subagentSignal('PreToolUse', { tool_name: 'Agent', tool_use_id: 't', tool_input: 'str' })).toMatchObject({
      kind: 'launch',
      description: '',
    });
    expect(subagentSignal('PreToolUse', pre('t', 12345))).toMatchObject({
      kind: 'launch',
      description: 'long prompt text',
    });
  });
});

describe('SubagentTracker lifecycle', () => {
  it('foreground: PreToolUse -> SubagentStart -> SubagentStop -> PostToolUse; gone after SubagentStop', () => {
    expect(
      run([
        ['PreToolUse', pre('t1')],
        ['SubagentStart', start('a1')],
        ['SubagentStop', stop('a1')],
        ['PostToolUse', post('t1')],
      ]),
    ).toEqual([['t1'], ['t1'], [], []]);
  });

  it('background: the tool call returns at launch, the sub-agent stays until SubagentStop', () => {
    expect(
      run([
        ['PreToolUse', pre('t1')],
        ['SubagentStart', start('a1')],
        ['PostToolUse', post('t1')],
        ['Stop', {}],
        ['SubagentStop', stop('a1')],
      ]),
    ).toEqual([['t1'], ['t1'], ['t1'], ['t1'], []]);
  });

  it('a Claude without SubagentStart: PostToolUse ends it; a launch that never started goes at Stop', () => {
    expect(
      run([
        ['PreToolUse', pre('t1')],
        ['PostToolUse', post('t1')],
      ]),
    ).toEqual([['t1'], []]);
    expect(
      run([
        ['PreToolUse', pre('t1')],
        ['Stop', {}],
      ]),
    ).toEqual([['t1'], []]);
  });

  it('parallel: several at once, paired by type then order, ended in reverse order', () => {
    const t = new SubagentTracker();
    const go = (e: string, p: object) => t.apply(P, subagentSignal(e, p));
    go('PreToolUse', pre('t1', 'explore it', 'Explore'));
    go('PreToolUse', pre('t2', 'plan it', 'Plan'));
    go('PreToolUse', pre('t3', 'other', 'general-purpose'));
    go('SubagentStart', start('a-plan', 'Plan')); // arrives first, but binds the Plan launch, not t1
    go('SubagentStart', start('a-exp', 'Explore'));
    go('SubagentStart', start('a-gen', 'general-purpose'));
    expect(t.list(P).map((s) => [s.id, s.status])).toEqual([
      ['t1', 'running'],
      ['t2', 'running'],
      ['t3', 'running'],
    ]);
    go('SubagentStop', stop('a-gen'));
    expect(t.list(P).map((s) => s.id)).toEqual(['t1', 't2']);
    go('SubagentStop', stop('a-plan'));
    expect(t.list(P).map((s) => s.description)).toEqual(['explore it']);
    go('SubagentStop', stop('a-exp'));
    expect(t.list(P)).toEqual([]);
    expect(t.parents()).toEqual([]);
  });

  it('unknown SubagentStop, repeated hooks and the per-worker cap change nothing', () => {
    const t = new SubagentTracker();
    expect(t.apply(P, subagentSignal('SubagentStop', stop('nobody')))).toBe(false);
    expect(t.apply(P, subagentSignal('PostToolUse', post('nobody')))).toBe(false);
    expect(t.apply(P, subagentSignal('PreToolUse', pre('t1')))).toBe(true);
    expect(t.apply(P, subagentSignal('PreToolUse', pre('t1')))).toBe(false); // same call twice
    for (let i = 0; i < 50; i++) t.apply(P, subagentSignal('PreToolUse', pre(`x${i}`)));
    expect(t.list(P)).toHaveLength(MAX_SUBAGENTS_PER_WORKER);
  });

  it('a SubagentStart with no Agent call seen still shows, named by its type', () => {
    const t = new SubagentTracker();
    t.apply(P, subagentSignal('SubagentStart', start('a9', 'Explore')));
    expect(t.list(P)).toEqual([{ id: 'agent:a9', parentId: P, description: 'Explore', status: 'running' }]);
    for (const s of t.list(P)) expect(subAgent.safeParse(s).success).toBe(true);
  });
});

const subEvents = (events: AgentEvent[]) =>
  events.filter((e): e is Extract<AgentEvent, { type: 'subagents.updated' }> => e.type === 'subagents.updated');
const last = (events: AgentEvent[], parentId: string): SubAgent[] | undefined =>
  subEvents(events)
    .filter((e) => e.payload.parentId === parentId)
    .at(-1)?.payload.subagents;

describe('AgentManager: sub-agents through the real hook server', () => {
  it('SubagentStart is in the worker settings file', () => {
    expect(HOOK_EVENTS).toContain('SubagentStart');
    expect(HOOK_EVENTS).toContain('SubagentStop');
  });

  it('start and end are sent as subagents.updated (valid events), with the description', async () => {
    const tt = await setup();
    const id = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const pty = tt.sp.ptys[0]!;
    await tt.hook(pty, id, 'SessionStart');
    await tt.hook(pty, id, 'PreToolUse', pre('toolu_1', 'Find the login form'));
    expect(last(tt.events, id)).toEqual([
      { id: 'toolu_1', parentId: id, description: 'Find the login form', status: 'starting' },
    ]);
    await tt.hook(pty, id, 'SubagentStart', start('a1'));
    expect(last(tt.events, id)?.[0]?.status).toBe('running');
    expect(tt.manager.subagentEvents()).toHaveLength(1); // a reloaded page gets it again
    await tt.hook(pty, id, 'SubagentStop', stop('a1'));
    expect(last(tt.events, id)).toEqual([]);
    expect(tt.manager.subagentEvents()).toEqual([]);
    for (const e of subEvents(tt.events)) expect(agentEvent.safeParse(e).success).toBe(true);
    // SubagentStop is not the worker going idle
    expect(tt.manager.list().find((a) => a.id === id)?.status).not.toBe('idle');
  });

  it('parallel sub-agents of two workers stay apart', async () => {
    const tt = await setup();
    const a = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const b = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const [pa, pb] = tt.sp.ptys;
    await tt.hook(pa!, a, 'PreToolUse', pre('t1'));
    await tt.hook(pa!, a, 'PreToolUse', pre('t2'));
    await tt.hook(pb!, b, 'PreToolUse', pre('t3'));
    expect(last(tt.events, a)?.map((s) => s.id)).toEqual(['t1', 't2']);
    expect(last(tt.events, b)?.map((s) => s.id)).toEqual(['t3']);
  });

  it('a stopped worker takes all its sub-agents with it', async () => {
    const tt = await setup();
    const id = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const pty = tt.sp.ptys[0]!;
    await tt.hook(pty, id, 'PreToolUse', pre('t1'));
    await tt.hook(pty, id, 'SubagentStart', start('a1'));
    await tt.hook(pty, id, 'PreToolUse', pre('t2'));
    await tt.hook(pty, id, 'SubagentStart', start('a2'));
    expect(last(tt.events, id)).toHaveLength(2);
    pty.close(137);
    await wait(30);
    expect(last(tt.events, id)).toEqual([]);
    expect(tt.manager.subagentEvents()).toEqual([]);
  });

  it('a sub-agent starting does not close another one’s open permission request', async () => {
    const tt = await setup();
    const id = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const pty = tt.sp.ptys[0]!;
    await tt.hook(pty, id, 'PreToolUse', pre('t1'));
    void tt.hook(pty, id, 'PermissionRequest', { tool_name: 'Bash', tool_input: { command: 'ls' } }); // held
    await wait(30);
    expect(tt.manager.pendingPermissionEvents()).toHaveLength(1);
    await tt.hook(pty, id, 'SubagentStart', start('a1'));
    await tt.hook(pty, id, 'SubagentStop', stop('a1'));
    expect(tt.manager.pendingPermissionEvents()).toHaveLength(1);
    expect(tt.events.some((e) => e.type === 'permission.resolved')).toBe(false);
  });

  it('malformed hook payloads answer 200 {} and do not stop the next good hook', async () => {
    const tt = await setup();
    const id = (await tt.call('agent.spawn', { projectPath: tt.proj })).data.id as string;
    const pty = tt.sp.ptys[0]!;
    const before = subEvents(tt.events).length;
    expect(await tt.hook(pty, id, 'PreToolUse', { tool_name: 'Agent', tool_input: 'not an object' })).toEqual({});
    expect(await tt.hook(pty, id, 'PreToolUse', { tool_name: 'Agent', tool_use_id: 'x'.repeat(500) })).toEqual({});
    expect(await tt.hook(pty, id, 'SubagentStart', { agent_id: 12 })).toEqual({});
    expect(await tt.hook(pty, id, 'SubagentStop', { agent_id: null })).toEqual({});
    expect(await tt.hook(pty, id, 'PostToolUse', { tool_name: 'Agent', tool_use_id: 'unknown' })).toEqual({});
    expect(subEvents(tt.events)).toHaveLength(before);
    await tt.hook(pty, id, 'PreToolUse', pre('ok', { nested: true }));
    expect(last(tt.events, id)?.map((s) => s.id)).toEqual(['ok']);
  });
});

describe('renderer: SubagentBoard, +N and the card text', () => {
  const TS = '2026-12-08T10:00:00.000Z';
  const ev = (parentId: string, subagents: SubAgent[]): AgentEvent => ({
    v: 1,
    seq: 1,
    ts: TS,
    type: 'subagents.updated',
    payload: { parentId, subagents },
  });
  const sub = (n: number, parentId = P): SubAgent => ({
    id: `t${n}`,
    parentId,
    description: `d${n}`,
    status: 'running',
  });

  it('keeps each worker’s full list, drops it on [] and when the worker is removed or missing from a snapshot', () => {
    const b = new SubagentBoard();
    expect(b.apply(ev(P, [sub(1), sub(2)]))).toBe(true);
    expect(b.of(P).map((s) => s.id)).toEqual(['t1', 't2']);
    expect(b.apply(ev(P, []))).toBe(true);
    expect(b.all().size).toBe(0);
    expect(b.apply(ev(P, []))).toBe(false);
    b.apply(ev(P, [sub(1)]));
    const removed: AgentEvent = { v: 1, seq: 2, ts: TS, type: 'agent.removed', payload: { id: P, reason: 'killed' } };
    expect(b.apply(removed)).toBe(true);
    expect(b.of(P)).toEqual([]);
    b.apply(ev(P, [sub(1)]));
    b.apply({ v: 1, seq: 3, ts: TS, type: 'agents.snapshot', payload: { agents: [] } });
    expect(b.of(P)).toEqual([]);
  });

  it('shows at most four; the rest are "+N" with their descriptions, in uz, en and ru', () => {
    const six = [1, 2, 3, 4, 5, 6].map((n) => sub(n));
    const { shown, hidden } = visibleSubagents(six);
    expect(SUBAGENTS_SHOWN).toBe(4);
    expect(shown.map((s) => s.id)).toEqual(['t1', 't2', 't3', 't4']);
    expect(hidden.map((s) => s.id)).toEqual(['t5', 't6']);
    expect(visibleSubagents(six.slice(0, 3)).hidden).toEqual([]);
    const titles: string[] = [];
    for (const l of ['uz', 'en', 'ru'] as const) {
      setLocale(l);
      const more = tipLines({ items: hidden, more: true });
      expect(more.lines).toEqual(['d5', 'd6']);
      expect(more.title).toContain('2');
      titles.push(more.title, tipLines({ items: [sub(1)], more: false }).title);
      expect(tipLines({ items: [{ ...sub(1), description: '' }], more: false }).lines[0]).not.toBe('');
    }
    expect(new Set(titles).size).toBeGreaterThan(2); // really translated
    setLocale('uz');
  });
});
