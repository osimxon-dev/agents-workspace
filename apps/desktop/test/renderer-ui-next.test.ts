import { describe, expect, it } from 'vitest';
import type { AgentEvent } from '@agentlounge/shared';
import { AgentStore } from '../src/renderer/state/store';
import { diffStats, parseDiff, shortPath } from '../src/renderer/utils/diff';
import { DEMO_CHANGES, DEMO_AGENTS, DEMO_PERMISSIONS } from '../src/renderer/fixtures/demo';
import { getBridge } from '../src/renderer/ipc/bridge';

const ts = '2026-12-03T10:00:00.000Z';
const sid = DEMO_AGENTS[1]!.id;
const ask = (n: number, session = sid) => ({
  requestId: `req${n}`,
  sessionId: session,
  tool: 'Bash',
  summary: 'Bash: ls',
  answerable: true,
  requestedAt: `2026-12-03T10:00:0${n}.000Z`,
});
let seq = 0;
const ev = (type: string, payload: unknown): AgentEvent => ({ v: 1, seq: ++seq, ts, type, payload }) as AgentEvent;
const store = (): AgentStore => {
  seq = 0;
  const s = new AgentStore();
  s.apply(ev('agents.snapshot', { agents: DEMO_AGENTS }));
  return s;
};

describe('permissions in the store', () => {
  it('requested adds, resolved removes; ordered oldest first', () => {
    const s = store();
    s.apply(ev('permission.requested', ask(2)));
    s.apply(ev('permission.requested', ask(1)));
    expect(s.permissions().map((p) => p.requestId)).toEqual(['req1', 'req2']);
    s.apply(ev('permission.resolved', { requestId: 'req1', allowed: true, by: 'user' }));
    expect(s.permissions().map((p) => p.requestId)).toEqual(['req2']);
  });
  it('an agent that leaves takes its requests with it', () => {
    const s = store();
    s.apply(ev('permission.requested', ask(1)));
    s.apply(ev('agent.removed', { id: sid, reason: 'killed' }));
    expect(s.permissions()).toEqual([]);
  });
});

describe('limit in the store', () => {
  it('is unknown until a usage event carries it; never invented', () => {
    const s = store();
    expect(s.limitLeftPct()).toBeUndefined();
    s.apply(ev('usage.updated', { sessionId: sid, inputTokens: 1, outputTokens: 2 }));
    expect(s.limitLeftPct()).toBeUndefined();
    expect('limitLeftPct' in s.usage()).toBe(false);
    s.apply(ev('usage.updated', { sessionId: sid, inputTokens: 5, outputTokens: 2, limitLeftPct: 40 }));
    expect(s.limitLeftPct()).toBe(40);
    expect(s.usage().inputTokens).toBe(5);
  });
  it('file.changed bumps the change version', () => {
    const s = store();
    const v = s.changeVersion();
    s.apply(ev('file.changed', { sessionId: sid, path: '/x', kind: 'edit', at: ts }));
    expect(s.changeVersion()).toBe(v + 1);
  });
});

describe('diff helpers', () => {
  const d = DEMO_CHANGES[0]!.diff;
  it('parses kinds and drops file headers', () => {
    const lines = parseDiff(d);
    expect(lines.some((l) => l.text.startsWith('--- '))).toBe(false);
    expect(lines.filter((l) => l.kind === 'hunk')).toHaveLength(1);
  });
  it('counts added and removed lines', () => {
    expect(diffStats(d)).toEqual({ add: 2, del: 1 });
  });
  it('shortens long paths', () => {
    expect(shortPath('/a/b/c/d/e.ts')).toBe('…/c/d/e.ts');
    expect(shortPath('/a/b.ts')).toBe('/a/b.ts');
  });
});

describe('demo bridge (no Electron)', () => {
  it('lists changes, reverts with a conflict guard, answers permissions once', async () => {
    const b = getBridge();
    expect(b.demo).toBe(true);
    const list = await b.invoke('change.list', {});
    expect(list.ok && list.data.git && list.data.changes.length).toBe(DEMO_CHANGES.length);
    const conflict = DEMO_CHANGES.find((c) => c.conflict)!;
    const r1 = await b.invoke('change.revert', { sessionId: conflict.sessionId, paths: [conflict.path], force: false });
    expect(r1.ok && r1.data.conflicts).toEqual([conflict.path]);
    const r2 = await b.invoke('change.revert', { sessionId: conflict.sessionId, paths: [conflict.path], force: true });
    expect(r2.ok && r2.data.conflicts).toEqual([]);
    const a1 = await b.invoke('permission.answer', { requestId: DEMO_PERMISSIONS[0]!.requestId, allow: true });
    expect(a1.ok).toBe(true);
    const a2 = await b.invoke('permission.answer', { requestId: DEMO_PERMISSIONS[0]!.requestId, allow: true });
    expect(!a2.ok && a2.error.code).toBe('not_found');
    const doc = await b.invoke('doctor.run', {});
    expect(doc.ok && doc.data.checks.some((c) => c.id === 'global_hooks' && !c.ok)).toBe(true);
  });
});
