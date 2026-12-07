import { describe, expect, it } from 'vitest';
import { agentStatus, type AgentSession, type AgentStatus } from '@agentlounge/shared';
import {
  appearanceFor,
  assignSlots,
  lookDistance,
  Wardrobe,
  behaviorFor,
  computeLayout,
  hitTest,
  LEAVE_MS,
  monitorOn,
  routeLength,
  routeTo,
  Scene,
  summarize,
  walkAlong,
} from '../src/index.js';

const mk = (n: number, status: AgentStatus = 'idle'): AgentSession => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  name: `A${n}`,
  role: 'r',
  projectPath: '/p',
  spriteKey: 'worker-1',
  status,
  isCoordinator: n === 1,
  startedAt: '2026-12-02T10:00:00.000Z',
});

describe('behaviorFor (status -> action)', () => {
  it('maps every status', () => {
    const expected: Record<AgentStatus, [string, string | null]> = {
      starting: ['enter', null],
      thinking: ['think', 'think'],
      typing: ['type', null],
      reading: ['read', null],
      running: ['run', 'command'],
      waiting_permission: ['wait', 'permission'],
      waiting_input: ['wait', 'question'],
      idle: ['rest', null],
      exited: ['leave', null],
      error: ['alert', 'error'],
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
    const s = summarize([
      mk(1, 'typing'),
      mk(2, 'thinking'),
      mk(3, 'idle'),
      mk(4, 'waiting_permission'),
      mk(5, 'exited'),
    ]);
    expect(s).toEqual({ total: 4, working: 2, waiting: 1 });
  });
});

describe('computeLayout', () => {
  it.each([
    [1440, 848],
    [800, 800],
    [375, 640],
  ])('covers %ix%i completely with whole-pixel scaling', (w, h) => {
    const L = computeLayout(w, h, 6);
    expect(L.lw * L.k).toBeGreaterThanOrEqual(w);
    expect(L.lh * L.k).toBeGreaterThanOrEqual(h);
    expect(L.slots.length).toBeGreaterThanOrEqual(6);
    for (const s of L.slots) {
      expect(s.y + s.h).toBeLessThanOrEqual(L.lh);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x + s.w).toBeLessThanOrEqual(L.lw);
    }
  });
  // Replaces the old mirror-symmetry test: the art stage splits the room into zones on purpose ("simmetrik qatorlar yo'q").
  it('has a desk area on the left and a common zone on the right, with a corridor between', () => {
    const L = computeLayout(1440, 848, 6);
    const deskRight = Math.max(...L.slots.map((s) => s.x + s.w));
    expect(deskRight).toBeLessThan(L.lane);
    expect(L.zone.x).toBeGreaterThan(L.lane);
    expect(L.zone.x + L.zone.w).toBeLessThanOrEqual(L.lw);
    expect(L.door.x).toBe(L.lane);
    const sy = new Set(L.slots.map((s) => s.row));
    expect(sy.size).toBeGreaterThanOrEqual(2);
  });
  it('is not mirror-symmetric: odd rows are offset from even rows', () => {
    const L = computeLayout(1440, 848, 8);
    const r0 = L.slots.find((s) => s.row === 0 && s.col === 0)!;
    const r1 = L.slots.find((s) => s.row === 1 && s.col === 0)!;
    expect(r1.ox - r1.x).not.toBe(r0.ox - r0.x);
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

describe('monitorOn (status -> screen)', () => {
  it('is on while working or waiting, off when idle or starting', () => {
    const on: AgentStatus[] = [
      'thinking',
      'typing',
      'reading',
      'running',
      'waiting_permission',
      'waiting_input',
      'error',
    ];
    const off: AgentStatus[] = ['idle', 'starting', 'exited'];
    for (const s of on) expect(monitorOn(s), s).toBe(true);
    for (const s of off) expect(monitorOn(s), s).toBe(false);
    // every status is covered by one of the two lists
    expect(on.length + off.length).toBe(agentStatus.options.length);
  });
});

describe('appearanceFor (look comes from the agent id)', () => {
  const demoIds = [51, 52, 53, 54, 55, 56].map((n) => `3f6c1a52-8d0e-4b7a-9c11-0a1b2c3d4e${n}`);
  it('is stable for the same id', () => {
    expect(appearanceFor(demoIds[0]!)).toEqual(appearanceFor(demoIds[0]!));
  });
  it('the wardrobe makes every pair of demo agents differ in at least two of skin, hair and outfit, and keeps looks fixed', () => {
    const w = new Wardrobe();
    const looks = demoIds.map((id) => w.get(id));
    for (let i = 0; i < looks.length; i++)
      for (let j = i + 1; j < looks.length; j++)
        expect(lookDistance(looks[i]!, looks[j]!), `${i} vs ${j}`).toBeGreaterThanOrEqual(2);
    expect(demoIds.map((id) => w.get(id))).toEqual(looks);
    const many = new Wardrobe();
    const twelve = Array.from({ length: 12 }, (_, i) => many.get(`agent-${i}`));
    for (let i = 0; i < 12; i++)
      for (let j = i + 1; j < 12; j++) expect(lookDistance(twelve[i]!, twelve[j]!)).toBeGreaterThanOrEqual(2);
  });
});

describe('hitTest', () => {
  it('finds the agent at a desk and nothing in the corridor', () => {
    const sc = new Scene();
    sc.setAgents([mk(1), mk(2)], 0, true);
    const L = computeLayout(1440, 848, 2);
    const s = L.slots[1]!;
    expect(hitTest(sc, L, s.cx, s.cy)).toBe(mk(2).id);
    expect(hitTest(sc, L, (L.lane * L.k) / L.dpr, (L.lh * L.k) / L.dpr - 10)).toBeNull();
  });
});
