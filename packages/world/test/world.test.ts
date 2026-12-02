import { describe, expect, it } from 'vitest';
import { agentStatus, type AgentSession, type AgentStatus } from '@olam/shared';
import { assignSlots, behaviorFor, computeLayout, LEAVE_MS, routeLength, routeTo, Scene, summarize, walkAlong } from '../src/index.js';

const mk = (n: number, status: AgentStatus = 'idle'): AgentSession => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, name: `A${n}`, role: 'r', projectPath: '/p', spriteKey: 'worker-1',
  status, isCoordinator: n === 1, startedAt: '2026-12-02T10:00:00.000Z',
});

describe('behaviorFor (status -> action)', () => {
  it('maps every status', () => {
    const expected: Record<AgentStatus, [string, string | null]> = {
      starting: ['enter', null], thinking: ['think', 'think'], typing: ['type', null], reading: ['read', null], running: ['run', 'command'],
      waiting_permission: ['wait', 'permission'], waiting_input: ['wait', 'question'], idle: ['rest', null], exited: ['leave', null], error: ['alert', 'error'],
    };
    for (const s of agentStatus.options) {
      const b = behaviorFor(s);
      expect([b.pose, b.bubble]).toEqual(expected[s]);
    }
  });
  it('flags who needs the user and who works', () => {
    expect(behaviorFor('waiting_permission').needsUser).toBe(true);
    expect(behaviorFor('error').needsUser).toBe(true);
    expect(behaviorFor('typing').working).toBe(true);
    expect(behaviorFor('idle').working).toBe(false);
  });
  it('freezes nothing that is waiting', () => {
    expect(behaviorFor('waiting_permission').animated).toBe(false);
  });
});

describe('summarize', () => {
  it('counts live agents and workers, ignoring exited', () => {
    const s = summarize([mk(1, 'typing'), mk(2, 'thinking'), mk(3, 'idle'), mk(4, 'waiting_permission'), mk(5, 'exited')]);
    expect(s).toEqual({ total: 4, working: 2, waiting: 1 });
  });
});

describe('computeLayout', () => {
  it.each([[1440, 848], [800, 800], [375, 640]])('covers %ix%i completely with whole-pixel scaling', (w, h) => {
    const L = computeLayout(w, h, 6);
    expect(L.lw * L.k).toBeGreaterThanOrEqual(w);
    expect(L.lh * L.k).toBeGreaterThanOrEqual(h);
    expect(L.slots.length).toBeGreaterThanOrEqual(6);
    for (const s of L.slots) { expect(s.y + s.h).toBeLessThanOrEqual(L.lh); expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x + s.w).toBeLessThanOrEqual(L.lw); }
  });
  it('is mirror-symmetric about the centre line', () => {
    const L = computeLayout(1440, 848, 6);
    const left = L.slots.filter((s) => s.side === 'L');
    const right = L.slots.filter((s) => s.side === 'R');
    expect(left.length).toBe(right.length);
    const sums = left.map((s) => s.x + s.w / 2).sort((a, b) => a - b);
    const mirrored = right.map((s) => L.lw - (s.x + s.w / 2)).sort((a, b) => a - b);
    sums.forEach((v, i) => expect(Math.abs(v - mirrored[i]!)).toBeLessThanOrEqual(1));
  });
  it('uses larger art on bigger windows', () => {
    expect(computeLayout(1440, 848, 6).k).toBeGreaterThan(computeLayout(375, 500, 6).k);
  });
  it('always provides at least two rows of desks and grows with the team', () => {
    expect(computeLayout(1000, 700, 0).rows).toBeGreaterThanOrEqual(2);
    expect(computeLayout(1440, 848, 12).slots.length).toBeGreaterThanOrEqual(12);
  });
  it('routes a walker from the door to the seat along straight segments', () => {
    const L = computeLayout(1440, 848, 6);
    for (const s of L.slots) {
      const r = routeTo(L, s);
      expect(r[0]).toEqual(L.door);
      expect(r[r.length - 1]).toEqual({ x: s.seatX, y: s.seatY });
      for (let i = 1; i < r.length; i++) expect(r[i]!.x === r[i - 1]!.x || r[i]!.y === r[i - 1]!.y).toBe(true);
      const end = walkAlong(r, routeLength(r) + 5);
      expect(end.done).toBe(true);
    }
  });
});

describe('assignSlots', () => {
  it('keeps existing slots and fills the lowest free one', () => {
    const a = assignSlots(new Map(), ['a', 'b', 'c']);
    const b = assignSlots(a, ['a', 'c', 'd']);
    expect(b.get('a')).toBe(0);
    expect(b.get('c')).toBe(2);
    expect(b.get('d')).toBe(1);
  });
});

describe('Scene', () => {
  it('adds, seats and removes characters from agent list changes only', () => {
    const sc = new Scene();
    sc.setAgents([mk(1), mk(2)], 0);
    expect(sc.size()).toBe(2);
    expect(sc.progress(sc.get(mk(1).id)!, 0)).toBe(0);
    expect(sc.progress(sc.get(mk(1).id)!, 5000)).toBe(1);
    sc.setAgents([mk(1)], 6000);
    const gone = sc.get(mk(2).id)!;
    expect(gone.leavingAt).toBe(6000);
    expect(sc.progress(gone, 6000 + LEAVE_MS / 2)).toBeCloseTo(0.5);
    expect(sc.prune(6000 + LEAVE_MS - 1)).toBe(0);
    expect(sc.prune(6000 + LEAVE_MS)).toBe(1);
    expect(sc.size()).toBe(1);
  });
  it('an exited agent walks out even though it is still in the list', () => {
    const sc = new Scene();
    sc.setAgents([mk(1)], 0);
    sc.setAgents([mk(1, 'exited')], 100);
    expect(sc.get(mk(1).id)!.leavingAt).toBe(100);
  });
  it('a status change updates in place without re-entering', () => {
    const sc = new Scene();
    sc.setAgents([mk(1, 'idle')], 0);
    sc.setAgents([mk(1, 'typing')], 3000);
    const p = sc.get(mk(1).id)!;
    expect(p.agent.status).toBe('typing');
    expect(p.enteredAt).toBe(0);
    expect(p.leavingAt).toBeUndefined();
  });
  it('does not reuse the slot of an agent that is still walking out', () => {
    const sc = new Scene();
    sc.setAgents([mk(1), mk(2)], 0);
    sc.setAgents([mk(1)], 1000);
    sc.setAgents([mk(1), mk(3)], 1100);
    expect(sc.get(mk(3).id)!.slot).not.toBe(sc.get(mk(2).id)!.slot);
  });
});

describe('Scene instant seating', () => {
  it('agents present at first snapshot are already seated; later arrivals walk in', () => {
    const sc = new Scene();
    sc.setAgents([mk(1)], 1000, true);
    expect(sc.progress(sc.get(mk(1).id)!, 1000)).toBe(1);
    sc.setAgents([mk(1), mk(2)], 1000);
    expect(sc.progress(sc.get(mk(2).id)!, 1000)).toBe(0);
  });
});
