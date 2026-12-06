import { describe, expect, it } from 'vitest';
import type { AgentSession, AgentStatus } from '@agentlounge/shared';
import { ENTER_MS, LEAVE_MS, Scene } from '../src/scene.js';

const agent = (n: number, status: AgentStatus = 'idle'): AgentSession => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name: `Agent ${n}`,
  role: 'dev',
  projectPath: '/repo',
  spriteKey: 'worker-1',
  status,
  isCoordinator: n === 1,
  startedAt: '2026-12-06T10:00:00.000Z',
});

describe('Scene lifecycle and queries', () => {
  it('computes enter and leave progress clamped to [0, 1]', () => {
    const sc = new Scene();
    const a1 = agent(1);
    sc.setAgents([a1], 1000);
    const p = sc.get(a1.id)!;

    expect(sc.progress(p, 1000)).toBe(0);
    expect(sc.progress(p, 1000 + ENTER_MS / 2)).toBeCloseTo(0.5);
    expect(sc.progress(p, 1000 + ENTER_MS * 3)).toBe(1);

    sc.setAgents([], 5000);
    expect(sc.progress(p, 5000)).toBe(1);
    expect(sc.progress(p, 5000 + LEAVE_MS / 2)).toBeCloseTo(0.5);
    expect(sc.progress(p, 5000 + LEAVE_MS * 2)).toBe(0);
  });

  it('re-enters smoothly if an agent returns while still walking out', () => {
    const sc = new Scene();
    const a1 = agent(1);
    sc.setAgents([a1], 0, true);
    sc.setAgents([], 2000);
    expect(sc.get(a1.id)!.leavingAt).toBe(2000);

    sc.setAgents([a1], 2500);
    const returned = sc.get(a1.id)!;
    expect(returned.leavingAt).toBeUndefined();
    expect(returned.enteredAt).toBe(2500);
    expect(returned.slot).toBe(0);
  });

  it('orders list() by slot ascending and computes maxSlot() accurately', () => {
    const sc = new Scene();
    expect(sc.maxSlot()).toBe(-1);
    sc.setAgents([agent(1), agent(2), agent(3)], 0, true);
    sc.setAgents([agent(1), agent(3)], 1000);
    sc.prune(1000 + LEAVE_MS);
    sc.setAgents([agent(1), agent(3), agent(4)], 3000, true);

    expect(sc.list().map((p) => [p.agent.id.slice(-1), p.slot])).toEqual([
      ['1', 0],
      ['4', 1],
      ['3', 2],
    ]);
    expect(sc.maxSlot()).toBe(2);
  });
});
