// Claude asks something in the terminal before it starts (folder trust, first-run theme, login). No hook fires while
// those screens are up (checked with claude 2.1.337: no SessionStart, no Notification), so a late SessionStart is the
// signal. The worker then shows as "waiting for an answer in its terminal" until SessionStart comes.
import { STARTUP_PROMPT_TOOL as SHARED_TOOL, type AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it } from 'vitest';
import { STARTUP_PROMPT_TOOL as RENDERER_TOOL } from '../src/renderer/ipc/startup';
import { getLocale, setLocale, t } from '../src/renderer/i18n';
import { runCleanups, setup, wait } from './harness.js';

afterEach(runCleanups);

const updates = (events: AgentEvent[], id: string) =>
  events
    .filter(
      (e): e is Extract<AgentEvent, { type: 'agent.updated' }> => e.type === 'agent.updated' && e.payload.id === id,
    )
    .map((e) => e.payload.patch);
const systemLines = (events: AgentEvent[]) =>
  events
    .filter(
      (e): e is Extract<AgentEvent, { type: 'chat.message' }> =>
        e.type === 'chat.message' && e.payload.from === 'system',
    )
    .map((e) => e.payload.text);

describe('startup prompt (no SessionStart yet)', () => {
  it('marks the worker as waiting for an answer in its terminal, once, and tells the chat', async () => {
    const tt = await setup(undefined, { timing: { startupPromptMs: 40 } });
    const r = await tt.call('agent.spawn', { projectPath: tt.proj });
    const id = r.data.id as string;
    await wait(120);
    expect(updates(tt.events, id)).toEqual([{ status: 'waiting_input', activity: { tool: SHARED_TOOL } }]);
    expect(tt.manager.list().find((a) => a.id === id)).toMatchObject({
      status: 'waiting_input',
      activity: { tool: SHARED_TOOL },
    });
    const lines = systemLines(tt.events);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/Agent 1 has not started yet.*terminal/);
  });

  it('SessionStart (after the answer) clears it: status starting, no activity', async () => {
    const tt = await setup(undefined, { timing: { startupPromptMs: 40 } });
    const r = await tt.call('agent.spawn', { projectPath: tt.proj });
    const id = r.data.id as string;
    const pty = tt.sp.ptys[0]!;
    await wait(100);
    await tt.hook(pty, id, 'SessionStart');
    const last = updates(tt.events, id).at(-1)!;
    expect(last.status).toBe('starting');
    expect('activity' in last && last.activity === undefined).toBe(true);
    const a = tt.manager.list().find((x) => x.id === id)!;
    expect(a.status).toBe('starting');
    expect(a.activity).toBeUndefined();
  });

  it('a normal start (SessionStart in time) never shows it', async () => {
    const tt = await setup(undefined, { timing: { startupPromptMs: 80 } });
    const r = await tt.call('agent.spawn', { projectPath: tt.proj });
    const id = r.data.id as string;
    await tt.hook(tt.sp.ptys[0]!, id, 'SessionStart');
    await wait(150);
    expect(updates(tt.events, id).some((p) => p.status === 'waiting_input')).toBe(false);
    expect(systemLines(tt.events)).toEqual([]);
  });

  it('a worker stopped before the timer leaves no late update behind', async () => {
    const tt = await setup(undefined, { timing: { startupPromptMs: 60 } });
    const r = await tt.call('agent.spawn', { projectPath: tt.proj });
    const id = r.data.id as string;
    expect((await tt.call('agent.kill', { id })).ok).toBe(true);
    await wait(120);
    expect(updates(tt.events, id)).toEqual([]);
  });

  it('renderer mirror equals the shared constant; the hint and the list text exist in uz/en/ru', () => {
    expect(RENDERER_TOOL).toBe(SHARED_TOOL);
    const before = getLocale();
    try {
      for (const l of ['uz', 'en', 'ru'] as const) {
        setLocale(l);
        for (const k of ['term.startupHint', 'activity.startup']) expect(t(k)).not.toBe(k);
        expect(t('term.startupHint')).toContain('Enter');
      }
    } finally {
      setLocale(before);
    }
  });
});
