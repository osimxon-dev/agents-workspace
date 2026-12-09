import type { AgentEvent } from '@agentlounge/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDemoBridge } from '../src/renderer/ipc/demoBridge';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('ipc/demoBridge', () => {
  it('emits initial snapshot, subagents, guests, plan, tasks, permissions, and usage on subscribe', async () => {
    vi.stubGlobal('location', { search: '?still' });
    const bridge = createDemoBridge();
    expect(bridge.demo).toBe(true);

    const events: AgentEvent[] = [];
    const unsub = bridge.onEvent((e) => events.push(e));
    await Promise.resolve();

    const types = new Set(events.map((e) => e.type));
    expect(types.has('agents.snapshot')).toBe(true);
    expect(types.has('subagents.updated')).toBe(true);
    expect(types.has('guests.updated')).toBe(true);
    expect(types.has('plan.updated')).toBe(true);
    expect(types.has('task.updated')).toBe(true);
    expect(types.has('permission.requested')).toBe(true);
    expect(types.has('usage.updated')).toBe(true);
    unsub();
  });

  it('respects ?subagents=none, ?guests=none, ?perms=none, and ?nolimit', async () => {
    vi.stubGlobal('location', { search: '?still&subagents=none&guests=none&perms=none&nolimit' });
    const bridge = createDemoBridge();
    const events: AgentEvent[] = [];
    const unsub = bridge.onEvent((e) => events.push(e));
    await Promise.resolve();

    const types = new Set(events.map((e) => e.type));
    expect(types.has('subagents.updated')).toBe(false);
    expect(types.has('guests.updated')).toBe(false);
    expect(types.has('permission.requested')).toBe(false);

    const usage = events.find((e) => e.type === 'usage.updated');
    expect(usage && usage.type === 'usage.updated' ? usage.payload.limitLeftPct : undefined).toBeUndefined();
    unsub();
  });

  it('spawns and kills agents, emitting agent.added, idle transition, and agent.removed', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('location', { search: '?still' });
    const bridge = createDemoBridge();
    const events: AgentEvent[] = [];
    const unsub = bridge.onEvent((e) => events.push(e));
    await Promise.resolve();

    const spawned = await bridge.invoke('agent.spawn', { projectPath: '/tmp/proj', name: 'Tester', role: 'qa' });
    expect(spawned.ok).toBe(true);
    if (!spawned.ok) return;
    expect(spawned.data.name).toBe('Tester');
    expect(spawned.data.status).toBe('starting');

    await vi.advanceTimersByTimeAsync(1200);
    expect(
      events.some(
        (e) => e.type === 'agent.updated' && e.payload.id === spawned.data.id && e.payload.patch.status === 'idle',
      ),
    ).toBe(true);

    const killed = await bridge.invoke('agent.kill', { id: spawned.data.id });
    expect(killed.ok).toBe(true);
    expect(events.some((e) => e.type === 'agent.removed' && e.payload.id === spawned.data.id)).toBe(true);
    unsub();
  });

  it('handles permission.answer success and not_found on duplicate answer', async () => {
    vi.stubGlobal('location', { search: '?still' });
    const bridge = createDemoBridge();
    const events: AgentEvent[] = [];
    const unsub = bridge.onEvent((e) => events.push(e));
    await Promise.resolve();

    const perm = events.find((e) => e.type === 'permission.requested');
    expect(perm).toBeDefined();
    if (!perm || perm.type !== 'permission.requested') return;

    const okRes = await bridge.invoke('permission.answer', { requestId: perm.payload.requestId, allow: true });
    expect(okRes.ok).toBe(true);

    const dupRes = await bridge.invoke('permission.answer', { requestId: perm.payload.requestId, allow: false });
    expect(dupRes.ok).toBe(false);
    if (!dupRes.ok) expect(dupRes.error.code).toBe('not_found');
    unsub();
  });

  it('handles change.list (?nogit) and change.revert (conflict vs force)', async () => {
    vi.stubGlobal('location', { search: '?still&nogit' });
    const noGitBridge = createDemoBridge();
    const noGitList = await noGitBridge.invoke('change.list', {});
    expect(noGitList.ok).toBe(true);
    if (noGitList.ok) {
      expect(noGitList.data.git).toBe(false);
      expect(noGitList.data.warning).toBeTruthy();
      expect(noGitList.data.changes.every((c) => !c.revertible)).toBe(true);
    }

    vi.stubGlobal('location', { search: '?still' });
    const bridge = createDemoBridge();
    const list = await bridge.invoke('change.list', {});
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    const conflictItem = list.data.changes.find((c) => c.conflict);
    expect(conflictItem).toBeDefined();
    if (!conflictItem) return;

    const firstRevert = await bridge.invoke('change.revert', {
      sessionId: conflictItem.sessionId,
      paths: [conflictItem.path],
      force: false,
    });
    expect(firstRevert.ok).toBe(true);
    if (firstRevert.ok) expect(firstRevert.data.conflicts).toContain(conflictItem.path);

    const forceRevert = await bridge.invoke('change.revert', {
      sessionId: conflictItem.sessionId,
      paths: [conflictItem.path],
      force: true,
    });
    expect(forceRevert.ok).toBe(true);
    if (forceRevert.ok) expect(forceRevert.data.conflicts).toEqual([]);
  });

  it('handles chat.send command conflict with active plan, plan.approve lifecycle, and unknown command error', async () => {
    vi.stubGlobal('location', { search: '?still' });
    const bridge = createDemoBridge();

    const blockedCmd = await bridge.invoke('chat.send', { text: 'New plan', mode: 'command' });
    expect(blockedCmd.ok).toBe(false);
    if (!blockedCmd.ok) expect(blockedCmd.error.code).toBe('conflict');

    const badApprove = await bridge.invoke('plan.approve', { planId: 'missing-plan' });
    expect(badApprove.ok).toBe(false);
    if (!badApprove.ok) expect(badApprove.error.code).toBe('not_found');

    const events: AgentEvent[] = [];
    const unsub = bridge.onEvent((e) => events.push(e));
    await Promise.resolve();
    const planEv = events.find((e) => e.type === 'plan.updated');
    expect(planEv && planEv.type === 'plan.updated').toBe(true);
    if (planEv && planEv.type === 'plan.updated') {
      const okApprove = await bridge.invoke('plan.approve', { planId: planEv.payload.id });
      expect(okApprove.ok).toBe(true);

      const secondApprove = await bridge.invoke('plan.approve', { planId: planEv.payload.id });
      expect(secondApprove.ok).toBe(false);
      if (!secondApprove.ok) expect(secondApprove.error.code).toBe('conflict');
    }

    const chatMsg = await bridge.invoke('chat.send', { text: 'Hello team', mode: 'chat' });
    expect(chatMsg.ok).toBe(true);
    const history = await bridge.invoke('chat.history', { limit: 1 });
    expect(history.ok).toBe(true);
    if (history.ok) expect(history.data).toHaveLength(1);

    const unknown = await bridge.invoke('agent.nudge' as never, {} as never);
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.error.code).toBe('internal');
    unsub();
  });

  it('handles doctor.run failure query param and projects.pick cancel', async () => {
    vi.stubGlobal('location', { search: '?still&doctor=noclaude&pick=cancel' });
    const bridge = createDemoBridge();

    const doc = await bridge.invoke('doctor.run', {});
    expect(doc.ok).toBe(true);
    if (doc.ok) {
      const failed = doc.data.checks.filter((c) => !c.ok).map((c) => c.id);
      expect(failed).toContain('claude_installed');
      expect(failed).toContain('claude_logged_in');
    }

    const picked = await bridge.invoke('projects.pick', {});
    expect(picked.ok).toBe(true);
    if (picked.ok) expect(picked.data).toBeNull();

    const replay = await bridge.invoke('terminal.replay', { id: 'nonexistent' });
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(replay.data.data).toContain('?');
  });
});
